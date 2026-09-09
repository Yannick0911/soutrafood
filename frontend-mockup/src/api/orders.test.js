import { describe, it, expect, vi, beforeEach } from 'vitest'
import { listMyOrders, rateOrder, listMyStoreOrders } from './orders'

beforeEach(() => {
  global.fetch = vi.fn()
})

describe('listMyOrders', () => {
  it('récupère GET /orders/me avec le token', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => [{ id: 501 }],
    })
    const result = await listMyOrders('tok')
    expect(global.fetch.mock.calls[0][0]).toContain('/orders/me')
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer tok')
    expect(result).toEqual([{ id: 501 }])
  })
})

describe('listMyStoreOrders', () => {
  it('récupère GET /stores/me/orders/ avec le token', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => [{ id: 501, box_id: 101 }],
    })
    const result = await listMyStoreOrders('store-tok')
    expect(global.fetch.mock.calls[0][0]).toContain('/stores/me/orders/')
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer store-tok')
    expect(result).toEqual([{ id: 501, box_id: 101 }])
  })
})

describe('rateOrder', () => {
  it('poste la note sur /orders/{id}/rate avec le token', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => ({ id: 501, note: 5 }),
    })
    await rateOrder(501, 5, 'tok')
    expect(global.fetch.mock.calls[0][0]).toContain('/orders/501/rate')
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ note: 5 })
  })

  it('lève ApiError 403 sur commande appartenant à un autre utilisateur', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ detail: "Cette commande n'appartient pas à cet utilisateur" }),
    })
    await expect(rateOrder(999, 5, 'tok')).rejects.toMatchObject({ status: 403 })
  })
})
