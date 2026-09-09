// Bloc centré pour un état "0 item" — pas un vide qui ressemble à un bug,
// un message engageant qui invite à revenir plutôt qu'un constat d'absence.
export default function EmptyState({ icon, title, subtitle, action }) {
  return (
    <div className="col-span-full flex flex-col items-center text-center py-14 px-6">
      <div className="w-16 h-16 rounded-full bg-orange-50 text-orange-500 flex items-center justify-center mb-4">
        {icon}
      </div>
      <h2 className="text-lg font-extrabold text-stone-900 mb-1.5">{title}</h2>
      <p className="text-sm text-stone-500 max-w-sm mb-5">{subtitle}</p>
      {action}
    </div>
  )
}
