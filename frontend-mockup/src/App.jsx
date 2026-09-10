import { useEffect, useState } from 'react'
import { UIProvider, useUI } from './lib/UIContext'
import { setUnauthorizedHandler } from './lib/api'
import { logout } from './api/auth'
import {
  getUserToken,
  getUserName,
  saveUserSession,
  clearUserSession,
  getStoreToken,
  saveStoreSession,
  clearStoreSession,
} from './lib/session'
import BottomNav from './components/BottomNav'
import Footer from './components/Footer'
import HomeScreen from './screens/HomeScreen'
import ProfileScreen from './screens/ProfileScreen'
import CommunityScreen from './screens/CommunityScreen'
import StoreDashboard from './screens/StoreDashboard'
import StoreLoginScreen from './screens/StoreLoginScreen'
import AuthScreen from './screens/AuthScreen'

export default function App() {
  return (
    <UIProvider>
      <AppShell />
    </UIProvider>
  )
}

function AppShell() {
  const { toast } = useUI()
  const [mode, setMode] = useState('client')
  const [tab, setTab] = useState('home')
  const [userToken, setUserToken] = useState(getUserToken())
  const [storeToken, setStoreToken] = useState(getStoreToken())
  const [displayName, setDisplayName] = useState(getUserName() ?? '')

  const clientLoggedIn = !!userToken
  const storeLoggedIn = !!storeToken
  const hasBottomNav = mode === 'client' && clientLoggedIn

  // Pas de mécanisme de rafraîchissement de token (Phase 2) : tout 401 efface
  // les deux sessions et repasse l'écran concerné en connexion, avec un
  // message explicite — jamais de retry automatique.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearUserSession()
      clearStoreSession()
      setUserToken(null)
      setStoreToken(null)
      toast('Votre session a expiré, merci de vous reconnecter.', 'error')
    })
  }, [toast])

  function handleUserAuthenticated(data) {
    saveUserSession(data)
    setUserToken(data.token)
    setDisplayName(data.nom_complet)
  }

  function handleClientLogout() {
    // Révocation best-effort : la déconnexion locale doit réussir même si
    // le serveur est injoignable, l'utilisateur ne doit jamais rester
    // bloqué "connecté" à l'écran faute de réseau.
    logout(userToken).catch(() => {})
    clearUserSession()
    setUserToken(null)
  }

  function handleStoreAuthenticated(data) {
    saveStoreSession(data)
    setStoreToken(data.token)
  }

  function handleStoreLogout() {
    logout(storeToken).catch(() => {})
    clearStoreSession()
    setStoreToken(null)
  }

  return (
    <>
      <div className="min-h-screen flex flex-col bg-stone-200">
        {/* Barre de démo — ne fait pas partie de l'app réelle, sert uniquement
            à naviguer entre les 4 écrans de la maquette. Pleine largeur comme
            un vrai bandeau, contenu interne (les 2 boutons) centré et capé. */}
        <div className="flex justify-center bg-stone-900 text-[11px] font-bold uppercase tracking-wide">
          <div className="flex w-full max-w-xs">
            <button
              onClick={() => setMode('client')}
              className={`flex-1 py-1.5 transition-all duration-150 active:scale-95 ${mode === 'client' ? 'text-orange-400' : 'text-stone-500'}`}
            >
              Vue client
            </button>
            <button
              onClick={() => setMode('partner')}
              className={`flex-1 py-1.5 transition-all duration-150 active:scale-95 ${mode === 'partner' ? 'text-orange-400' : 'text-stone-500'}`}
            >
              Vue partenaire
            </button>
          </div>
        </div>

        {/* Rendue ici (avant le contenu) car en desktop (md:static) elle
            devient une barre de navigation normale en haut de page ; sur
            mobile (fixed bottom-0) sa position dans le flux n'a pas
            d'incidence, elle reste ancrée en bas d'écran. */}
        {hasBottomNav && <BottomNav active={tab} onChange={setTab} />}

        <div className="flex-1 flex flex-col">
          {mode === 'partner' ? (
            storeLoggedIn ? (
              <div key="store-dashboard" className="animate-fade-in">
                <StoreDashboard storeToken={storeToken} onLogout={handleStoreLogout} />
              </div>
            ) : (
              <div key="store-login" className="animate-fade-in flex-1 flex">
                <StoreLoginScreen onLogin={handleStoreAuthenticated} />
              </div>
            )
          ) : clientLoggedIn ? (
            <div key={tab} className="animate-fade-in">
              {tab === 'home' && <HomeScreen userToken={userToken} displayName={displayName} />}
              {tab === 'community' && <CommunityScreen userToken={userToken} />}
              {tab === 'profile' && <ProfileScreen userToken={userToken} onLogout={handleClientLogout} />}
            </div>
          ) : (
            <div key="auth" className="animate-fade-in">
              <AuthScreen onAuthenticated={handleUserAuthenticated} />
            </div>
          )}
        </div>

        <Footer extraBottomPadding={hasBottomNav} />
      </div>
    </>
  )
}
