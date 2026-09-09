import { describe, it, expect, vi, beforeEach } from 'vitest'
import { listBoxes, reserveBox, createBox, updateBox, deleteBox } from './boxes'
import { ApiError } from '../lib/api'

beforeEach(() => {
  global.fetch = vi.fn()
})

describe('listBoxes', () => {
  it('récupère GET /boxes/ sans token (route publique)', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => [{ id: 101 }],
    })
    const result = await listBoxes()
    expect(global.fetch.mock.calls[0][0]).toContain('/boxes/')
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBeUndefined()
    expect(result).toEqual([{ id: 101 }])
  })
})

describe('reserveBox', () => {
  it('poste box_id sur /orders/ avec le token', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => ({ id: 501, code_validation: 'ABC123' }),
    })
    const result = await reserveBox(101, 'tok')
    expect(global.fetch.mock.calls[0][0]).toContain('/orders/')
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ box_id: 101 })
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer tok')
    expect(result.code_validation).toBe('ABC123')
  })

  it('lève ApiError 400 sur panier épuisé', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ detail: 'Panier non disponible ou épuisé' }),
    })
    await expect(reserveBox(104, 'tok')).rejects.toMatchObject({ status: 400 })
  })
})

describe('createBox', () => {
  it('poste le panier sur /boxes/ avec le token, sans store_id dans le corps', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => ({ id: 108, store_id: 1 }),
    })
    const box = { titre: 'Panier test', prix_original: 2000, prix_reduit: 800, quantite_dispo: 3, heure_recuperation: '18h' }
    await createBox(box, 'store-tok')
    expect(global.fetch.mock.calls[0][0]).toContain('/boxes/')
    const sentBody = JSON.parse(global.fetch.mock.calls[0][1].body)
    expect(sentBody).toEqual(box)
    expect(sentBody.store_id).toBeUndefined()
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer store-tok')
  })

  it('lève ApiError 400 quand prix_reduit >= prix_original', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ detail: 'Le prix réduit doit être strictement inférieur au prix original.' }),
    })
    await expect(
      createBox({ titre: 'x', prix_original: 100, prix_reduit: 200, quantite_dispo: 1, heure_recuperation: '18h' }, 'tok'),
    ).rejects.toMatchObject({ status: 400 })
  })
})

describe('updateBox', () => {
  it('envoie PUT /boxes/{id} avec le token', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => ({ id: 101, titre: 'Nouveau titre' }),
    })
    await updateBox(101, { titre: 'Nouveau titre' }, 'tok')
    expect(global.fetch.mock.calls[0][0]).toContain('/boxes/101')
    expect(global.fetch.mock.calls[0][1].method).toBe('PUT')
  })

  it('lève ApiError 403 sur panier appartenant à un autre commerce', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ detail: "Ce panier n'appartient pas à ce magasin" }),
    })
    await expect(updateBox(999, { titre: 'x' }, 'tok')).rejects.toMatchObject({ status: 403 })
  })
})

describe('deleteBox', () => {
  it('envoie DELETE /boxes/{id} avec le token', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => ({ message: 'Panier supprimé avec succès' }),
    })
    await deleteBox(101, 'tok')
    expect(global.fetch.mock.calls[0][0]).toContain('/boxes/101')
    expect(global.fetch.mock.calls[0][1].method).toBe('DELETE')
  })

  it('lève ApiError 403 sur panier appartenant à un autre commerce', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ detail: "Ce panier n'appartient pas à ce magasin" }),
    })
    await expect(deleteBox(999, 'tok')).rejects.toBeInstanceOf(ApiError)
  })
})
