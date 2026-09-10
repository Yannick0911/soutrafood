import { describe, it, expect, vi, beforeEach } from 'vitest'
import { login, registerUser, storeLogin, logout } from './auth'
import { ApiError } from '../lib/api'

beforeEach(() => {
  global.fetch = vi.fn()
})

describe('login', () => {
  it('poste telephone/mot_de_passe sur /login/ et retourne le token', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => ({ id: 12, telephone: '0701020304', nom_complet: 'Awa Koffi', token: 'tok' }),
    })
    const result = await login('0701020304', 'test1234')
    expect(global.fetch.mock.calls[0][0]).toContain('/login/')
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({
      telephone: '0701020304',
      mot_de_passe: 'test1234',
    })
    expect(result.token).toBe('tok')
  })

  it('lève ApiError 401 sur identifiants incorrects', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ detail: 'Identifiants incorrects' }),
    })
    await expect(login('0701020304', 'mauvais')).rejects.toBeInstanceOf(ApiError)
  })
})

describe('registerUser', () => {
  it('poste nom_complet/telephone/mot_de_passe sur /users/', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => ({ id: 12, nom_complet: 'Awa Koffi', telephone: '0701020304' }),
    })
    await registerUser('Awa Koffi', '0701020304', 'test1234')
    expect(global.fetch.mock.calls[0][0]).toContain('/users/')
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({
      nom_complet: 'Awa Koffi',
      telephone: '0701020304',
      mot_de_passe: 'test1234',
    })
  })

  it('lève ApiError 400 sur téléphone déjà utilisé', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ detail: 'Ce numéro de téléphone est déjà utilisé.' }),
    })
    await expect(registerUser('Awa', '0701020304', 'x')).rejects.toMatchObject({ status: 400 })
  })
})

describe('storeLogin', () => {
  it('poste telephone_gerant/mot_de_passe sur /stores/login/', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-length': '2' }),
      json: async () => ({ id: 1, nom: 'Boulangerie Le Bon Pain', token: 'tok' }),
    })
    const result = await storeLogin('0708112233', 'test1234')
    expect(global.fetch.mock.calls[0][0]).toContain('/stores/login/')
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({
      telephone_gerant: '0708112233',
      mot_de_passe: 'test1234',
    })
    expect(result.token).toBe('tok')
  })

  it('lève ApiError 401 sur identifiants incorrects', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ detail: 'Identifiants incorrects' }),
    })
    await expect(storeLogin('0708112233', 'mauvais')).rejects.toBeInstanceOf(ApiError)
  })
})

describe('logout', () => {
  it('poste le token sur /logout/', async () => {
    global.fetch.mockResolvedValue({ ok: true, status: 204, headers: new Headers() })
    await logout('un-token')
    expect(global.fetch.mock.calls[0][0]).toContain('/logout/')
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer un-token')
  })
})
