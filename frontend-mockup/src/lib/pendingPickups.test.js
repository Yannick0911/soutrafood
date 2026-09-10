import { describe, it, expect } from 'vitest'
import { pendingPickups } from './pendingPickups'

describe('pendingPickups', () => {
  it('retourne les commandes dont le statut est en_attente', () => {
    const orders = [
      { id: 1, statut: 'en_attente' },
      { id: 2, statut: 'recuperee' },
      { id: 3, statut: 'en_attente' },
      { id: 4, statut: 'annulee' },
    ]
    expect(pendingPickups(orders)).toEqual([
      { id: 1, statut: 'en_attente' },
      { id: 3, statut: 'en_attente' },
    ])
  })

  it("renvoie un tableau vide s'il n'y a aucune commande en attente", () => {
    expect(pendingPickups([{ id: 1, statut: 'recuperee' }])).toEqual([])
  })
})
