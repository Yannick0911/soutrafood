import { describe, it, expect, vi, beforeEach } from 'vitest'
import { listCommunityMeals, createCommunityMeal, reserveCommunityMeal, deleteCommunityMeal } from './communityMeals'

beforeEach(() => {
  global.fetch = vi.fn()
})

describe('listCommunityMeals', () => {
  it('récupère GET /community-meals/ sans token (route publique)', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => [{ id: 201 }],
    })
    const result = await listCommunityMeals()
    expect(global.fetch.mock.calls[0][0]).toContain('/community-meals/')
    expect(result).toEqual([{ id: 201 }])
  })
})

describe('createCommunityMeal', () => {
  it('poste le plat sur /community-meals/ avec le token', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => ({ id: 204 }),
    })
    const meal = { titre: 'Riz sauce', quantite_dispo: 3, zone: 'Cocody', adresse_exacte: 'Rue X', description: 'desc' }
    await createCommunityMeal(meal, 'tok')
    expect(global.fetch.mock.calls[0][0]).toContain('/community-meals/')
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual(meal)
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer tok')
  })

  it('lève ApiError 401 sans token valide', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ detail: 'Token manquant' }),
    })
    await expect(createCommunityMeal({ titre: 'x' }, null)).rejects.toMatchObject({ status: 401 })
  })
})

describe('reserveCommunityMeal', () => {
  it('poste meal_id sur /community-orders/ avec le token', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => ({ code_validation: 'XYZ789', adresse_exacte: 'Rue X', telephone_cuisinier: '0700000000' }),
    })
    const result = await reserveCommunityMeal(201, 'tok')
    expect(global.fetch.mock.calls[0][0]).toContain('/community-orders/')
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ meal_id: 201 })
    expect(result.adresse_exacte).toBe('Rue X')
  })

  it('lève ApiError 400 en cas de réservation de son propre plat', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ detail: 'Vous ne pouvez pas réserver votre propre plat.' }),
    })
    await expect(reserveCommunityMeal(201, 'tok')).rejects.toMatchObject({ status: 400 })
  })
})

describe('deleteCommunityMeal', () => {
  it('envoie DELETE /community-meals/{id} avec le token', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => ({ message: 'Plat supprimé avec succès' }),
    })
    await deleteCommunityMeal(201, 'tok')
    expect(global.fetch.mock.calls[0][0]).toContain('/community-meals/201')
    expect(global.fetch.mock.calls[0][1].method).toBe('DELETE')
  })

  it('lève ApiError 409 si des réservations actives existent', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ detail: 'Impossible de supprimer un repas avec des réservations actives' }),
    })
    await expect(deleteCommunityMeal(201, 'tok')).rejects.toMatchObject({ status: 409 })
  })
})
