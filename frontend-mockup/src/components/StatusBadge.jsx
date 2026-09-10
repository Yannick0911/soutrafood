const STYLES = {
  en_attente: { label: 'À récupérer', className: 'bg-orange-100 text-orange-700' },
  recuperee: { label: 'Récupérée', className: 'bg-olive-100 text-olive-800' },
  non_recuperee: { label: 'Non récupérée', className: 'bg-red-50 text-red-600' },
  annulee: { label: 'Annulée', className: 'bg-stone-200 text-stone-500' },
}

export default function StatusBadge({ statut }) {
  const { label, className } = STYLES[statut] ?? STYLES.en_attente
  return (
    <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${className}`}>
      {label}
    </span>
  )
}
