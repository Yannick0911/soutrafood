import { useState } from 'react'
import Modal, { ModalHeader } from '../components/Modal'
import Container from '../components/Container'
import { useUI } from '../lib/UIContext'
import { login, registerUser } from '../api/auth'

// Écran visiteur non connecté : couche marketing minimale (accroche + liens)
// puis le formulaire d'inscription/connexion. Une fois connecté, on ne
// repasse plus par cet écran — direction accès direct aux écrans applicatifs.
export default function AuthScreen({ onAuthenticated }) {
  const [isLoginMode, setIsLoginMode] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [nom, setNom] = useState('')
  const [telephone, setTelephone] = useState('')
  const [password, setPassword] = useState('')
  const [missionOpen, setMissionOpen] = useState(false)
  const [partnerOpen, setPartnerOpen] = useState(false)
  const { toast } = useUI()

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    try {
      if (isLoginMode) {
        const data = await login(telephone, password)
        toast('Connexion réussie !')
        onAuthenticated(data)
      } else {
        await registerUser(nom, telephone, password)
        try {
          const data = await login(telephone, password)
          toast('Inscription réussie ! Bienvenue sur SoutraFood.')
          onAuthenticated(data)
        } catch {
          toast('Compte créé ! La connexion automatique a échoué, connectez-vous manuellement.', 'error')
          setIsLoginMode(true)
        }
      }
    } catch (e) {
      toast(e.detail || 'Une erreur est survenue.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      {/* Le logo est posé sur le hero, pas dans un bandeau séparé au-dessus :
          nav et image forment un seul bloc composé, pas deux blocs juxtaposés. */}
      <section className="relative overflow-hidden min-h-[560px] md:min-h-[640px] flex flex-col">
        <img
          src="/mock-photos/4.webp"
          alt="Croissants et pains au chocolat fraîchement sortis du four"
          className="absolute inset-0 w-full h-full object-cover"
        />
        {/* Dégradé asymétrique gauche->droite : garantit la lisibilité du texte
            indépendamment de la photo, tout en laissant l'image respirer à droite. */}
        <div className="absolute inset-0 bg-gradient-to-r from-stone-900/95 via-stone-900/70 to-stone-900/10" />
        {/* Renfort du bas sur mobile, où le texte se retrouve empilé sur toute la largeur. */}
        <div className="absolute inset-0 bg-gradient-to-t from-stone-900/60 via-transparent to-transparent md:hidden" />

        <Container className="relative pt-5 flex items-center gap-2">
          <h1 className="text-xl font-extrabold tracking-tight text-white">SoutraFood.</h1>
          <span className="text-[11px] font-bold px-2 py-0.5 bg-orange-500 text-white rounded-full">BETA</span>
        </Container>

        <Container className="relative flex-1 flex items-center py-10">
          <div className="max-w-xl">
            <h2 className="text-4xl md:text-6xl font-extrabold text-white leading-[1.05] tracking-tight mb-5">
              Mangez bien.
              <br />
              Dépensez moins.
              <br />
              <span className="text-orange-400">Sauvez la planète.</span>
            </h2>
            <p className="text-stone-200 text-base md:text-lg max-w-md mb-8">
              Rejoignez le mouvement anti-gaspillage à Abidjan : des repas frais à prix réduit, ou partagés
              gratuitement entre voisins.
            </p>
            <a
              href="#auth-form"
              className="inline-block bg-orange-500 text-white font-bold px-7 py-3.5 rounded-full shadow-lg shadow-orange-900/30 hover:bg-orange-600 active:scale-95 transition-all duration-150"
            >
              Créer mon compte
            </a>
          </div>
        </Container>
      </section>

      {/* Même esprit que le hero (contenu visuel d'un côté, formulaire de
          l'autre) à partir de lg — évite la carte flottante isolée sur fond
          vide qui se produisait à largeur desktop. En dessous de lg, colonne
          unique inchangée (mobile-first). */}
      <main id="auth-form" className="py-10 lg:py-16 scroll-mt-6">
        <Container>
          <div className="max-w-sm mx-auto lg:max-w-none lg:mx-0 lg:grid lg:grid-cols-2 lg:gap-12 lg:items-stretch">
            <div className="flex flex-col">
              <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-6 lg:p-8">
                <h3 className="text-lg font-extrabold text-stone-900 mb-1">
                  {isLoginMode ? 'Bon retour !' : 'Rejoindre SoutraFood'}
                </h3>
                <p className="text-sm text-stone-500 mb-5">
                  {isLoginMode
                    ? 'Connectez-vous pour retrouver vos réservations.'
                    : 'Créez votre compte pour réserver des paniers et lutter contre le gaspillage.'}
                </p>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {!isLoginMode && (
                    <Field label="Nom complet">
                      <input
                        required
                        maxLength={80}
                        value={nom}
                        onChange={(e) => setNom(e.target.value)}
                        className="input"
                        placeholder="Ex: Awa Koffi"
                      />
                    </Field>
                  )}
                  <Field label="Téléphone">
                    <input
                      required
                      type="tel"
                      maxLength={10}
                      pattern={isLoginMode ? undefined : '0[0-9]{9}'}
                      title={isLoginMode ? undefined : 'Numéro à 10 chiffres commençant par 0'}
                      value={telephone}
                      onChange={(e) => setTelephone(e.target.value)}
                      className="input"
                      placeholder="07 01 02 03 04"
                    />
                  </Field>
                  <Field label="Mot de passe">
                    <input
                      required
                      type="password"
                      minLength={isLoginMode ? undefined : 6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="input"
                    />
                  </Field>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-orange-500 text-white font-bold py-3.5 rounded-full shadow-md shadow-orange-500/25 hover:bg-orange-600 active:scale-[0.98] transition-all duration-150 disabled:opacity-60"
                  >
                    {submitting ? 'Un instant...' : isLoginMode ? 'Se connecter' : 'Créer mon compte'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsLoginMode((v) => !v)}
                    className="w-full text-center text-sm text-stone-500 hover:text-orange-500 font-medium transition-colors"
                  >
                    {isLoginMode ? "Pas encore de compte ? S'inscrire" : 'Déjà un compte ? Se connecter'}
                  </button>
                </form>
              </div>

              <div className="flex justify-center gap-6 mt-6 text-sm font-bold text-stone-500">
                <button onClick={() => setPartnerOpen(true)} className="hover:text-orange-500 transition-colors">
                  Devenir partenaire
                </button>
                <button onClick={() => setMissionOpen(true)} className="hover:text-orange-500 transition-colors">
                  Qui sommes-nous ?
                </button>
              </div>
            </div>

            <div className="hidden lg:block relative rounded-2xl overflow-hidden min-h-[420px]">
              <img
                src="/mock-photos/2.webp"
                alt="Croissants et pains au chocolat garnis, présentés sur un plateau"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-stone-900/85 via-stone-900/15 to-transparent" />
              <div className="relative h-full flex flex-col justify-end p-8">
                <p className="text-white text-2xl font-extrabold leading-snug mb-2">
                  Chaque panier sauvé compte.
                </p>
                <p className="text-stone-200 text-sm max-w-sm">
                  SoutraFood connecte les commerçants qui ont des invendus avec les habitants du quartier — et
                  permet aux voisins de partager gratuitement leurs propres repas en trop.
                </p>
              </div>
            </div>
          </div>
        </Container>
      </main>

      <Modal open={missionOpen} onClose={() => setMissionOpen(false)}>
        <ModalHeader title="Notre mission" onClose={() => setMissionOpen(false)} />
        <div className="p-6 text-sm text-stone-600 leading-relaxed space-y-3">
          <p>
            Chaque jour à Abidjan, d'excellents repas finissent à la poubelle alors que beaucoup cherchent à se
            nourrir à petit prix.
          </p>
          <p>
            SoutraFood connecte les commerçants qui ont des invendus avec les habitants du quartier — et permet
            aussi aux voisins de partager gratuitement leurs propres repas en trop.
          </p>
        </div>
      </Modal>

      <Modal open={partnerOpen} onClose={() => setPartnerOpen(false)}>
        <ModalHeader title="Devenir partenaire" onClose={() => setPartnerOpen(false)} />
        <form
          className="p-6 space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            setPartnerOpen(false)
            toast('Merci ! Votre demande a été reçue, notre équipe vous recontactera.')
          }}
        >
          <Field label="Nom de votre commerce">
            <input required maxLength={80} className="input" placeholder="Ex: Boulangerie Le Bon Pain" />
          </Field>
          <Field label="Téléphone">
            <input required type="tel" maxLength={10} pattern="0[0-9]{9}" title="Numéro à 10 chiffres commençant par 0" className="input" />
          </Field>
          <Field label="Quartier">
            <input required maxLength={60} className="input" placeholder="Ex: Cocody, Marcory..." />
          </Field>
          <button
            type="submit"
            className="w-full bg-stone-900 text-white font-bold py-3.5 rounded-full hover:bg-stone-800 active:scale-[0.98] transition-all duration-150"
          >
            Envoyer ma candidature
          </button>
        </form>
      </Modal>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-sm font-bold text-stone-700 mb-1.5">{label}</span>
      {children}
    </label>
  )
}
