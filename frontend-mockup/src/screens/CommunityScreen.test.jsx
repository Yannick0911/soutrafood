import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import CommunityScreen from './CommunityScreen'
import { UIProvider } from '../lib/UIContext'
import { listCommunityMeals, createCommunityMeal, reserveCommunityMeal } from '../api/communityMeals'

vi.mock('../api/communityMeals')

afterEach(cleanup)

const meal = {
  id: 201,
  user_id: 20,
  titre: 'Riz sauce graine',
  quantite_dispo: 4,
  zone: 'Yopougon',
  description: 'Fait maison',
  photo_base64: '/mock.webp',
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('CommunityScreen — fraîcheur post-mutation', () => {
  it('recharge GET /community-meals/ après la création d’un plat (apparaît sans rechargement manuel)', async () => {
    listCommunityMeals.mockResolvedValueOnce([]).mockResolvedValueOnce([meal])
    createCommunityMeal.mockResolvedValue({ id: 201 })

    render(
      <UIProvider>
        <CommunityScreen userToken="tok" />
      </UIProvider>,
    )

    await waitFor(() => expect(listCommunityMeals).toHaveBeenCalledTimes(1))

    fireEvent.click(screen.getByRole('button', { name: 'Partager' }))

    fireEvent.change(screen.getByLabelText(/Titre du plat/), { target: { value: 'Riz sauce graine' } })
    fireEvent.change(screen.getByLabelText(/Quantité \(parts\)/), { target: { value: '4' } })
    fireEvent.change(screen.getByLabelText(/Zone \/ Quartier/), { target: { value: 'Yopougon' } })
    fireEvent.change(screen.getByLabelText(/Adresse exacte de retrait/), { target: { value: 'Rue X' } })
    fireEvent.change(screen.getByLabelText(/Description/), { target: { value: 'Fait maison' } })

    fireEvent.click(screen.getByRole('button', { name: 'Publier gratuitement' }))

    await waitFor(() => expect(createCommunityMeal).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(listCommunityMeals).toHaveBeenCalledTimes(2))
  })

  it('recharge GET /community-meals/ après une réservation réussie', async () => {
    listCommunityMeals
      .mockResolvedValueOnce([meal])
      .mockResolvedValueOnce([{ ...meal, quantite_dispo: 3 }])
    reserveCommunityMeal.mockResolvedValue({
      code_validation: 'XYZ789',
      adresse_exacte: 'Rue X',
      telephone_cuisinier: '0700000000',
    })

    render(
      <UIProvider>
        <CommunityScreen userToken="tok" />
      </UIProvider>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Voir les détails' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmer la réservation (gratuit)' }))

    await waitFor(() => expect(reserveCommunityMeal).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(listCommunityMeals).toHaveBeenCalledTimes(2))
  })
})

describe('CommunityScreen — restriction de fiabilité', () => {
  it('affiche un message dédié (pas le toast générique) quand la réservation est refusée pour restriction', async () => {
    listCommunityMeals.mockResolvedValue([meal])
    reserveCommunityMeal.mockRejectedValue({
      status: 403,
      detail: {
        message: 'Vous êtes temporairement restreint sur les réservations de dons suite à plusieurs non-récupérations récentes.',
        restreint_jusqu_au: '2026-09-24T10:00:00',
      },
    })

    render(
      <UIProvider>
        <CommunityScreen userToken="tok" />
      </UIProvider>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Voir les détails' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmer la réservation (gratuit)' }))

    expect(await screen.findByText(/temporairement restreint/i)).toBeTruthy()
    // Le bouton de confirmation disparaît au profit du message — pas de double action possible.
    expect(screen.queryByRole('button', { name: 'Confirmer la réservation (gratuit)' })).toBeNull()
  })
})
