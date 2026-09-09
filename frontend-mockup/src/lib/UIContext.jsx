import { createContext, useCallback, useContext, useRef, useState } from 'react'
import Modal from '../components/Modal'

// Remplace les anciennes showSoutraAlert()/showSoutraConfirm() (elles-mêmes
// des remplaçantes maison de alert()/confirm()) par un toast animé + une
// modale de confirmation, partagés via contexte pour être appelables depuis
// n'importe quel écran sans prop-drilling.
const UIContext = createContext(null)

let nextToastId = 1

export function UIProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const [confirmState, setConfirmState] = useState({ title: '', message: '' })
  const [confirmOpen, setConfirmOpen] = useState(false)
  const resolveRef = useRef(null)

  const toast = useCallback((message, variant = 'success') => {
    const id = nextToastId++
    setToasts((prev) => [...prev, { id, message, variant }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3000)
  }, [])

  const confirm = useCallback((title, message) => {
    return new Promise((resolve) => {
      resolveRef.current = resolve
      setConfirmState({ title, message })
      setConfirmOpen(true)
    })
  }, [])

  const answerConfirm = (value) => {
    setConfirmOpen(false)
    resolveRef.current?.(value)
  }

  return (
    <UIContext.Provider value={{ toast, confirm }}>
      {children}
      <ToastStack toasts={toasts} />
      <ConfirmDialog open={confirmOpen} state={confirmState} onAnswer={answerConfirm} />
    </UIContext.Provider>
  )
}

export function useUI() {
  return useContext(UIContext)
}

function ToastStack({ toasts }) {
  return (
    <div className="fixed bottom-20 inset-x-0 z-[70] flex flex-col items-center gap-2 px-4 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto max-w-sm w-full text-sm font-bold text-white px-4 py-3 rounded-xl shadow-lg animate-toast-in ${
            t.variant === 'error' ? 'bg-red-500' : 'bg-stone-900'
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  )
}

function ConfirmDialog({ open, state, onAnswer }) {
  return (
    <Modal open={open} onClose={() => onAnswer(false)} maxWidth="max-w-sm">
      <div className="p-8 text-center">
        <h3 className="text-xl font-extrabold text-stone-900 mb-2">{state.title}</h3>
        <p className="text-stone-500 font-medium text-sm mb-8">{state.message}</p>
        <div className="flex gap-3">
          <button
            onClick={() => onAnswer(false)}
            className="w-1/2 bg-stone-100 text-stone-700 font-bold py-3 rounded-full hover:bg-stone-200 active:scale-95 transition-all duration-150"
          >
            Annuler
          </button>
          <button
            onClick={() => onAnswer(true)}
            className="w-1/2 bg-stone-900 text-white font-bold py-3 rounded-full shadow-lg hover:bg-stone-800 active:scale-95 transition-all duration-150"
          >
            Confirmer
          </button>
        </div>
      </div>
    </Modal>
  )
}
