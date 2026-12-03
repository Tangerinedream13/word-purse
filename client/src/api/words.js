const BASE = import.meta.env.VITE_API_URL || "http://localhost:8080"

// Sent on requests that change things. The API requires it on anything an
// admin cookie can authorize; other websites can't add it (CSRF guard).
const APP_HEADER = { "X-Requested-With": "WordPurse" }

// Per-word edit keys live in this browser, one for each word the visitor added.
// The admin uses a secure session cookie instead, which page scripts can't read.
const TOKENS_KEY = "wordpurse.editTokens"
// Not a secret: just remembers that this browser signed in, so Edit links show
// without waiting on the server. The server checks the real cookie every time.
const ADMIN_FLAG = "wordpurse.isAdmin"
// Where older versions stored the raw admin key. Migrated to a session, then removed.
const LEGACY_ADMIN_KEY = "wordpurse.adminKey"

function storage(fn, fallback) {
  try {
    return fn(window.localStorage)
  } catch {
    return fallback // storage unavailable (e.g. private mode)
  }
}

function readTokens() {
  return storage(s => JSON.parse(s.getItem(TOKENS_KEY)) || {}, {})
}

function saveEditToken(id, token) {
  storage(s => s.setItem(TOKENS_KEY, JSON.stringify({ ...readTokens(), [id]: token })))
}

function setAdminFlag(on) {
  storage(s => (on ? s.setItem(ADMIN_FLAG, "1") : s.removeItem(ADMIN_FLAG)))
}

export function isAdminHere() {
  return storage(s => s.getItem(ADMIN_FLAG) === "1", false)
}

export function canEdit(id) {
  return Boolean(readTokens()[id]) || isAdminHere()
}

async function errorFrom(res, fallback) {
  const err = await res.json().catch(() => ({}))
  if (res.status === 429) return new Error(err.error || "Too many requests. Please try again in a moment.")
  return new Error(err.error || fallback)
}

// ---- Words ------------------------------------------------------------------

export async function listWords({ page = 1, limit = 20 } = {}) {
  const res = await fetch(`${BASE}/api/words?page=${page}&limit=${limit}`)
  if (!res.ok) throw await errorFrom(res, "Failed to fetch words")
  return res.json()
}

export async function getWord(id) {
  // Credentials so the admin can open hidden words.
  const res = await fetch(`${BASE}/api/words/${encodeURIComponent(id)}`, { credentials: "include" })
  if (!res.ok) throw await errorFrom(res, "Word not found")
  return res.json()
}

export async function searchWords(q) {
  const res = await fetch(`${BASE}/api/words/search?q=${encodeURIComponent(q)}`)
  if (!res.ok) throw await errorFrom(res, "Search failed")
  return res.json()
}

export async function createWord(data) {
  const res = await fetch(`${BASE}/api/words`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...APP_HEADER },
    body: JSON.stringify(data),
  })
  if (!res.ok) throw await errorFrom(res, "Failed to add word")
  const { edit_token, ...word } = await res.json()
  if (edit_token) saveEditToken(word.id, edit_token)
  return word
}

export async function updateWord(id, data) {
  const res = await fetch(`${BASE}/api/words/${encodeURIComponent(id)}`, {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...APP_HEADER,
      "X-Edit-Token": readTokens()[id] || "",
    },
    body: JSON.stringify(data),
  })
  if (!res.ok) throw await errorFrom(res, "Failed to save changes")
  return res.json()
}

export async function upvoteWord(id) {
  const res = await fetch(`${BASE}/api/words/${encodeURIComponent(id)}/upvote`, { method: "PUT" })
  if (!res.ok) throw await errorFrom(res, "Failed to upvote")
  return res.json()
}

export async function reportWord(id, reason) {
  const res = await fetch(`${BASE}/api/words/${encodeURIComponent(id)}/report`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...APP_HEADER },
    body: JSON.stringify({ reason }),
  })
  if (!res.ok) throw await errorFrom(res, "Couldn't send your report")
  return res.json()
}

// ---- Admin ------------------------------------------------------------------

async function adminFetch(path, { method = "GET", body } = {}) {
  const res = await fetch(`${BASE}/api/admin${path}`, {
    method,
    credentials: "include",
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...APP_HEADER },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 401 && path !== "/login") setAdminFlag(false)
  if (!res.ok) throw await errorFrom(res, "Something went wrong")
  return res.json()
}

export async function adminLogin(key) {
  const data = await adminFetch("/login", { method: "POST", body: { key } })
  setAdminFlag(true)
  return data
}

export async function adminLogout() {
  try {
    await adminFetch("/logout", { method: "POST" })
  } finally {
    setAdminFlag(false)
  }
}

export async function adminSession() {
  const { admin } = await adminFetch("/session")
  setAdminFlag(admin)
  return admin
}

export const listReports = () => adminFetch("/reports").then(d => d.words)
export const keepWord = id => adminFetch(`/words/${encodeURIComponent(id)}/keep`, { method: "POST" })
export const deleteWord = id => adminFetch(`/words/${encodeURIComponent(id)}`, { method: "DELETE" })

// Run once on page load: swaps an admin key stored by older versions for a
// secure session (then deletes the key), and refreshes the signed-in flag.
export async function syncAdminSession() {
  const legacyKey = storage(s => s.getItem(LEGACY_ADMIN_KEY), null)
  if (legacyKey) {
    try {
      await adminLogin(legacyKey)
      storage(s => s.removeItem(LEGACY_ADMIN_KEY))
    } catch (e) {
      // A rejected key is useless; drop it. On a network error, try next visit.
      if (/didn't work/.test(e.message)) storage(s => s.removeItem(LEGACY_ADMIN_KEY))
    }
    return
  }
  if (isAdminHere()) {
    await adminSession().catch(() => {})
  }
}
