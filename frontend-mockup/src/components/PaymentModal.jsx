import { useState } from 'react'
import Modal, { ModalHeader } from './Modal'
import { formatFcfa } from '../data/mockData'

// Simulateur Mobile Money — les couleurs Wave/Orange Money sont celles des
// marques réelles, pas de notre palette produit, donc conservées telles quelles.
export default function PaymentModal({ open, amount, onClose, onConfirm }) {
  const [method, setMethod] = useState('wave')
  const [paying, setPaying] = useState(false)

  function handleSubmit(event) {
    event.preventDefault()
    setPaying(true)
    setTimeout(() => {
      setPaying(false)
      onConfirm()
    }, 1800)
  }

  return (
    <Modal open={open} onClose={paying ? undefined : onClose}>
      <ModalHeader title="Paiement sécurisé" onClose={onClose} />
      <div className="p-6">
        <p className="text-stone-500 font-medium mb-5 text-center">
          Montant à régler : <span className="text-2xl font-black text-stone-900 ml-1">{formatFcfa(amount)}</span>
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <MethodOption
              id="wave"
              label="Wave"
              color="#1CCEF4"
              selected={method === 'wave'}
              onSelect={() => setMethod('wave')}
            />
            <MethodOption
              id="orange"
              label="Orange Money"
              color="#F16E00"
              selected={method === 'orange'}
              onSelect={() => setMethod('orange')}
            />
          </div>

          <label className="block">
            <span className="block text-sm font-bold text-stone-700 mb-1.5">Numéro de facturation</span>
            <input
              required
              type="tel"
              maxLength={10}
              pattern="0[0-9]{9}"
              title="Numéro à 10 chiffres commençant par 0"
              placeholder="Ex: 0707070707"
              className="input"
            />
          </label>

          <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 text-sm font-medium text-orange-800">
            Le contenu exact du panier dépend des invendus du jour du commerçant — c'est le principe du panier
            surprise !
          </div>

          <button
            type="submit"
            disabled={paying}
            className="w-full bg-stone-900 text-white font-bold py-4 rounded-full shadow-lg hover:bg-stone-800 active:scale-[0.98] transition-all duration-150 disabled:opacity-70 flex items-center justify-center gap-2"
          >
            {paying && (
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            )}
            {paying ? "Connexion à l'opérateur..." : 'Payer et valider'}
          </button>
        </form>
      </div>
    </Modal>
  )
}

function MethodOption({ label, color, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="rounded-2xl border-2 p-4 text-center transition-all duration-150 shadow-sm"
      style={{
        borderColor: selected ? color : 'var(--color-stone-100)',
        backgroundColor: selected ? `${color}1a` : 'white',
      }}
    >
      <div
        className="w-10 h-10 rounded-full mx-auto mb-2.5 flex items-center justify-center shadow-inner"
        style={{ backgroundColor: color }}
      >
        <span className="text-white font-black text-sm">{label[0]}</span>
      </div>
      <span className="font-bold text-stone-700 text-sm">{label}</span>
    </button>
  )
}
