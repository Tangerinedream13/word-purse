# Security

Word Purse is a small, open community site: anyone can add, carry, and report words without an account. This page covers what we protect, who might misuse the site, what stops them, and the risks we've knowingly accepted.

## Reporting a vulnerability

Please report security issues privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. Please don't open a public issue for a security problem.

---

## What we protect

| Asset | Why it matters |
|-------|----------------|
| **The words** | The whole point of the site. They shouldn't be defaced, flooded with spam, or used to show crude or hateful content. |
| **The admin key** (`ADMIN_TOKEN`) | Lets the owner edit or delete any word. It lives only in Railway's environment settings. |
| **Admin sessions** | A signed cookie that stands in for the key after sign-in. |
| **Edit keys** | One per word, letting its submitter edit it later. |
| **Availability** | The site should stay up and responsive. |

There's deliberately very little personal data. Submitters choose any display name. No emails, passwords, or IP addresses are stored. Reports store only a keyed hash of the reporter's IP, which is enough to count distinct reporters without keeping anyone's address.

## Trust boundaries

```
 Visitor's browser ──HTTPS──▶ wordpurse.com (Cloudflare, static files)
        │
        └──────HTTPS──▶ api.wordpurse.com (Railway: Go API) ──private network──▶ Postgres
```

Everything a browser sends is untrusted. The API validates every request itself. The frontend's checks (length counters, hidden buttons) are for convenience only.

---

## Threats and mitigations

### 1. Spammers flooding the purse
*Scripts that submit hundreds of junk words, or huge ones.*

- **Rate limits per visitor IP:** 5 new words in a burst, then 3 a minute, plus about 10 requests a second overall ([`ratelimit.go`](server/internal/middleware/ratelimit.go)).
- **Forged IPs don't help.** The IP comes from the last `X-Forwarded-For` entry, which Railway's edge sets. On 2026-12-02 we confirmed that Railway replaces any forged value.
- **Length limits** are enforced in the API (with friendly messages), in the database as `CHECK` constraints, and in the form. Request bodies over 16 KB are refused before they're read.

### 2. Rigging the Word of the Moment
*Scripting "carries" so a chosen word is featured.*

- Each visitor IP counts **once per word per day**. Repeat carries return the word unchanged.
- Carries are also rate-limited (20, then 30 a minute).

### 3. Posting crude or hateful content
*The site promises "clever, never crude."*

- **A content filter** ([`moderation.go`](server/internal/moderation/moderation.go)) rejects vulgar words and slurs in every field. It matches whole words, so "Scunthorpe" and "cocktail" pass. It also sees through look-alikes (`sh1t`), masking (`f*ck`), dots (`s.h.i.t`), and stretched letters (`fuuuck`).
- **Report button** on every word. Once **3 different visitors** report a word, it's hidden from everyone but the admin until reviewed.
- **Review queue** at `/admin`, where the owner can *Keep* a word (clear its reports and unhide it) or *Delete* it.
- The admin may override the filter when editing, for false positives.

### 4. Defacing other people's words
*Editing a word you didn't write.*

- Editing requires either the word's **edit key** or an **admin session**. Edit keys are 256-bit random values given only to the submitter's browser. The database stores only their SHA-256 hash, and comparisons are constant-time.

### 5. Stealing admin access
*Getting hold of the admin key or session to edit or delete anything.*

- The key is entered once at `/admin`. After that the browser holds a **signed, expiring session cookie** (14 days) instead of the key. The cookie is:
  - **HttpOnly**, so page scripts (including any XSS) can't read it;
  - **Secure**, so it's sent only over HTTPS;
  - **SameSite=Strict**, so other sites can't make the browser send it.
- Sessions are an HMAC of the expiry, signed with the admin key. **Rotating `ADMIN_TOKEN` signs every session out.**
- Sign-in is rate-limited (5 attempts, then 1 a minute) and compares keys in constant time. The key itself is 256 bits, far beyond guessing.
- Older versions stored the raw key in `localStorage`. On the next visit it's traded for a session and deleted.

### 6. Cross-site request forgery (CSRF)
*A malicious page making your browser act on Word Purse while you're signed in as admin.*

- SameSite=Strict keeps the session cookie off cross-site requests.
- As a second layer, every action a cookie can authorize (edits, keep, delete, sign-in, sign-out) requires an `X-Requested-With: WordPurse` header. A browser sends that custom header to another site only after a CORS check, and CORS approves only Word Purse's own origins.

### 7. Cross-site scripting (XSS)
*Getting a submitted word to run code in other visitors' browsers.*

- React renders all user text as text, never HTML. A custom Semgrep rule fails the build if anyone adds `dangerouslySetInnerHTML`, `innerHTML`, or `document.write`.
- **Content-Security-Policy** on the site ([`_headers`](client/public/_headers)): scripts only from wordpurse.com and no inline scripts, so even an injected `<script>` wouldn't run. Network calls are limited to the site and the API, and framing is forbidden. The one exception is Cloudflare Web Analytics, which Cloudflare injects into every page; its script and reporting endpoints are allowed by name.

### 8. SQL injection
- Every query is a constant string with `$1`-style parameters. A custom Semgrep rule fails the build on SQL built with `fmt.Sprintf` or `+`.
- Search terms escape `%` and `_`, so they're matched literally rather than as wildcards.

### 9. Clickjacking, sniffing, and downgrade attacks
- `frame-ancestors 'none'` / `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and HSTS (one year, including subdomains) on both the site and the API. Admin responses are `Cache-Control: no-store`.

### 10. Vulnerable dependencies
- The [Security checks](.github/workflows/security.yml) workflow runs **govulncheck** (Go and its modules), **npm audit**, **Semgrep** (public rule packs plus [our own rules](.semgrep/word-purse.yml)), and the test suite on every push and pull request, and weekly.
- **Dependabot** opens grouped weekly update PRs.

---

## Accepted risks

These are known and judged acceptable for a site of this size. They're worth revisiting if it grows.

| Risk | Why it's accepted |
|------|-------------------|
| **Rate limits and carry counts live in memory.** A deploy resets them, and they wouldn't be shared across multiple API instances. | One instance; a reset only briefly relaxes limits. Move them to Postgres or Redis before scaling out. |
| **Visitors sharing one IP** (an office, a club's Wi-Fi) share limits, and count as one carrier or reporter. | Limits are generous enough for a group; reports from one network count once. |
| **Edit keys live in the submitter's `localStorage`.** An XSS bug could read them. | Each key edits only its own word; the CSP and Semgrep rules make XSS unlikely. Clearing browser data loses the key, and the admin can still edit. |
| **The content filter is a blocklist.** Determined people can find words it misses, and it's English-only. | Reports and the review queue are the backstop. |
| **Three reports hide a word.** A few people could hide a word they dislike. | It's only hidden, not deleted. The admin restores it with one click. |
| **`style-src 'unsafe-inline'`** in the CSP. | Chakra UI injects its styles at runtime. Scripts remain strictly locked down, which is what matters most for XSS. |
| **No audit log** of edits. | Small site with one admin; Postgres backups on Railway cover recovery. |

## Checklist for changes

- New endpoint? Add a rate limit, validate every input in the handler, and require `X-Requested-With` if a cookie can authorize it.
- New user-visible text field? Add a limit to `models`, the database constraint, and the form, and include it in `Texts()` so it gets the content filter.
- Rendering user content? Use plain JSX text. The Semgrep rules will stop raw HTML.
- Run the checks locally before pushing (see the README's **Security** section).
