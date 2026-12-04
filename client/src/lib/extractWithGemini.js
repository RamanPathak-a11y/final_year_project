// Sends ONE downscaled photo to /api/extract. Only called after the user agreed in the consent dialog.
const API = import.meta.env.VITE_API_URL || ''

export const GEMINI_FAILED_MESSAGE = "Couldn't read this photo. Please type the text instead."

export async function extractWithGemini(kind, blob) {
  const form = new FormData()
  form.append('kind', kind)
  form.append('image', blob, 'label.jpg')
  let res
  try {
    res = await fetch(`${API}/api/extract`, { method: 'POST', body: form })
  } catch {
    throw new Error(GEMINI_FAILED_MESSAGE)
  }
  let body = null
  try {
    body = await res.json()
  } catch {
    body = null
  }
  if (!res.ok || !body || !body.ok) throw new Error((body && body.error) || GEMINI_FAILED_MESSAGE)
  return body // { ok, kind, data }
}
