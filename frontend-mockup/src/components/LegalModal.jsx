import Modal, { ModalHeader } from './Modal'

// Rendu générique des 3 documents légaux factices (src/data/legalContent.js).
// Le bandeau d'avertissement fait partie du rendu, pas juste un commentaire
// dans le code — il doit rester visible tant que ces documents sont des
// brouillons de structure, pas des textes validés juridiquement.
export default function LegalModal({ open, onClose, document }) {
  if (!document) return null

  return (
    <Modal open={open} onClose={onClose} maxWidth="max-w-2xl">
      <ModalHeader title={document.title} onClose={onClose} />
      <div className="p-6 space-y-5">
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm font-semibold text-amber-800">
          Document provisoire, en cours de rédaction : il ne constitue pas un engagement juridique final.
        </div>
        {document.sections.map((section) => (
          <div key={section.heading}>
            <h3 className="text-sm font-extrabold text-stone-900 mb-1">{section.heading}</h3>
            <p className="text-sm text-stone-600 leading-relaxed">{section.body}</p>
          </div>
        ))}
      </div>
    </Modal>
  )
}
