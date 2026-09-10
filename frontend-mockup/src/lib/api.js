const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8010'

export class ApiError extends Error {
  constructor(status, detail) {
    super(detail || `Erreur API (${status})`)
    this.status = status
    this.detail = detail
  }
}

let onUnauthorized = () => {}
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn
}

export async function apiFetch(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    // fetch() rejette (backend injoignable, coupure réseau) avant même de
    // produire une réponse HTTP — normalisé en ApiError ici, seul point
    // d'entrée de l'API, plutôt que de laisser chaque écran appelant
    // deviner comment gérer une TypeError brute.
    throw new ApiError(0, 'Impossible de contacter le serveur. Vérifiez votre connexion.')
  }

  if (res.status === 401) {
    onUnauthorized()
  }

  if (!res.ok) {
    const payload = await res.json().catch(() => null)
    throw new ApiError(res.status, payload?.detail)
  }

  if (res.status === 204 || res.headers.get('content-length') === '0') return null
  return res.json()
}
