import { useEffect, useState } from 'react'
import { formatFcfa } from '../data/mockData'
import StatusBadge from '../components/StatusBadge'
import Container from '../components/Container'
import ReservationSuccessModal from '../components/ReservationSuccessModal'
import { useUI } from '../lib/UIContext'
import { getMe } from '../api/users'
import { listMyOrders, rateOrder } from '../api/orders'
import { listBoxes } from '../api/boxes'
import { listCommunityMeals, deleteCommunityMeal, listReceivedCommunityOrders, setCommunityOrderStatut } from '../api/communityMeals'

export default function ProfileScreen({ userToken, onLogout }) {
  const { confirm, toast } = useUI()
  const [me, setMe] = useState(null)
  const [orders, setOrders] = useState([])
  const [boxes, setBoxes] = useState([])
  const [myMeals, setMyMeals] = useState([])
  const [receivedOrders, setReceivedOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [viewingOrder, setViewingOrder] = useState(null)

  function loadProfile() {
    setLoading(true)
    Promise.all([
      getMe(userToken),
      listMyOrders(userToken),
      listBoxes(),
      listCommunityMeals(),
      listReceivedCommunityOrders(userToken),
    ])
      .then(([meData, ordersData, boxesData, mealsData, receivedData]) => {
        setMe(meData)
        setOrders(ordersData)
        setBoxes(boxesData)
        setMyMeals(mealsData.filter((m) => m.user_id === meData.id))
        setReceivedOrders(receivedData)
        setError(null)
      })
      .catch((e) => setError(e.detail || 'Impossible de charger votre profil.'))
      .finally(() => setLoading(false))
  }

  useEffect(loadProfile, [userToken])

  function getBox(boxId) {
    return boxes.find((b) => b.id === boxId)
  }

  const totalEconomies = orders.reduce((sum, order) => {
    const box = getBox(order.box_id)
    return sum + (box ? box.prix_original - box.prix_reduit : 0)
  }, 0)

  async function rate(orderId, note) {
    try {
      const updated = await rateOrder(orderId, note, userToken)
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)))
      toast('Note enregistrée, merci !')
    } catch (e) {
      toast(e.detail || 'Impossible d\'enregistrer la note.', 'error')
    }
  }

  async function markReceivedOrder(order, statut) {
    try {
      const updated = await setCommunityOrderStatut(order.id, statut, userToken)
      setReceivedOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)))
      toast(statut === 'recuperee' ? 'Marqué comme récupéré.' : 'Marqué comme non récupéré.')
    } catch (e) {
      toast(e.detail || 'Impossible de mettre à jour cette réservation.', 'error')
    }
  }

  async function deleteMeal(meal) {
    const ok = await confirm('Supprimer l\'annonce', `Voulez-vous vraiment supprimer "${meal.titre}" ?`)
    if (!ok) return
    try {
      await deleteCommunityMeal(meal.id, userToken)
      setMyMeals((prev) => prev.filter((m) => m.id !== meal.id))
      toast('Votre don a été supprimé.')
    } catch (e) {
      toast(e.detail || 'Impossible de supprimer cette annonce.', 'error')
    }
  }

  async function handleLogout() {
    const ok = await confirm('Déconnexion', 'Voulez-vous vraiment vous déconnecter ?')
    if (ok) onLogout()
  }

  if (loading) {
    return (
      <div className="pb-8">
        <Container className="pt-8">
          <p className="text-sm text-stone-500">Chargement de votre profil...</p>
        </Container>
      </div>
    )
  }

  if (error || !me) {
    return (
      <div className="pb-8">
        <Container className="pt-8">
          <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl p-4">
            {error || 'Profil indisponible.'}
          </p>
        </Container>
      </div>
    )
  }

  return (
    <div className="pb-8">
      <header className="bg-stone-900 text-white">
        <Container className="pt-6 pb-5 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-orange-500 flex items-center justify-center font-extrabold text-lg shrink-0">
              {me.nom_complet.charAt(0)}
            </div>
            <div>
              <h1 className="font-bold">{me.nom_complet}</h1>
              <p className="text-sm text-stone-400">{me.telephone}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="shrink-0 text-xs font-bold px-3 py-2 border-2 border-stone-700 rounded-full text-stone-300 hover:border-red-500 hover:text-red-400 active:scale-95 transition-all duration-150"
          >
            Déconnexion
          </button>
        </Container>
      </header>

      <Container className="pt-4">
        <div className="max-w-sm grid grid-cols-2 gap-3">
          <StatCard label="Argent économisé" value={formatFcfa(totalEconomies)} tone="orange" />
          <StatCard label="Repas sauvés" value={orders.length} tone="olive" />
        </div>
      </Container>

      <Container className="pt-6">
        <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wide mb-2">
          Mes commandes
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {orders.map((order, i) => (
            <OrderCard
              key={order.id}
              order={order}
              box={getBox(order.box_id)}
              index={i}
              onRate={rate}
              onView={() => setViewingOrder(order)}
            />
          ))}
        </div>
      </Container>

      <Container className="pt-6">
        <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wide mb-2">Mes dons en cours</h2>
        {myMeals.length === 0 ? (
          <p className="text-sm text-stone-500 bg-white border border-stone-200 rounded-xl p-4">
            Vous n'avez aucun don en cours.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {myMeals.map((meal, i) => (
              <article
                key={meal.id}
                className="flex items-center justify-between gap-3 bg-white border border-stone-200 rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 p-4 animate-stagger-in"
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <div className="min-w-0">
                  <h3 className="font-bold text-stone-900 truncate">{meal.titre}</h3>
                  <p className="text-sm text-stone-500">Zone : {meal.zone}</p>
                  <span className="inline-block mt-1 text-xs font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-md">
                    {meal.quantite_dispo} part{meal.quantite_dispo > 1 ? 's' : ''} dispo
                  </span>
                </div>
                <button
                  onClick={() => deleteMeal(meal)}
                  className="shrink-0 p-2.5 bg-red-50 text-red-500 rounded-xl hover:bg-red-500 hover:text-white active:scale-95 transition-all duration-150"
                  title="Supprimer l'annonce"
                >
                  <TrashIcon />
                </button>
              </article>
            ))}
          </div>
        )}
      </Container>

      <Container className="pt-6">
        <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wide mb-2">Réservations reçues</h2>
        {receivedOrders.length === 0 ? (
          <p className="text-sm text-stone-500 bg-white border border-stone-200 rounded-xl p-4">
            Aucune réservation reçue sur vos dons pour l'instant.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {receivedOrders.map((order, i) => (
              <article
                key={order.id}
                className="bg-white border border-stone-200 rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 p-4 animate-stagger-in"
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-bold text-stone-900 truncate">{order.meal_titre}</h3>
                    <p className="text-sm text-stone-500 truncate">Réservé par {order.reservataire_nom}</p>
                  </div>
                  <StatusBadge statut={order.statut} />
                </div>
                {order.statut === 'en_attente' && (
                  <div className="flex gap-2 mt-3 pt-3 border-t border-stone-100">
                    <button
                      onClick={() => markReceivedOrder(order, 'recuperee')}
                      className="flex-1 flex items-center justify-center gap-1.5 text-sm font-bold py-2 rounded-full bg-olive-50 text-olive-800 hover:bg-olive-100 active:scale-95 transition-all duration-150"
                    >
                      <CheckIcon /> Récupéré
                    </button>
                    <button
                      onClick={() => markReceivedOrder(order, 'non_recuperee')}
                      className="flex-1 flex items-center justify-center gap-1.5 text-sm font-bold py-2 rounded-full bg-red-50 text-red-600 hover:bg-red-100 active:scale-95 transition-all duration-150"
                    >
                      <XIcon /> Non récupéré
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </Container>

      <ReservationSuccessModal
        open={!!viewingOrder}
        title="Code de retrait"
        subtitle={getBox(viewingOrder?.box_id)?.titre ?? ''}
        code={viewingOrder?.code_validation}
        steps={[
          "Rendez-vous au magasin avant l'heure de fermeture.",
          'Présentez ce code QR ou le code secret au gérant.',
          'Régalez-vous et merci pour la planète !',
        ]}
        onClose={() => setViewingOrder(null)}
      />
    </div>
  )
}

function StatCard({ label, value, tone }) {
  const tones = {
    orange: 'bg-orange-50 border-orange-100 text-orange-600',
    olive: 'bg-olive-50 border-olive-100 text-olive-700',
  }
  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${tones[tone]}`}>
      <p key={value} className="animate-stat-pop text-xl font-black">
        {value}
      </p>
      <p className="text-xs font-bold opacity-80 mt-0.5">{label}</p>
    </div>
  )
}

function OrderCard({ order, box, index, onRate, onView }) {
  if (!box) return null

  const clickable = order.statut === 'en_attente'

  return (
    <article
      onClick={clickable ? onView : undefined}
      className={`bg-white rounded-2xl border border-stone-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 p-3 animate-stagger-in ${clickable ? 'cursor-pointer' : ''}`}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs text-stone-500">{formatFcfa(box.prix_reduit)}</p>
          <h3 className="font-bold text-stone-900 leading-snug">{box.titre}</h3>
        </div>
        <StatusBadge statut={order.statut} />
      </div>

      <div className="flex items-center justify-between mt-3 pt-3 border-t border-stone-100">
        <div>
          <p className="text-[11px] text-stone-400">Code de retrait</p>
          <p className="font-mono font-bold text-stone-900 tracking-widest">{order.code_validation}</p>
        </div>
        <div onClick={(e) => e.stopPropagation()}>
          <StarRating note={order.note} onRate={(note) => onRate(order.id, note)} />
        </div>
      </div>
    </article>
  )
}

function StarRating({ note, onRate }) {
  if (note != null) {
    return (
      <div className="flex items-center gap-1 text-orange-500 font-bold text-sm">
        <StarIcon filled /> {note}/5
      </div>
    )
  }

  return (
    <div className="flex items-center -mr-3.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          onClick={() => onRate(n)}
          className="p-3.5 text-stone-300 hover:text-orange-400 active:scale-90 transition-all duration-150"
          aria-label={`Noter ${n} étoiles`}
        >
          <StarIcon />
        </button>
      ))}
    </div>
  )
}

function StarIcon({ filled }) {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'currentColor'}>
      <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1L12 2Z" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  )
}

function XIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
      />
    </svg>
  )
}
