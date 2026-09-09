import { useState } from 'react'
import Container from './Container'
import LegalModal from './LegalModal'
import { mentionsLegales, cgu, politiqueConfidentialite } from '../data/legalContent'

// Pied de page léger, présent sur tous les écrans (pas seulement l'invité) —
// ancre la page en bas via mt-auto plutôt que de laisser un vide gris
// indéfini sur les pages courtes (profil, dashboard). Registre "Operate" :
// utilitaire et discret, pas un pavé marketing.
export default function Footer({ extraBottomPadding = false }) {
  const [openDoc, setOpenDoc] = useState(null)

  return (
    <footer className={`mt-auto border-t border-stone-200 bg-white ${extraBottomPadding ? 'pb-20' : ''}`}>
      <Container className="py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-stone-400">
          <span className="font-extrabold text-orange-500">SoutraFood.</span>
          <span className="font-bold px-1.5 py-0.5 bg-orange-100 text-orange-600 rounded-full text-[11px] tracking-wide">
            BETA
          </span>
          <span>&copy; 2026 SoutraFood CI</span>
        </div>
        <div className="flex items-center gap-4 font-semibold text-stone-500">
          <a href="#" className="hover:text-orange-500 transition-colors">
            Notre mission
          </a>
          <a href="#" className="hover:text-orange-500 transition-colors">
            Devenir partenaire
          </a>
          <button onClick={() => setOpenDoc(cgu)} className="hover:text-orange-500 transition-colors">
            CGU
          </button>
          <button onClick={() => setOpenDoc(politiqueConfidentialite)} className="hover:text-orange-500 transition-colors">
            Confidentialité
          </button>
          <button onClick={() => setOpenDoc(mentionsLegales)} className="hover:text-orange-500 transition-colors">
            Mentions légales
          </button>
        </div>
      </Container>

      <LegalModal open={!!openDoc} onClose={() => setOpenDoc(null)} document={openDoc} />
    </footer>
  )
}
