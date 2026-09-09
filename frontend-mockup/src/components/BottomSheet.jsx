import { useEffect, useState } from 'react'

// Feuille qui glisse depuis le bas — pattern mobile natif, utilisée pour le
// détail d'un repas voisin avant réservation (l'adresse exacte y reste
// masquée : elle n'est révélée qu'après confirmation, dans la modale de succès).
export default function BottomSheet({ open, onClose, children }) {
  const [mounted, setMounted] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (open) {
      setMounted(true)
      const raf = requestAnimationFrame(() => setVisible(true))
      return () => cancelAnimationFrame(raf)
    }
    setVisible(false)
    const timer = setTimeout(() => setMounted(false), 200)
    return () => clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!open || !onClose) return
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!mounted) return null

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-stone-900/60 transition-opacity duration-200 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md bg-white rounded-t-[2rem] shadow-2xl max-h-[85vh] overflow-y-auto transition-transform duration-200 ${
          visible ? 'translate-y-0' : 'translate-y-full'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-stone-200 rounded-full mx-auto mt-3" />
        {children}
      </div>
    </div>
  )
}
