# 👜 Word Purse

**A stylish little home for invented words.** Live at **[wordpurse.com](https://wordpurse.com)**.

![The Word Purse home page: a glossy orange hero reading "Words worth carrying." beside an illustrated purse](docs/screenshot.jpg)

Part dictionary, part idea archive, part community bookshelf for language that doesn't exist yet, except in our heads. Coin a word, define it, use it in a sentence, tell its origin story, and browse what everyone else has invented.

Word Purse is for the words that deserve to be *carried*, *saved*, and *shown off*. It's for word collectors, whimsical thinkers, niche jokesters, poetic friends, people with very specific feelings, and anyone whose brain casually invents vocabulary.

Think Urban Dictionary, but stylish (and never x-rated). Think a Birkin bag, but for language.

---

## Features

- **Coin a word** with a definition, an example sentence, and an origin story. No account needed.
- **Browse and search** the collection by term or definition.
- **Carry a word** (upvote it). The most-carried word is featured as the *Word of the Moment*.
- **Edit your own words** from the browser you added them in.
- **Edit any word as the owner** with a private admin key, entered at `/admin`.
- **A Birkin-inspired design** in orange, cognac, cream, and gold, with Playfair Display and Lato type, saddle-stitch details, and an illustrated purse.

## Tech Stack

| Layer    | Technology |
|----------|------------|
| Frontend | React 19, Vite, Chakra UI v3, React Router |
| Backend  | Go + Gin |
| Database | PostgreSQL |
| Hosting  | Cloudflare (frontend), Railway (API + database) |

---

## Running It Locally

### Prerequisites

- Go 1.26+
- Node.js 20.19+
- PostgreSQL

### 1. Database

```bash
createdb word_purse
```

The API creates and updates its tables on startup, so there's no schema to load. `schema.sql` documents the table if you want to read or apply it by hand.

### 2. Backend

```bash
cd server
cp .env.example .env   # then fill in your database credentials
go run ./cmd/api/main.go
# API runs on http://localhost:8080
```

### 3. Frontend

```bash
cd client
npm install
npm run dev
# App runs on http://localhost:5173
```

The frontend talks to `http://localhost:8080` unless `VITE_API_URL` is set.

### Configuration

Backend settings come from environment variables, or from `server/.env` locally:

| Variable | Required | What it does |
|----------|----------|--------------|
| `DATABASE_URL` | One of these | Full Postgres connection string. Takes priority over the `DB_*` variables. |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSLMODE` | One of these | Individual connection settings, used when `DATABASE_URL` isn't set. |
| `PORT` | No | Port to listen on. Defaults to `8080`. |
| `ALLOWED_ORIGINS` | In production | Comma-separated sites allowed to call the API, e.g. `https://wordpurse.com`. `http://localhost:5173` is always allowed. |
| `ADMIN_TOKEN` | No | Secret key that can edit any word. Without it, only submitters can edit their own words. |

Frontend build setting:

| Variable | What it does |
|----------|--------------|
| `VITE_API_URL` | Where the API lives. Defaults to `http://localhost:8080`. |

---

## How Editing Works

There are no logins, so editing uses private keys:

1. When someone adds a word, the API returns a one-time **edit key**. The browser saves it in `localStorage`, and the database stores only a SHA-256 hash of it.
2. On a word's page, **Edit Entry** appears only in a browser that holds that word's key.
3. Saving sends the key in an `X-Edit-Token` header, and the API checks it against the stored hash.
4. The site owner can paste the `ADMIN_TOKEN` value into **`/admin`** (not linked anywhere). That browser can then edit every word.

Words added before edit keys existed can only be edited with the admin key.

---

## API

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/words?page=&limit=` | List words, newest first (default 20 per page, max 100) |
| GET | `/api/words/search?q=` | Search by term or definition |
| GET | `/api/words/:id` | Get one word |
| POST | `/api/words` | Add a word. The response includes a one-time `edit_token`. |
| PUT | `/api/words/:id` | Edit a word. Requires an `X-Edit-Token` header with the word's edit key or the admin key. |
| PUT | `/api/words/:id/upvote` | Carry (upvote) a word |

New and edited words need `term`, `definition`, and `submitted_by`. `example_sentence` and `origin_story` are optional. Terms must be unique.

---

## Security

**Rate limits.** Each visitor IP gets a burst allowance, then one request per interval. Limits are kept in memory, so they reset when the API restarts.

| What | Burst | Then |
|------|-------|------|
| Any API request | 60 | 10 per second |
| Add a word | 5 | 3 per minute |
| Edit a word | 10 | 12 per minute |
| Carry a word | 20 | 30 per minute |

Each visitor can also carry a given word only once a day, so scripts can't rig the Word of the Moment. Over the limit, the API answers `429` with a `Retry-After` header. The visitor's IP comes from the last `X-Forwarded-For` entry, which Railway sets, so a forged header can't dodge the limit.

**Automated checks** ([`.github/workflows/security.yml`](.github/workflows/security.yml)) run on every push and pull request, and weekly:
- **Semgrep:** public rule packs for Go, React, JavaScript, and leaked secrets, plus Word Purse's own rules in [`.semgrep/`](.semgrep/word-purse.yml). Those rules block raw-HTML rendering (XSS), SQL built from strings (injection), `==` on tokens (timing attacks), and a hardcoded admin token.
- **govulncheck:** known vulnerabilities in Go and in Go dependencies the code actually calls.
- **npm audit:** high or critical vulnerabilities in frontend packages.
- **Go tests** (with the race detector) and **ESLint**.

**Dependabot** ([`.github/dependabot.yml`](.github/dependabot.yml)) opens weekly pull requests to update Go, npm, and GitHub Actions dependencies.

To run the same checks locally:

```bash
uvx semgrep scan --error --config p/golang --config p/react --config p/javascript --config p/secrets --config .semgrep/
(cd server && go test -race ./... && go run golang.org/x/vuln/cmd/govulncheck@latest ./...)
(cd client && npm run lint && npm audit --audit-level=high)
```

---

## Deployment

**Frontend → Cloudflare.** Every push to `main` runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). The workflow builds the client with `VITE_API_URL=https://api.wordpurse.com` and deploys `client/dist` as static assets using [`wrangler.toml`](wrangler.toml). Unknown paths fall back to the app, so links like `/words/:id` load directly. The workflow needs the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets.

**API + database → Railway.** The `word-purse` service redeploys from `main` and connects to a Railway Postgres service. Set `DATABASE_URL`, `ALLOWED_ORIGINS`, and `ADMIN_TOKEN` on the service.

**Domains (Cloudflare DNS):**
- `wordpurse.com` serves the site.
- `www` and `http://` redirect to `https://wordpurse.com`.
- `api.wordpurse.com` is a CNAME to Railway, plus Railway's `_railway-verify.api` TXT record. Keep both **DNS only** (grey cloud) so Railway can issue the certificate.

---

## Project Structure

```
word-purse/
├── client/                    # React + Vite frontend
│   ├── brand/                 # Sources for the app icon and share image
│   ├── public/                # Favicons, app icons, share image (`npm run icons` rebuilds the icons)
│   └── src/
│       ├── api/words.js       # API calls + edit-key storage
│       ├── components/        # NavBar, Footer, WordCard, SearchBar, PurseIllustration
│       │   ├── ui.jsx         # Shared design pieces (buttons, headings, ornaments)
│       │   └── tokens.js      # Colors and fonts
│       ├── pages/             # Home, Add/Edit, Word detail, Admin
│       └── theme.js           # Chakra UI theme
├── server/                    # Go + Gin API
│   ├── cmd/api/main.go        # Entry point and routes
│   └── internal/
│       ├── db/                # Connection + startup migration
│       ├── handlers/          # Word handlers, including edit-key checks
│       ├── middleware/        # CORS
│       └── models/            # Word types
├── schema.sql                 # Reference schema
└── wrangler.toml              # Cloudflare static-site config
```

---

> *Because some invented words are too good to lose. Because language should have a place for delight.*
