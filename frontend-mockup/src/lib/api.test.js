import { describe, it, expect, vi, beforeEach } from 'vitest'
import { apiFetch, ApiError, setUnauthorizedHandler } from './api'

beforeEach(() => {
  global.fetch = vi.fn()
  setUnauthorizedHandler(() => {})
})

describe('apiFetch', () => {
  it('attache le header Authorization quand un token est fourni', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => ({ ok: true }),
    })
    await apiFetch('/orders/me', { token: 'abc' })
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer abc')
  })

  it("n'attache aucun header Authorization sans token", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => ({ ok: true }),
    })
    await apiFetch('/boxes/')
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBeUndefined()
  })

  it('lève ApiError avec le detail du backend sur réponse non-ok', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ detail: 'Panier non disponible ou épuisé' }),
    })
    await expect(apiFetch('/orders/', { method: 'POST', body: { box_id: 1 } })).rejects.toMatchObject({
      status: 400,
      detail: 'Panier non disponible ou épuisé',
    })
  })

  it('normalise un échec réseau (backend injoignable) en ApiError avec un message clair', async () => {
    global.fetch.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(apiFetch('/boxes/')).rejects.toMatchObject({
      status: 0,
      detail: 'Impossible de contacter le serveur. Vérifiez votre connexion.',
    })
  })

  it('déclenche onUnauthorized sur 401 avant de lever ApiError', async () => {
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    global.fetch.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ detail: 'Token invalide ou expiré' }),
    })
    await expect(apiFetch('/orders/me', { token: 'expired' })).rejects.toBeInstanceOf(ApiError)
    expect(handler).toHaveBeenCalledOnce()
  })
})
