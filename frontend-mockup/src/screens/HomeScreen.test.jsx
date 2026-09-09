import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import HomeScreen from './HomeScreen'
import { UIProvider } from '../lib/UIContext'
import { listBoxes, reserveBox } from '../api/boxes'
import { listStores } from '../api/stores'

vi.mock('../api/boxes')
vi.mock('../api/stores')

afterEach(cleanup)

const box = {
  id: 101,
  store_id: 1,
  titre: 'Panier Viennoiseries',
  prix_original: 2000,
  prix_reduit: 800,
  quantite_dispo: 3,
  heure_recuperation: '18h - 19h',
  photo_base64: '/mock.webp',
}

beforeEach(() => {
  vi.clearAllMocks()
  listStores.mockResolvedValue([{ id: 1, nom: 'Boulangerie Test' }])
})

describe('HomeScreen — fraîcheur post-réservation', () => {
  it('recharge GET /boxes/ après une réservation réussie (le stock affiché ne reste pas figé)', async () => {
    listBoxes
      .mockResolvedValueOnce([box])
      .mockResolvedValueOnce([{ ...box, quantite_dispo: 2 }])
    reserveBox.mockResolvedValue({ id: 501, code_validation: 'ABC123' })

    render(
      <UIProvider>
        <HomeScreen userToken="tok" displayName="Awa" />
      </UIProvider>,
    )

    const reserveButton = await screen.findByRole('button', { name: /Réserver/ })
    fireEvent.click(reserveButton)

    fireEvent.change(await screen.findByPlaceholderText('Ex: 0707070707'), { target: { value: '0707070707' } })
    fireEvent.click(screen.getByRole('button', { name: 'Payer et valider' }))

    await waitFor(() => expect(listBoxes).toHaveBeenCalledTimes(2), { timeout: 4000 })
  }, 8000)
})
