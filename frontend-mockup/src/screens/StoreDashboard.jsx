import { useEffect, useState } from 'react'
import { formatFcfa } from '../data/mockData'
import compressImage from '../lib/compressImage'
import { useUI } from '../lib/UIContext'
import Container from '../components/Container'
import { getStoreId, getStoreNom } from '../lib/session'
import { listBoxes, createBox, updateBox, deleteBox } from '../api/boxes'
import { listStores } from '../api/stores'
import { listMyStoreOrders } from '../api/orders'

const EMPTY_FORM = {
  titre: '',
  photo_base64: null,
  prix_original: '',
  prix_reduit: '',
  quantite_dispo: '',
  heure_debut: '',
  heure_fin: '',
}

export default function StoreDashboard({ storeToken, onLogout }) {
  const storeId = getStoreId()
  const storeNom = getStoreNom()
  const [adresse, setAdresse] = useState(null)
  const [boxes, setBoxes] = useState([])
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)
  const { toast, confirm } = useUI()

  function loadBoxes() {
    setLoading(true)
    Promise.all([listBoxes(), listStores(), listMyStoreOrders(storeToken)])
      .then(([boxesData, storesData, ordersData]) => {
        setBoxes(boxesData)
        setAdresse(storesData.find((s) => s.id === storeId)?.adresse ?? null)
        setOrders(ordersData)
        setError(null)
      })
      .catch((e) => setError(e.detail || 'Impossible de charger vos paniers.'))
      .finally(() => setLoading(false))
  }

  useEffect(loadBoxes, [])

  const myBoxes = boxes.filter((box) => box.store_id === storeId)
  const revenuEstime = orders.reduce((sum, order) => {
    const box = myBoxes.find((b) => b.id === order.box_id)
    return sum + (box?.prix_reduit ?? 0)
  }, 0)

  function startEdit(box) {
    const [debut, fin] = box.heure_recuperation.split(' - ')
    setEditingId(box.id)
    setForm({
      titre: box.titre,
      photo_base64: box.photo_base64,
      prix_original: box.prix_original,
      prix_reduit: box.prix_reduit,
      quantite_dispo: box.quantite_dispo,
      heure_debut: debut.replace('h', ':'),
      heure_fin: fin.replace('h', ':'),
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancelEdit() {
    setEditingId(null)
    setForm(EMPTY_FORM)
  }

  async function handlePhoto(event) {
    const file = event.target.files[0]
    if (!file) return
    try {
      const photo_base64 = await compressImage(file)
      setForm((f) => ({ ...f, photo_base64 }))
    } catch {
      toast("Impossible de compresser l'image.", 'error')
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const prixOriginal = Number(form.prix_original)
    const prixReduit = Number(form.prix_reduit)
    const quantite = Number(form.quantite_dispo)

    if (prixReduit >= prixOriginal) {
      toast('Le prix réduit doit être strictement inférieur au prix original.', 'error')
      return
    }
    if (quantite > 200) {
      toast('La quantité disponible ne peut pas dépasser 200.', 'error')
      return
    }
    if (form.heure_fin <= form.heure_debut) {
      toast("L'heure de fin doit être strictement supérieure à l'heure de début.", 'error')
      return
    }

    setSubmitting(true)
    const heure_recuperation = `${form.heure_debut.replace(':', 'h')} - ${form.heure_fin.replace(':', 'h')}`
    const payload = {
      titre: form.titre,
      photo_base64: form.photo_base64,
      prix_original: prixOriginal,
      prix_reduit: prixReduit,
      quantite_dispo: quantite,
      heure_recuperation,
    }

    try {
      if (editingId) {
        await updateBox(editingId, payload, storeToken)
        toast('Panier mis à jour avec succès !')
      } else {
        await createBox(payload, storeToken)
        toast('Panier publié avec succès sur SoutraFood !')
      }
      cancelEdit()
      loadBoxes()
    } catch (e) {
      toast(e.detail || 'Impossible de publier ce panier.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(box) {
    const ok = await confirm('Supprimer le panier', `Supprimer définitivement "${box.titre}" ?`)
    if (!ok) return
    try {
      await deleteBox(box.id, storeToken)
      toast('Le panier a été supprimé.')
      loadBoxes()
    } catch (e) {
      toast(e.detail || 'Impossible de supprimer ce panier.', 'error')
    }
  }

  return (
    <div className="pb-8">
      <header className="bg-stone-900 text-white">
        <Container className="pt-6 pb-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-stone-400">Espace partenaire</p>
            <h1 className="text-xl font-extrabold">{storeNom}</h1>
            {adresse && <p className="text-sm text-stone-400">{adresse}</p>}
          </div>
          <button
            onClick={onLogout}
            className="shrink-0 text-xs font-bold px-3 py-2 border-2 border-stone-700 rounded-full text-stone-300 hover:border-red-500 hover:text-red-400 active:scale-95 transition-all duration-150"
          >
            Déconnexion
          </button>
        </Container>
      </header>

      <Container className="-mt-4 grid grid-cols-3 gap-2">
        <StatCard label="Paniers actifs" value={myBoxes.filter((b) => b.quantite_dispo > 0).length} />
        <StatCard label="Résas du jour" value={orders.length} />
        <StatCard label="Revenu estimé" value={formatFcfa(revenuEstime)} small />
      </Container>

      {error && (
        <Container className="pt-4">
          <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl p-4">{error}</p>
        </Container>
      )}

      <Container className="pt-6">
        <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wide mb-2">
          {editingId ? 'Modifier le panier' : 'Nouveau panier'}
        </h2>
        <form onSubmit={handleSubmit} className="max-w-2xl bg-white border border-stone-200 rounded-2xl shadow-sm p-5 space-y-4">
          <label className="block">
            <span className="block text-sm font-semibold text-stone-700 mb-1.5">Titre du panier</span>
            <input
              required
              maxLength={80}
              className="input"
              placeholder="Ex: Panier surprise - Pâtisseries"
              value={form.titre}
              onChange={(e) => setForm((f) => ({ ...f, titre: e.target.value }))}
            />
          </label>
          <label className="block cursor-pointer">
            <span className="block text-sm font-semibold text-stone-700 mb-1.5">Photo (optionnel)</span>
            <span className="input flex items-center justify-between gap-2 text-sm text-stone-500">
              <span className="truncate">
                {form.photo_base64 ? 'Photo sélectionnée' : 'Aucune photo choisie'}
              </span>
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
              <span className="block text-sm font-semibold text-stone-700 mb-1.5">Prix original (FCFA)</span>
              <input
                required
                type="number"
                min="1"
                max="500000"
                className="input"
                value={form.prix_original}
                onChange={(e) => setForm((f) => ({ ...f, prix_original: e.target.value }))}
              />
            </label>
            <label className="block">
              <span className="block text-sm font-semibold text-stone-700 mb-1.5">Prix réduit (FCFA)</span>
              <input
                required
                type="number"
                min="1"
                max="500000"
                className="input"
                value={form.prix_reduit}
                onChange={(e) => setForm((f) => ({ ...f, prix_reduit: e.target.value }))}
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-sm font-semibold text-stone-700 mb-1.5">Quantité disponible</span>
              <input
                required
                type="number"
                min="1"
                max="200"
                className="input"
                value={form.quantite_dispo}
                onChange={(e) => setForm((f) => ({ ...f, quantite_dispo: e.target.value }))}
              />
            </label>
            <label className="block">
              <span className="block text-sm font-semibold text-stone-700 mb-1.5">Heure de retrait</span>
              <div className="flex items-center gap-2">
                <input
                  required
                  type="time"
                  className="input"
                  value={form.heure_debut}
                  onChange={(e) => setForm((f) => ({ ...f, heure_debut: e.target.value }))}
                />
                <span className="text-stone-400 font-bold">à</span>
                <input
                  required
                  type="time"
                  className="input"
                  value={form.heure_fin}
                  onChange={(e) => setForm((f) => ({ ...f, heure_fin: e.target.value }))}
                />
              </div>
            </label>
          </div>
          <div className="flex gap-3 pt-2">
            {editingId && (
              <button
                type="button"
                onClick={cancelEdit}
                className="w-1/3 bg-stone-100 text-stone-700 font-bold py-3.5 rounded-xl hover:bg-stone-200 active:scale-[0.98] transition-all duration-150"
              >
                Annuler
              </button>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 bg-stone-900 text-white font-bold py-3.5 rounded-xl hover:bg-stone-800 active:scale-[0.98] transition-all duration-150 disabled:opacity-70"
            >
              {submitting ? 'Publication...' : editingId ? 'Mettre à jour le panier' : 'Publier le panier'}
            </button>
          </div>
        </form>
      </Container>

      <Container className="pt-6">
        <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wide mb-2">Mes paniers</h2>
        {loading ? (
          <p className="text-sm text-stone-500">Chargement...</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {myBoxes.map((box, i) => (
              <BoxRow key={box.id} box={box} index={i} onEdit={() => startEdit(box)} onDelete={() => handleDelete(box)} />
            ))}
          </div>
        )}
      </Container>

      <Container className="pt-6">
        <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wide mb-2">Réservations récentes</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
          {orders.map((order) => (
            <div
              key={order.id}
              className="bg-white rounded-xl border border-stone-200 shadow-sm px-3 py-2.5 flex items-center justify-between"
            >
              <span className="font-mono text-sm font-bold text-stone-900 tracking-widest">
                {order.code_validation}
              </span>
              <span className="text-xs font-bold text-olive-700 bg-olive-100 px-2 py-1 rounded-full">
                {order.statut === 'recuperee' ? 'Récupérée' : 'À récupérer'}
              </span>
            </div>
          ))}
        </div>
      </Container>
    </div>
  )
}

function StatCard({ label, value, small }) {
  return (
    <div className="bg-white rounded-xl border border-stone-200 shadow-sm p-3">
      <p key={value} className={`animate-stat-pop font-extrabold text-stone-900 ${small ? 'text-sm' : 'text-xl'}`}>
        {value}
      </p>
      <p className="text-[11px] text-stone-500 leading-tight mt-0.5">{label}</p>
    </div>
  )
}

function BoxRow({ box, index, onEdit, onDelete }) {
  const soldOut = box.quantite_dispo === 0
  return (
    <article
      className="flex gap-3 bg-white rounded-2xl border border-stone-200 shadow-sm hover:shadow-md transition-all duration-200 p-3 animate-stagger-in"
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <img src={box.photo_base64} alt={box.titre} className="w-16 h-16 rounded-xl object-cover shrink-0" />
      <div className="flex-1 min-w-0">
        <h3 className="font-bold text-stone-900 truncate">{box.titre}</h3>
        <p className="text-xs text-stone-500">{box.heure_recuperation}</p>
        <p className="text-sm font-bold text-orange-500 mt-0.5">{formatFcfa(box.prix_reduit)}</p>
      </div>
      <div className="flex flex-col items-end justify-between shrink-0">
        <span
          className={`text-[11px] font-bold px-2 py-1 rounded-full ${
            soldOut ? 'bg-stone-200 text-stone-500' : 'bg-olive-100 text-olive-800'
          }`}
        >
          {soldOut ? 'Épuisé' : `${box.quantite_dispo} dispo`}
        </span>
        <div className="flex gap-1">
          <button
            onClick={onEdit}
            className="p-1.5 text-stone-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg active:scale-90 transition-all duration-150"
            title="Modifier"
            aria-label="Modifier ce panier"
          >
            <EditIcon />
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 text-stone-400 hover:text-red-500 hover:bg-red-50 rounded-lg active:scale-90 transition-all duration-150"
            title="Supprimer"
            aria-label="Supprimer ce panier"
          >
            <TrashIcon />
          </button>
        </div>
      </div>
    </article>
  )
}

function EditIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
      />
    </svg>
  )
}
