// Thin API layer. Everything the UI knows about the backend lives here.

// In dev, Vite proxies /api to the local FastAPI server, so a relative path
// works and CORS never comes up. In production the two are on different
// origins (Vercel and Render), so the base URL has to be injected at build.
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }

  const res = await fetch(`${BASE}${path}`, { ...options, headers })
  if (!res.ok) {
    // FastAPI puts human-readable errors in `detail`; surface them rather than
    // showing a bare status code.
    let detail = `Request failed (${res.status})`
    try {
      const body = await res.json()
      if (body?.detail) {
        detail = typeof body.detail === 'string'
          ? body.detail
          : body.detail[0]?.msg ?? detail
      }
    } catch {
      /* response had no JSON body */
    }
    throw new Error(detail)
  }
  return res.json()
}

export const getHealth = () => request('/api/health')
export const getExamples = () => request('/api/examples')

export const validateIdea = (idea, topK) =>
  request('/api/validate', {
    method: 'POST',
    body: JSON.stringify({ idea, top_k: topK }),
  })
