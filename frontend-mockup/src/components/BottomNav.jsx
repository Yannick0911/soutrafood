const TABS = [
  { id: 'home', label: 'Paniers', icon: HomeIcon },
  { id: 'community', label: 'Voisins', icon: HeartIcon },
  { id: 'profile', label: 'Profil', icon: UserIcon },
]

// Barre d'onglets mobile (fixe, bas d'écran) ; à partir de md, devient une
// vraie barre de navigation desktop (haut de page, en flux normal, icône +
// libellé côte à côte) au lieu d'étirer le widget mobile sur un viewport haut.
export default function BottomNav({ active, onChange }) {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-50 md:static md:z-auto bg-white border-t md:border-t-0 md:border-b border-stone-200 shadow-[0_-2px_8px_rgba(0,0,0,0.04)] md:shadow-none safe-area-bottom flex justify-center">
      <div className="w-full max-w-md md:max-w-none md:w-auto flex md:gap-1 md:py-2">
        {TABS.map(({ id, label, icon: Icon }) => {
          const isActive = active === id
          return (
            <button
              key={id}
              onClick={() => onChange(id)}
              className={`flex-1 md:flex-none flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 py-2.5 md:py-2 md:px-4 md:rounded-full text-xs md:text-sm font-medium md:font-bold transition-all duration-150 active:scale-90 ${
                isActive ? 'text-orange-500 md:bg-orange-50' : 'text-stone-400 md:hover:bg-stone-100'
              }`}
            >
              <Icon className="w-6 h-6 md:w-5 md:h-5" active={isActive} />
              {label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}

function HomeIcon({ className, active }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5" />
    </svg>
  )
}

function HeartIcon({ className, active }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 20s-7-4.35-9.5-8.5C.8 8.2 2.3 5 5.5 5c1.8 0 3.2 1 4.5 2.5C11.3 6 12.7 5 14.5 5 17.7 5 19.2 8.2 21.5 11.5 19 15.65 12 20 12 20Z" />
    </svg>
  )
}

function UserIcon({ className, active }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8}>
      <circle cx="12" cy="8" r="3.5" />
      <path strokeLinecap="round" d="M4.5 20c1.4-3.4 4.4-5 7.5-5s6.1 1.6 7.5 5" />
    </svg>
  )
}
