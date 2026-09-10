import { useEffect, useState } from 'react'
import { formatFcfa } from '../data/mockData'
import { listBoxes, reserveBox } from '../api/boxes'
import { listStores } from '../api/stores'
import { listMyOrders } from '../api/orders'
import { pendingPickups } from '../lib/pendingPickups'
import { useUI } from '../lib/UIContext'
import PaymentModal from '../components/PaymentModal'
import ReservationSuccessModal from '../components/ReservationSuccessModal'
import Container from '../components/Container'
import EmptyState from '../components/EmptyState'
import GhostCard from '../components/GhostCard'

function greeting() {
  return new Date().getHours() < 18 ? 'Bonjour' : 'Bonsoir'
}

export default function HomeScreen({ userToken, displayName }) {
  const [boxes, setBoxes] = useState([])
  const [stores, setStores] = useState([])
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [payingBox, setPayingBox] = useState(null)
  const [successCode, setSuccessCode] = useState(null)
  const [viewingOrder, setViewingOrder] = useState(null)
  const { toast } = useUI()

  function loadBoxes() {
    setLoading(true)
    Promise.all([listBoxes(), listStores(), listMyOrders(userToken)])
      .then(([boxesData, storesData, ordersData]) => {
        setBoxes(boxesData)
        setStores(storesData)
        setOrders(ordersData)
        setError(null)
      })
      .catch((e) => setError(e.detail || 'Impossible de charger les paniers.'))
      .finally(() => setLoading(false))
  }

  useEffect(loadBoxes, [])

  const pending = pendingPickups(orders)
  const pendingBox = pending[0] && boxes.find((b) => b.id === pending[0].box_id)

  function getStoreById(storeId) {
    return stores.find((store) => store.id === storeId)
  }

  async function confirmReservation() {
    try {
      const order = await reserveBox(payingBox.id, userToken)
      setPayingBox(null)
      setSuccessCode(order.code_validation)
      loadBoxes()
    } catch (e) {
      setPayingBox(null)
      toast(e.detail || 'Impossible de réserver ce panier.', 'error')
    }
  }

  return (
    <div className="pb-8">
      <header className="bg-white border-b border-stone-200">
        <Container className="pt-6 pb-4">
          <p className="text-sm text-stone-500">
            {greeting()} {displayName.split(' ')[0]}
          </p>
          <h1 className="text-xl font-extrabold text-stone-900 tracking-tight">
            Les paniers près de chez toi
          </h1>
        </Container>
      </header>

      {error && (
        <Container className="pt-4">
          <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl p-4">{error}</p>
        </Container>
      )}

      {pending.length > 0 && (
        <Container className="pt-4">
          <button
            onClick={() => setViewingOrder(pending[0])}
            className="w-full flex items-center justify-between gap-2 bg-orange-500 text-white font-bold text-sm py-3 px-4 rounded-2xl shadow-sm hover:bg-orange-600 active:scale-[0.99] transition-all duration-150"
          >
            <span>
              {pending.length} retrait{pending.length > 1 ? 's' : ''} en attente — voir le code
            </span>
            <ChevronIcon />
          </button>
        </Container>
      )}

      <Container className="pt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => <BoxCardSkeleton key={i} />)
        ) : boxes.length === 0 ? (
          <EmptyState
            icon={<BagIcon />}
            title="Pas encore de paniers par ici"
            subtitle="De nouveaux commerçants rejoignent SoutraFood chaque semaine. Reviens bientôt, ou partage l'appli à ton boulanger préféré !"
          />
        ) : (
          <>
            {boxes.map((box, i) => (
              <BoxCard
                key={box.id}
                box={box}
                store={getStoreById(box.store_id)}
                index={i}
                onReserve={() => setPayingBox(box)}
              />
            ))}
            {boxes.length <= 3 && <GhostCard message="D'autres commerçants publient chaque jour, reviens voir." />}
          </>
        )}
      </Container>

      <PaymentModal
        open={!!payingBox}
        amount={payingBox?.prix_reduit ?? 0}
        onClose={() => setPayingBox(null)}
        onConfirm={confirmReservation}
      />

      <ReservationSuccessModal
        open={!!successCode}
        title="Commande validée !"
        subtitle="Félicitations pour votre action anti-gaspi."
        code={successCode}
        steps={[
          "Rendez-vous au magasin avant l'heure de fermeture.",
          'Présentez ce code QR ou le code secret au gérant.',
          'Régalez-vous et merci pour la planète !',
        ]}
        onClose={() => setSuccessCode(null)}
      />

      <ReservationSuccessModal
        open={!!viewingOrder}
        title="Code de retrait"
        subtitle={pendingBox ? pendingBox.titre : ''}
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

function BoxCard({ box, store, index, onReserve }) {
  const soldOut = box.quantite_dispo === 0
  const economie = Math.round((1 - box.prix_reduit / box.prix_original) * 100)

  return (
    <article
      className="bg-white rounded-2xl border border-stone-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 overflow-hidden animate-stagger-in"
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <div className="relative">
        <img
          src={box.photo_base64}
          alt={box.titre}
          className={`w-full h-40 object-cover ${soldOut ? 'grayscale opacity-60' : ''}`}
        />
        <span
          className={`absolute top-2 right-2 text-[11px] font-bold px-2 py-0.5 rounded-full shadow-sm ${
            soldOut ? 'text-stone-600 bg-white/90' : 'text-olive-700 bg-white/90'
          }`}
        >
          {soldOut ? 'Épuisé' : `-${economie}%`}
        </span>
      </div>
      <div className="p-3">
        <p className="text-xs text-stone-500 truncate">{store?.nom}</p>
        <h2 className="font-bold text-stone-900 leading-snug truncate">{box.titre}</h2>
        <p className="text-xs text-stone-500 mt-0.5">Récupération {box.heure_recuperation}</p>

        <div className="flex items-baseline gap-2 mt-2">
          <span className="font-extrabold text-orange-500">{formatFcfa(box.prix_reduit)}</span>
          <span className="text-xs text-stone-400 line-through">{formatFcfa(box.prix_original)}</span>
        </div>

        <button
          disabled={soldOut}
          onClick={onReserve}
          className="mt-2 w-full text-sm font-bold py-2 rounded-full transition-all duration-150 active:scale-[0.97] bg-stone-900 text-white hover:bg-stone-800 disabled:bg-stone-200 disabled:text-stone-400 disabled:active:scale-100"
        >
          {soldOut ? 'Épuisé' : `Réserver · ${box.quantite_dispo} restant${box.quantite_dispo > 1 ? 's' : ''}`}
        </button>
      </div>
    </article>
  )
}

function ChevronIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
      <path strokeLinecap="round" strokeLinejoin="round" d="m9 6 6 6-6 6" />
    </svg>
  )
}

function BagIcon() {
  return (
    <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 7V5a3 3 0 0 1 6 0v2m-9 0h12l1 13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2l1-13Z"
      />
    </svg>
  )
}

function BoxCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden animate-pulse">
      <div className="w-full h-40 bg-stone-200" />
      <div className="p-3 space-y-2">
        <div className="h-2.5 w-1/3 bg-stone-200 rounded" />
        <div className="h-3.5 w-2/3 bg-stone-200 rounded" />
        <div className="h-2.5 w-1/2 bg-stone-200 rounded" />
        <div className="h-8 w-full bg-stone-100 rounded-full mt-2" />
      </div>
    </div>
  )
}
