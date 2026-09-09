import { useState } from 'react'
import { useUI } from '../lib/UIContext'
import { storeLogin } from '../api/auth'

// Même esprit que le hero/AuthScreen (photo + formulaire) à partir de lg,
// pour éviter la carte flottante isolée sur fond vide en desktop.
export default function StoreLoginScreen({ onLogin }) {
  const [submitting, setSubmitting] = useState(false)
  const [telephone, setTelephone] = useState('')
  const [password, setPassword] = useState('')
  const { toast } = useUI()

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    try {
      const data = await storeLogin(telephone, password)
      onLogin(data)
    } catch (e) {
      toast(e.detail || 'Identifiants incorrects.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex-1 flex flex-col lg:flex-row">
      <div className="hidden lg:block lg:w-1/2 relative">
        <img
          src="/mock-photos/1.webp"
          alt="Viennoiseries fraîchement préparées, prêtes à être mises en panier"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-stone-900/90 via-stone-900/30 to-transparent" />
        <div className="relative h-full flex flex-col justify-end p-10">
          <p className="text-white text-2xl font-extrabold leading-snug mb-2">
            Gérez vos invendus,
            <br />
            touchez le quartier.
          </p>
          <p className="text-stone-200 text-sm max-w-sm">
            Publiez vos paniers surprise en quelques minutes et donnez une seconde vie à vos invendus du jour.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-sm bg-white border border-stone-200 rounded-2xl shadow-sm p-8"
        >
          <h2 className="text-2xl font-extrabold tracking-tight text-stone-900 mb-1">Connexion Partenaire</h2>
          <p className="text-stone-500 text-sm mb-6">
            Connectez-vous avec le numéro et le mot de passe de votre compte partenaire.
          </p>

          <label className="block mb-4">
            <span className="block text-sm font-semibold text-stone-700 mb-1">Téléphone du gérant</span>
            <input
              required
              type="tel"
              maxLength={10}
              value={telephone}
              onChange={(e) => setTelephone(e.target.value)}
              className="input"
              placeholder="0708112233"
            />
          </label>
          <label className="block mb-6">
            <span className="block text-sm font-semibold text-stone-700 mb-1">Mot de passe</span>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-stone-900 text-white font-bold py-3 rounded-xl hover:bg-stone-800 active:scale-[0.98] transition-all duration-150 disabled:opacity-60"
          >
            {submitting ? 'Connexion...' : 'Se connecter'}
          </button>
        </form>
      </div>
    </div>
  )
}
