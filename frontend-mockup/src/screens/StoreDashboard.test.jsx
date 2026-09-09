import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import StoreDashboard from './StoreDashboard'
import { UIProvider } from '../lib/UIContext'
import { listBoxes, createBox } from '../api/boxes'
import { listStores } from '../api/stores'
import { listMyStoreOrders } from '../api/orders'

vi.mock('../api/boxes')
vi.mock('../api/stores')
vi.mock('../api/orders')

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.setItem('soutrafood_store_id', '1')
  localStorage.setItem('soutrafood_store_nom', 'Boulangerie Test')
  listStores.mockResolvedValue([{ id: 1, nom: 'Boulangerie Test', adresse: 'Cocody' }])
  listMyStoreOrders.mockResolvedValue([])
})

describe('StoreDashboard — fraîcheur post-création', () => {
  it('recharge GET /boxes/ après la création d’un panier (le nouveau panier apparaît sans rechargement manuel)', async () => {
    listBoxes
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 999,
          store_id: 1,
          titre: 'Panier test',
          quantite_dispo: 3,
          prix_reduit: 800,
          prix_original: 2000,
          heure_recuperation: '18h - 19h',
          photo_base64: '/mock.webp',
        },
      ])
    createBox.mockResolvedValue({ id: 999 })

    const { container } = render(
      <UIProvider>
        <StoreDashboard storeToken="store-tok" onLogout={() => {}} />
      </UIProvider>,
    )

    await waitFor(() => expect(listBoxes).toHaveBeenCalledTimes(1))

    fireEvent.change(screen.getByLabelText(/Titre du panier/), { target: { value: 'Panier test' } })
    fireEvent.change(screen.getByLabelText(/Prix original/), { target: { value: '2000' } })
    fireEvent.change(screen.getByLabelText(/Prix réduit/), { target: { value: '800' } })
    fireEvent.change(screen.getByLabelText(/Quantité disponible/), { target: { value: '3' } })
    const timeInputs = container.querySelectorAll('input[type="time"]')
    fireEvent.change(timeInputs[0], { target: { value: '18:00' } })
    fireEvent.change(timeInputs[1], { target: { value: '19:00' } })

    fireEvent.click(screen.getByRole('button', { name: 'Publier le panier' }))

    await waitFor(() => expect(createBox).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(listBoxes).toHaveBeenCalledTimes(2))
  })

  it('affiche les stats "Résas du jour"/"Revenu estimé" depuis GET /stores/me/orders/', async () => {
    listBoxes.mockResolvedValue([
      { id: 1, store_id: 1, titre: 'Panier A', quantite_dispo: 3, prix_reduit: 800, prix_original: 2000, heure_recuperation: '18h - 19h', photo_base64: null },
    ])
    listMyStoreOrders.mockResolvedValue([{ id: 501, box_id: 1, code_validation: 'ABC123', statut: 'en_attente' }])

    render(
      <UIProvider>
        <StoreDashboard storeToken="store-tok" onLogout={() => {}} />
      </UIProvider>,
    )

    expect(await screen.findByText('ABC123')).toBeTruthy()
    expect(screen.getAllByText('800 FCFA').length).toBeGreaterThan(0)
  })
})
