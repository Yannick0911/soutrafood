// Carte "fantôme" en fin de grille quand il y a peu d'items (1-3) — évite
// qu'une rangée s'arrête en plein milieu d'une grille lg:grid-cols-3 en
// laissant un vide qui se lit comme cassé plutôt que comme "encore peu rempli".
// Le fond bg-white/60 est nécessaire : le fond de page (App.jsx) est
// bg-stone-200, la même teinte que la bordure pointillée — sans remplissage
// clair, la bordure se fond dans la page et devient invisible.
export default function GhostCard({ message }) {
  return (
    <div className="animate-stagger-in flex flex-col items-center justify-center text-center bg-white/60 border-2 border-dashed border-stone-300 rounded-2xl p-6 min-h-[140px] text-stone-400">
      <p className="text-sm font-medium">{message}</p>
    </div>
  )
}
