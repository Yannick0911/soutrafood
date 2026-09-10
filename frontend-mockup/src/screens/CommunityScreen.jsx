import { useEffect, useState } from 'react'
import BottomSheet from '../components/BottomSheet'
import Modal, { ModalHeader } from '../components/Modal'
import ReservationSuccessModal from '../components/ReservationSuccessModal'
import compressImage from '../lib/compressImage'
import { useUI } from '../lib/UIContext'
import Container from '../components/Container'
import EmptyState from '../components/EmptyState'
import GhostCard from '../components/GhostCard'
import { listCommunityMeals, createCommunityMeal, reserveCommunityMeal } from '../api/communityMeals'

const EMPTY_FORM = { titre: '', quantite_dispo: 1, zone: '', adresse_exacte: '', description: '', photo_base64: null }

export default function CommunityScreen({ userToken }) {
  const [meals, setMeals] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [detailMeal, setDetailMeal] = useState(null)
  const [reserving, setReserving] = useState(false)
  const [successReservation, setSuccessReservation] = useState(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [restriction, setRestriction] = useState(null)
  const { toast } = useUI()

  function loadMeals() {
    setLoading(true)
    listCommunityMeals()
      .then((data) => {
        setMeals(data)
        setError(null)
      })
      .catch((e) => setError(e.detail || 'Impossible de charger les plats partagés.'))
      .finally(() => setLoading(false))
  }

  useEffect(loadMeals, [])

  async function confirmReservation() {
    setReserving(true)
    setRestriction(null)
    try {
      const result = await reserveCommunityMeal(detailMeal.id, userToken)
      setSuccessReservation(result)
      setDetailMeal(null)
      loadMeals()
    } catch (e) {
      // Restriction de fiabilité (PLAN_FIABILITE_VOISINS.md §2) : seule route
      // de l'API à structurer `detail` en objet plutôt qu'en chaîne — message
      // dédié dans la fiche, pas le toast d'erreur générique.
      if (e.status === 403 && e.detail?.restreint_jusqu_au) {
        setRestriction(e.detail)
      } else {
        toast(e.detail || 'Impossible de réserver ce plat.', 'error')
      }
    } finally {
      setReserving(false)
    }
  }

  function handleCreated() {
    setCreateOpen(false)
    toast('Votre repas solidaire a été publié avec succès !')
    loadMeals()
  }

  return (
    <div className="pb-8">
      <header className="bg-gradient-to-br from-olive-50 via-white to-white border-b border-stone-200">
        <Container className="pt-6 pb-4 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-stone-900 tracking-tight">Le Coin des Voisins</h1>
            <p className="text-sm text-stone-500 mt-0.5">Des plats faits maison, partagés entre voisins.</p>
          </div>
          <button
            onClick={() => setCreateOpen(true)}
            className="shrink-0 flex items-center gap-1.5 bg-stone-100 text-stone-800 font-bold text-sm border-2 border-stone-200 px-4 py-2.5 rounded-full hover:bg-stone-200 active:scale-95 transition-all duration-150"
          >
            <PlusIcon />
            Partager
          </button>
        </Container>
      </header>

      {error && (
        <Container className="pt-4">
          <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl p-4">{error}</p>
        </Container>
      )}

      <Container className="pt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {loading ? (
          Array.from({ length: 2 }).map((_, i) => <MealCardSkeleton key={i} />)
        ) : meals.length === 0 ? (
          <EmptyState
            icon={<BowlIcon />}
            title="Sois le premier à partager un plat"
            subtitle="Un plat en trop après un repas de famille ? Partage-le gratuitement avec le quartier."
            action={
              <button
                onClick={() => setCreateOpen(true)}
                className="bg-orange-500 text-white font-bold text-sm px-5 py-2.5 rounded-full hover:bg-orange-600 active:scale-95 transition-all duration-150"
              >
                Partager un plat
              </button>
            }
          />
        ) : (
          <>
            {meals.map((meal, i) => (
              <MealCard key={meal.id} meal={meal} index={i} onOpenDetail={() => setDetailMeal(meal)} />
            ))}
            {meals.length <= 3 && <GhostCard message="D'autres voisins partagent chaque jour, reviens voir." />}
          </>
        )}
      </Container>

      <BottomSheet open={!!detailMeal} onClose={() => { setDetailMeal(null); setRestriction(null) }}>
        {detailMeal && (
          <div className="p-6 pt-4">
            <img
              src={detailMeal.photo_base64}
              alt={detailMeal.titre}
              className="w-full h-44 object-cover rounded-2xl mb-4"
            />
            <p className="text-xs font-bold text-olive-700 mb-1">Un voisin du quartier · {detailMeal.zone}</p>
            <h2 className="text-xl font-extrabold text-stone-900 mb-2">{detailMeal.titre}</h2>
            <p className="text-sm text-stone-600 leading-relaxed mb-4">{detailMeal.description}</p>
            <p className="text-xs text-stone-500 mb-6">
              L'adresse exacte de retrait vous sera communiquée après confirmation de la réservation.
            </p>
            {restriction ? (
              <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 text-sm text-orange-800">
                <p className="font-bold mb-1">Réservation temporairement indisponible</p>
                <p>{restriction.message}</p>
                <p className="mt-2 text-xs text-orange-600">
                  Réessayez à partir du{' '}
                  {new Date(restriction.restreint_jusqu_au).toLocaleDateString('fr-FR', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                  .
                </p>
              </div>
            ) : (
              <button
                onClick={confirmReservation}
                disabled={reserving}
                className="w-full bg-olive-700 text-white font-bold py-4 rounded-full shadow-lg hover:bg-olive-800 active:scale-[0.98] transition-all duration-150 disabled:opacity-70"
              >
                {reserving ? 'Réservation...' : 'Confirmer la réservation (gratuit)'}
              </button>
            )}
          </div>
        )}
      </BottomSheet>

      <ReservationSuccessModal
        open={!!successReservation}
        title="Réservation solidaire !"
        subtitle="Merci de participer à cette initiative."
        code={successReservation?.code_validation}
        details={
          successReservation && [
            { label: 'Lieu exact', value: successReservation.adresse_exacte },
            { label: 'Téléphone cuisinier', value: successReservation.telephone_cuisinier },
          ]
        }
        onClose={() => setSuccessReservation(null)}
      />

      <CreateMealModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={handleCreated} userToken={userToken} />
    </div>
  )
}

function MealCard({ meal, index, onOpenDetail }) {
  return (
    <article
      className="bg-white rounded-2xl border border-stone-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 overflow-hidden animate-stagger-in"
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <div className="relative">
        <img src={meal.photo_base64} alt={meal.titre} className="w-full h-40 object-cover" />
        <span className="absolute top-2 right-2 text-[11px] font-bold text-olive-700 bg-white/90 px-2 py-0.5 rounded-full shadow-sm">
          {meal.quantite_dispo} portion{meal.quantite_dispo > 1 ? 's' : ''} restante
          {meal.quantite_dispo > 1 ? 's' : ''}
        </span>
      </div>
      <div className="p-3.5">
        <div className="flex items-center gap-2 text-xs text-stone-500 mb-1">
          <span className="font-bold text-olive-700">Un voisin du quartier</span>
          <span>·</span>
          <span>{meal.zone}</span>
        </div>
        <h2 className="font-bold text-stone-900 leading-snug">{meal.titre}</h2>
        <p className="text-sm text-stone-500 mt-1 line-clamp-2">{meal.description}</p>

        <div className="flex justify-end mt-3">
          <button
            onClick={onOpenDetail}
            className="text-sm font-bold px-4 py-2 rounded-full bg-olive-700 text-white hover:bg-olive-800 active:scale-95 transition-all duration-150"
          >
            Voir les détails
          </button>
        </div>
      </div>
    </article>
  )
}

function CreateMealModal({ open, onClose, onCreated, userToken }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)
  const { toast } = useUI()

  async function handlePhoto(event) {
    const file = event.target.files[0]
    if (!file) return
    try {
      const photo_base64 = await compressImage(file)
      setForm((f) => ({ ...f, photo_base64 }))
    } catch {
      toast('Impossible de compresser la photo.', 'error')
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    try {
      await createCommunityMeal(
        {
          titre: form.titre,
          quantite_dispo: Number(form.quantite_dispo),
          zone: form.zone,
          adresse_exacte: form.adresse_exacte,
          description: form.description,
          photo_base64: form.photo_base64,
        },
        userToken,
      )
      setForm(EMPTY_FORM)
      onCreated()
    } catch (e) {
      toast(e.detail || 'Impossible de publier ce plat.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose}>
      <ModalHeader title="Partager un repas" onClose={onClose} />
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <label className="block">
          <span className="block text-sm font-bold text-stone-700 mb-1">Titre du plat</span>
          <input
            required
            maxLength={80}
            className="input"
            value={form.titre}
            onChange={(e) => setForm((f) => ({ ...f, titre: e.target.value }))}
          />
        </label>
        <label className="block cursor-pointer">
          <span className="block text-sm font-bold text-stone-700 mb-1">Photo (optionnel)</span>
          <span className="input flex items-center justify-between gap-2 text-sm text-stone-500">
            <span className="truncate">{form.photo_base64 ? 'Photo sélectionnée' : 'Aucune photo choisie'}</span>
            <span className="shrink-0 flex items-center gap-1 font-bold text-orange-500">
              {form.photo_base64 && (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              )}
              Choisir
            </span>
          </span>
          <input type="file" accept="image/*" onChange={handlePhoto} className="sr-only" />
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-sm font-bold text-stone-700 mb-1">Quantité (parts)</span>
            <input
              required
              type="number"
              min="1"
              max="30"
              className="input"
              value={form.quantite_dispo}
              onChange={(e) => setForm((f) => ({ ...f, quantite_dispo: e.target.value }))}
            />
          </label>
          <label className="block">
            <span className="block text-sm font-bold text-stone-700 mb-1">Zone / Quartier</span>
            <input
              required
              maxLength={60}
              className="input"
              placeholder="Visible par tous"
              value={form.zone}
              onChange={(e) => setForm((f) => ({ ...f, zone: e.target.value }))}
            />
          </label>
        </div>
        <label className="block">
          <span className="block text-sm font-bold text-stone-700 mb-1">Adresse exacte de retrait</span>
          <input
            required
            maxLength={200}
            className="input"
            placeholder="Cachée jusqu'à la réservation"
            value={form.adresse_exacte}
            onChange={(e) => setForm((f) => ({ ...f, adresse_exacte: e.target.value }))}
          />
        </label>
        <label className="block">
          <span className="block text-sm font-bold text-stone-700 mb-1">Description</span>
          <textarea
            required
            rows={3}
            maxLength={500}
            className="input"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-stone-900 text-white font-bold py-4 rounded-full hover:bg-stone-800 active:scale-[0.98] transition-all duration-150 disabled:opacity-70"
        >
          {submitting ? 'Publication...' : 'Publier gratuitement'}
        </button>
      </form>
    </Modal>
  )
}

function BowlIcon() {
  return (
    <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h18M4 12a8 8 0 0 0 16 0M9 12V8m6 4V8" />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg className="w-4 h-4 text-orange-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" d="M12 5v14M5 12h14" />
    </svg>
  )
}

function MealCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden animate-pulse">
      <div className="w-full h-40 bg-stone-200" />
      <div className="p-3.5 space-y-2">
        <div className="h-2.5 w-1/3 bg-stone-200 rounded" />
        <div className="h-3.5 w-2/3 bg-stone-200 rounded" />
        <div className="h-2.5 w-full bg-stone-200 rounded" />
        <div className="h-8 w-1/3 bg-stone-100 rounded-full mt-2 ml-auto" />
      </div>
    </div>
  )
}
