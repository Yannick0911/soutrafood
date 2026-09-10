import { QRCodeSVG } from 'qrcode.react'
import Modal from './Modal'

// Écran de confirmation après réservation — commun au panier (instructions
// numérotées) et au repas voisin (adresse + téléphone révélés seulement ici,
// jamais avant). Le QR code est généré localement (qrcode.react), sans
// dépendre d'un service tiers à chaque affichage.
export default function ReservationSuccessModal({ open, title, subtitle, code, steps, details, onClose }) {
  return (
    <Modal open={open} onClose={onClose}>
      <div className="text-center">
        <div className="p-6 pb-2">
          <div className="w-16 h-16 bg-olive-100 text-olive-700 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-black text-stone-900 mb-2">{title}</h2>
          <p className="text-stone-500 font-medium text-sm mb-6">{subtitle}</p>

          <div className="bg-stone-50 border border-stone-100 rounded-2xl p-4 mb-4">
            <QRCodeSVG value={`soutrafood:${code}`} size={120} className="mx-auto mb-2" />
            <p className="text-xs text-stone-500 font-bold uppercase tracking-wider mb-1">Code de retrait</p>
            <p className="text-4xl font-black text-orange-500 tracking-widest">{code}</p>
          </div>

          {steps && (
            <div className="text-left text-sm text-stone-600 font-medium space-y-3 mb-4 bg-orange-50/60 p-4 rounded-xl">
              {steps.map((step, i) => (
                <p key={i} className="flex items-start gap-2">
                  <span className="font-bold text-orange-500 mt-0.5">{i + 1}.</span>
                  {step}
                </p>
              ))}
            </div>
          )}

          {details && (
            <div className="space-y-2 mb-4">
              {details.map(({ label, value }) => (
                <div key={label} className="bg-white p-3 rounded-xl border border-stone-200 text-left">
                  <p className="text-xs font-bold text-stone-500 uppercase">{label}</p>
                  <p className="text-sm font-bold text-stone-800">{value}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bouton collé en bas de la zone défilable (sticky, pas dans le flux
            normal) : sur un viewport court, le contenu ci-dessus peut dépasser
            max-h-[90vh] du Modal — sans ça, "Retour" finit hors-écran sous la
            zone visible, sans indice de défilement (bug reproduit et confirmé
            sur un viewport 375x667). */}
        <div className="sticky bottom-0 bg-white p-6 pt-4 border-t border-stone-100">
          <button
            onClick={onClose}
            className="w-full bg-stone-900 text-white font-bold py-4 rounded-full shadow-lg hover:bg-stone-800 active:scale-[0.98] transition-all duration-150"
          >
            Retour
          </button>
        </div>
      </div>
    </Modal>
  )
}
