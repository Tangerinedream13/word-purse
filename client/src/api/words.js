const BASE = import.meta.env.VITE_API_URL || "http://localhost:8080"

// Edit keys live only in this browser: one per word the visitor added,
// plus an optional admin key that can edit any word.
const TOKENS_KEY = "wordpurse.editTokens"
const ADMIN_KEY = "wordpurse.adminKey"

function readTokens() {
  try {
    return JSON.parse(localStorage.getItem(TOKENS_KEY)) || {}
  } catch {
    return {}
  }
}

function saveEditToken(id, token) {
  try {
    localStorage.setItem(TOKENS_KEY, JSON.stringify({ ...readTokens(), [id]: token }))
  } catch {
    // storage unavailable (e.g. private mode): the word just won't be editable here
  }
}

export function getAdminKey() {
  try {
    return localStorage.getItem(ADMIN_KEY) || ""
  } catch {
    return ""
  }
}

export function setAdminKey(key) {
  localStorage.setItem(ADMIN_KEY, key)
}

export function clearAdminKey() {
  localStorage.removeItem(ADMIN_KEY)
}

function getEditToken(id) {
  return readTokens()[id] || getAdminKey() || null
}

export function canEdit(id) {
  return Boolean(getEditToken(id))
}

async function errorFrom(res, fallback) {
  const err = await res.json().catch(() => ({}))
  return new Error(err.error || fallback)
}

export async function listWords({ page = 1, limit = 20 } = {}) {
  const res = await fetch(`${BASE}/api/words?page=${page}&limit=${limit}`)
  if (!res.ok) throw new Error("Failed to fetch words")
  return res.json()
}

export async function getWord(id) {
  const res = await fetch(`${BASE}/api/words/${id}`)
  if (!res.ok) throw new Error("Word not found")
  return res.json()
}

export async function searchWords(q) {
  const res = await fetch(`${BASE}/api/words/search?q=${encodeURIComponent(q)}`)
  if (!res.ok) throw new Error("Search failed")
  return res.json()
}

export async function createWord(data) {
  const res = await fetch(`${BASE}/api/words`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
  if (!res.ok) throw await errorFrom(res, "Failed to add word")
  const { edit_token, ...word } = await res.json()
  if (edit_token) saveEditToken(word.id, edit_token)
  return word
}

export async function updateWord(id, data) {
  const res = await fetch(`${BASE}/api/words/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-Edit-Token": getEditToken(id) || "" },
    body: JSON.stringify(data),
  })
  if (!res.ok) throw await errorFrom(res, "Failed to save changes")
  return res.json()
}

export async function upvoteWord(id) {
  const res = await fetch(`${BASE}/api/words/${id}/upvote`, { method: "PUT" })
  if (!res.ok) throw new Error("Failed to upvote")
  return res.json()
}
