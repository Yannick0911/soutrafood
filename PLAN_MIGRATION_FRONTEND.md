# Plan — Migration frontend SoutraFood (Phase 3 : connecter `frontend-mockup/` à l'API réelle)

## Statut d'avancement

**Migration terminée. Points A, B, C et D tous exécutés et vérifiés.**

- **Point A — Infrastructure : TERMINÉ.** `src/lib/api.js` (fetch wrapper, `ApiError`, intercepteur 401) + 4 tests verts. `.env`/`.env.example` (frontend et backend, `CORS_ORIGINS` étendu à `http://localhost:5173`, vérifié par `curl` avec en-tête `Origin`). Vitest configuré (`environment: jsdom`).
- **Point B — Auth : TERMINÉ.** `src/api/auth.js` + `src/lib/session.js` + 6 tests verts. `AuthScreen`/`StoreLoginScreen`/`App.jsx` câblés sur l'API réelle, intercepteur 401 opérationnel (efface les deux sessions, toast explicite, pas de retry automatique).
- **Point C — Reste du réseau mutant : TERMINÉ.** `src/api/boxes.js`, `orders.js`, `communityMeals.js`, `stores.js`, `users.js` + 23 tests verts (10+3+6 pour les 12 flux mutants de la section 4, plus 4 tests de comportement de rendu ajoutés après revue — voir ci-dessous). Les 4 écrans restants câblés (`HomeScreen`, `CommunityScreen`, `ProfileScreen`, `StoreDashboard`), chaque écran fait son propre fetch au montage (plus d'état levé dans `App.jsx`).
  - **Gap trouvé en cours de câblage, non anticipé par le plan** : aucune route backend n'expose les réservations d'un commerce (`GET /orders/` scopé `Store` n'existe pas). Les stats "Résas du jour"/"Revenu estimé" et la section "Réservations récentes" de `StoreDashboard.jsx` ont été retirées plutôt que laissées à afficher des données non branchées. Consigné en dette précise (route proposée : `GET /stores/me/orders/`) dans `ARCHITECTURE_FRONTEND.md` section 6.
  - **Renforcement demandé en revue avant le Point D** : vérification explicite que chaque écran rafraîchit son affichage après une mutation (refetch ou mise à jour depuis la réponse), avec un test dédié par cas — 4 tests `@testing-library/react` ajoutés (`HomeScreen.test.jsx`, `StoreDashboard.test.jsx`, `CommunityScreen.test.jsx` ×2), chacun passé par un cycle RED (refetch temporairement retiré, test échoue) → GREEN (restauré) pour prouver qu'ils détectent réellement une régression. Les deux mutations de `ProfileScreen.jsx` (notation, suppression de don) utilisaient déjà la réponse/le filtrage local — confirmé correct par lecture de code, pas de fix nécessaire.
- **Point D — Vérification manuelle finale : TERMINÉ, 13/13 vérifications OK.** Backend réel (`uvicorn` + Postgres Docker local) + `frontend-mockup` (`npm run dev`), parcours Playwright complet des 6 écrans avec priorité sur la fraîcheur post-mutation (réserver puis revenir sur la liste, créer un panier/plat puis vérifier son apparition sans rechargement manuel). Chaque résultat revérifié directement contre Postgres via `curl` après le parcours (stock décrémenté, nouvel enregistrement présent, élément supprimé absent) — pas seulement une apparence DOM correcte. 0 erreur console navigateur. `ARCHITECTURE_FRONTEND.md` mis à jour (bandeau de statut + section 3).

**33 tests automatisés au total** (29 couche `api/*.js` + 4 comportement de rendu post-mutation), tous verts.

Référence permanente : [PLAN_AUTH.md](PLAN_AUTH.md) (Phase 2, terminée et validée — 58 tests, classification des 16 routes en section 3, dette déjà connue en section 6), [ARCHITECTURE_FRONTEND.md](ARCHITECTURE_FRONTEND.md) (maquette de design `frontend-mockup/`, tradeoffs déjà documentés — JWT en `localStorage`, paiement simulé). Cette phase ne rouvre aucune de ces décisions déjà actées ; elle branche la maquette dessus.

---

## 0. Cadrage méthodologique (brainstorm)

### Périmètre confirmé par l'utilisateur (rappel, ne sont pas des questions ouvertes)
- Authentification réelle, durées de token déjà actées en Phase 2 (`USER_TOKEN_EXPIRE_DAYS = 7`, `STORE_TOKEN_EXPIRE_HOURS = 24`), inchangées.
- Remplacement écran par écran des données factices, en s'appuyant sur la classification de routes de `PLAN_AUTH.md` section 3.
- `API_BASE_URL` doit pointer sur le port déjà alloué (8010), pas un nouveau port. `CORS_ORIGINS` backend doit inclure l'origine réelle du serveur Vite.
- Upload photo : vérifié avant ce plan (section 0bis) — pas de nouvel endpoint à construire.
- Paiement : reste simulé, aucun agrégateur Mobile Money réel branché dans cette migration.
- **TDD complet sur tout appel réseau mutant** (décision explicite de l'utilisateur, tranchant en faveur de l'option la plus large plutôt que ma recommandation initiale limitée à 4 flux) — détaillé section 4.

### 0bis. Vérifications factuelles menées avant d'écrire ce plan
- **Port API** : `~/dev/PORTS.md` confirme **8010**, déjà utilisé par l'ancien frontend (`static/config.js` : `const API_BASE_URL = "http://127.0.0.1:8010"`). Pas de nouveau port à allouer.
- **Port Vite** : `frontend-mockup/vite.config.js` fixe déjà `port: 5173, strictPort: true`. Origine réelle du dev server : `http://localhost:5173`.
- **CORS backend, gap réel trouvé** : `.env` (racine) ne contient que `CORS_ORIGINS=http://127.0.0.1:8090` (l'ancien frontend statique). `http://localhost:5173` n'y figure pas — **à ajouter**, pas à remplacer (l'ancien frontend reste servi en parallèle).
- **Upload photo — pas de gap** : `models.py` confirme `Box.photo_base64`/`CommunityMeal.photo_base64` en `Mapped[Optional[str]] = mapped_column(String)` — une colonne texte simple, pas un stockage fichier. `frontend-mockup/src/lib/compressImage.js` produit déjà une data URL base64 (canvas 800px/JPEG 0.6), exactement le format attendu par `BoxCreate.photo_base64: Optional[str]` (schemas.py:71). Aucun endpoint d'upload à construire.
- **Deux écarts de forme de données trouvés, à trancher ici (pas dans le brief initial)** :
  1. **Nom/adresse du commerce sur `HomeScreen`** : `BoxResponse` (schemas.py:84-95) ne contient que `store_id`, jamais `nom`/`adresse`. La maquette affiche aujourd'hui `getStoreById(box.store_id)` contre `data/mockData.js`. **Résolu** : `GET /stores/` est une route publique (section 3 de `PLAN_AUTH.md`) — `HomeScreen` charge la liste réelle des commerces au montage et applique le même lookup côté client contre les données réelles, au lieu du mock. Pas un gap, juste un second fetch nécessaire.
  2. **Nom de l'auteur sur `CommunityScreen`** : `CommunityMealResponse` (schemas.py:137-148) expose volontairement `user_id` mais **jamais** de nom/prénom (exclusion délibérée, sécurité — commentaire déjà présent dans le schéma). La maquette affiche aujourd'hui `auteur_nom`/`auteur_telephone`, des champs **dénormalisés qui n'existent nulle part côté API réelle** — aucune route ne permet de résoudre un `user_id` en nom public (`GET /users/me` est strictement scopé à soi-même, pas de `GET /users/{id}`). **Tranché pour cette migration** : remplacer l'affichage du nom par un libellé générique ("Un voisin du quartier"), cohérent avec le principe de minimisation déjà appliqué par le backend sur cette route. Créer une route publique de nom d'affichage serait un changement d'API, hors périmètre d'une migration frontend — à consigner en dette (section 6), pas à improviser ici.

### Bibliothèques de test — vérifiées sur npm avant d'être nommées
| Paquet | Version vérifiée | Rôle |
|---|---|---|
| `vitest` | `5.0.0` | Test runner, déjà aligné avec Vite (zéro config de bundler séparée) |
| `@testing-library/react` | `16.3.3` | Peer deps compatibles React 19 (confirmé) — utilisé uniquement si un test a besoin de rendre un composant |
| `jsdom` | `30.0.1` | Environnement DOM pour Vitest |

**MSW écarté** : la couche réseau de cette migration se résume à un fetch wrapper (`src/lib/api.js`) et 4 modules de ressources (`src/api/*.js`). Stubber `global.fetch` directement avec `vi.fn()` par test suffit et reste plus lisible qu'introduire une dépendance de mock réseau supplémentaire pour ce périmètre (YAGNI).

### Où portent les tests TDD (précision de périmètre, pour lever toute ambiguïté avant l'implémentation)
Les tests ciblent la **couche `src/api/*.js`** (construction de la requête, en-têtes, code HTTP, forme de l'erreur) via `fetch` stubbé — pas le rendu des composants React qui les appellent. C'est la couche qui contient réellement "l'appel réseau mutant" que l'utilisateur a demandé de couvrir. Le branchement de chaque écran sur ces fonctions (props, `useState`, affichage) est vérifié manuellement au Point D contre l'API réelle, comme en Phase 1/2 — écrire un test `@testing-library/react` par écran pour vérifier un simple appel de prop serait redondant avec ce qui est déjà testé côté `api/*.js` (over-testing, contraire à YAGNI). `@testing-library/react` reste disponible si un cas s'avère réellement nécessiter un rendu (ex. le comportement du 401 au niveau `App.jsx`, si la logique ne peut pas être isolée proprement) — mais n'est pas utilisé par défaut.

---

## 1. Vue d'ensemble des fichiers touchés

| Fichier | Action |
|---|---|
| `frontend-mockup/package.json` | Modifié — ajout `vitest`, `@testing-library/react`, `jsdom` en devDependencies, scripts `test`/`test:watch` |
| `frontend-mockup/vite.config.js` | Modifié — bloc `test` (environment `jsdom`, globals) |
| `frontend-mockup/.env.example` (nouveau) | Créé — `VITE_API_BASE_URL=http://127.0.0.1:8010` |
| `frontend-mockup/.env` (nouveau, local, non commité) | Créé — même valeur (couvert par `.env` dans `.gitignore` racine, motif sans slash donc actif à toute profondeur) |
| `.env` / `.env.example` (racine, backend) | Modifiés — `CORS_ORIGINS` gagne `http://localhost:5173` en plus de `http://127.0.0.1:8090` existant |
| `frontend-mockup/src/lib/api.js` (nouveau) | Créé — fetch wrapper générique |
| `frontend-mockup/src/lib/api.test.js` (nouveau) | Créé — TDD du wrapper |
| `frontend-mockup/src/lib/session.js` (nouveau) | Créé — lecture/écriture/suppression des tokens en `localStorage` |
| `frontend-mockup/src/api/auth.js` (nouveau) | Créé — `login`, `registerUser`, `storeLogin` |
| `frontend-mockup/src/api/auth.test.js` (nouveau) | Créé — TDD |
| `frontend-mockup/src/api/boxes.js` (nouveau) | Créé — `listBoxes`, `reserveBox`, `createBox`, `updateBox`, `deleteBox` |
| `frontend-mockup/src/api/boxes.test.js` (nouveau) | Créé — TDD |
| `frontend-mockup/src/api/orders.js` (nouveau) | Créé — `rateOrder`, `listMyOrders` |
| `frontend-mockup/src/api/orders.test.js` (nouveau) | Créé — TDD |
| `frontend-mockup/src/api/communityMeals.js` (nouveau) | Créé — `listCommunityMeals`, `createCommunityMeal`, `reserveCommunityMeal`, `deleteCommunityMeal` |
| `frontend-mockup/src/api/communityMeals.test.js` (nouveau) | Créé — TDD |
| `frontend-mockup/src/api/stores.js` (nouveau) | Créé — `listStores` (lecture seule, pas de TDD requis — route publique, aucune mutation) |
| `frontend-mockup/src/App.jsx` | Modifié — état de session dérivé des tokens réels, callback `onUnauthorized` enregistré, plus de booléens `clientLoggedIn`/`storeLoggedIn` factices |
| `frontend-mockup/src/screens/AuthScreen.jsx` | Modifié — `login`/`registerUser` réels, enchaînement inscription → connexion |
| `frontend-mockup/src/screens/StoreLoginScreen.jsx` | Modifié — `storeLogin` réel |
| `frontend-mockup/src/screens/HomeScreen.jsx` | Modifié — `listBoxes`/`listStores` au montage, `reserveBox` réel, états de chargement/erreur réels |
| `frontend-mockup/src/screens/CommunityScreen.jsx` | Modifié — `listCommunityMeals` au montage, `createCommunityMeal`/`reserveCommunityMeal`/`deleteCommunityMeal` réels, libellé générique remplaçant `auteur_nom` |
| `frontend-mockup/src/screens/ProfileScreen.jsx` | Modifié — `GET /users/me` + `listMyOrders` au montage, `rateOrder`/`deleteCommunityMeal` réels |
| `frontend-mockup/src/screens/StoreDashboard.jsx` | Modifié — `listBoxes` filtré côté client par `store_id`, `createBox`/`updateBox`/`deleteBox` réels, affichage de l'erreur `400` de validation prix (`prix_reduit >= prix_original`) |
| `frontend-mockup/src/data/mockData.js` | Modifié — conserve uniquement les vrais utilitaires (`formatFcfa`), supprime les données factices désormais mortes une fois chaque écran migré |
| `ARCHITECTURE_FRONTEND.md` | Modifié au Point D — section décrivant l'état "maquette" mise à jour pour refléter la connexion réelle |

Aucun changement de `main.py`/`models.py`/`schemas.py` : le backend Phase 2 est déjà complet pour ce périmètre (vérifié section 0bis).

---

## 2. Détail par composant

### 2.1 `src/lib/api.js` — fetch wrapper
```js
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8010'

export class ApiError extends Error {
  constructor(status, detail) {
    super(detail || `Erreur API (${status})`)
    this.status = status
    this.detail = detail
  }
}

let onUnauthorized = () => {}
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn
}

export async function apiFetch(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })

  if (res.status === 401) {
    onUnauthorized()
  }

  if (!res.ok) {
    const payload = await res.json().catch(() => null)
    throw new ApiError(res.status, payload?.detail)
  }

  if (res.status === 204 || res.headers.get('content-length') === '0') return null
  return res.json()
}
```
Un seul point d'entrée réutilisé par les 4 modules `api/*.js`. `onUnauthorized` est enregistré une fois par `App.jsx` au montage (section 2.6) — c'est lui qui déclenche la déconnexion + le message de session expirée, pas une gestion dupliquée dans chaque écran.

### 2.2 `src/lib/session.js` — stockage des tokens
Remplace les booléens factices `clientLoggedIn`/`storeLoggedIn` par une source de vérité unique en `localStorage`, sous des clés distinctes par identité (même principe que `PLAN_AUTH.md` section 5, adapté à React) :
```js
const KEYS = {
  userToken: 'soutrafood_token',
  userName: 'soutrafood_user_nom',
  storeToken: 'soutrafood_store_token',
  storeId: 'soutrafood_store_id',
  storeNom: 'soutrafood_store_nom',
}

export function saveUserSession({ token, nom_complet }) {
  localStorage.setItem(KEYS.userToken, token)
  localStorage.setItem(KEYS.userName, nom_complet)
}
export function getUserToken() { return localStorage.getItem(KEYS.userToken) }
export function getUserName() { return localStorage.getItem(KEYS.userName) }
export function clearUserSession() {
  localStorage.removeItem(KEYS.userToken)
  localStorage.removeItem(KEYS.userName)
}

export function saveStoreSession({ token, id, nom }) {
  localStorage.setItem(KEYS.storeToken, token)
  localStorage.setItem(KEYS.storeId, String(id))
  localStorage.setItem(KEYS.storeNom, nom)
}
export function getStoreToken() { return localStorage.getItem(KEYS.storeToken) }
export function getStoreId() {
  const v = localStorage.getItem(KEYS.storeId)
  return v ? Number(v) : null
}
export function getStoreNom() { return localStorage.getItem(KEYS.storeNom) }
export function clearStoreSession() {
  localStorage.removeItem(KEYS.storeToken)
  localStorage.removeItem(KEYS.storeId)
  localStorage.removeItem(KEYS.storeNom)
}
```
Pas de TDD dédié (pure lecture/écriture `localStorage`, aucun appel réseau — hors du périmètre TDD tranché section 0). Couvert indirectement par les tests de `api/auth.js` qui l'utilisent.

### 2.3 `src/api/auth.js`
```js
import { apiFetch } from '../lib/api'

export function login(telephone, mot_de_passe) {
  return apiFetch('/login/', { method: 'POST', body: { telephone, mot_de_passe } })
}

export function registerUser(nom_complet, telephone, mot_de_passe) {
  return apiFetch('/users/', { method: 'POST', body: { nom_complet, telephone, mot_de_passe } })
}

export function storeLogin(telephone_gerant, mot_de_passe) {
  return apiFetch('/stores/login/', { method: 'POST', body: { telephone_gerant, mot_de_passe } })
}
```

### 2.4 `src/api/boxes.js`
```js
import { apiFetch } from '../lib/api'

export function listBoxes() {
  return apiFetch('/boxes/')
}

export function reserveBox(boxId, token) {
  return apiFetch('/orders/', { method: 'POST', body: { box_id: boxId }, token })
}

export function createBox(box, token) {
  return apiFetch('/boxes/', { method: 'POST', body: box, token })
}

export function updateBox(boxId, updates, token) {
  return apiFetch(`/boxes/${boxId}`, { method: 'PUT', body: updates, token })
}

export function deleteBox(boxId, token) {
  return apiFetch(`/boxes/${boxId}`, { method: 'DELETE', token })
}
```

### 2.5 `src/api/orders.js`
```js
import { apiFetch } from '../lib/api'

export function listMyOrders(token) {
  return apiFetch('/orders/me', { token })
}

export function rateOrder(orderId, note, token) {
  return apiFetch(`/orders/${orderId}/rate`, { method: 'POST', body: { note }, token })
}
```

### 2.6 `src/api/communityMeals.js`
```js
import { apiFetch } from '../lib/api'

export function listCommunityMeals() {
  return apiFetch('/community-meals/')
}

export function createCommunityMeal(meal, token) {
  return apiFetch('/community-meals/', { method: 'POST', body: meal, token })
}

export function reserveCommunityMeal(mealId, token) {
  return apiFetch('/community-orders/', { method: 'POST', body: { meal_id: mealId }, token })
}

export function deleteCommunityMeal(mealId, token) {
  return apiFetch(`/community-meals/${mealId}`, { method: 'DELETE', token })
}
```

### 2.7 `src/api/stores.js`
```js
import { apiFetch } from '../lib/api'

export function listStores() {
  return apiFetch('/stores/')
}
```
Lecture seule, route publique — pas de mutation, donc hors du périmètre TDD tranché section 0 (vérifié manuellement au Point D comme les autres routes en lecture).

### 2.8 `App.jsx` — session réelle + intercepteur 401
```js
import { setUnauthorizedHandler } from './lib/api'
import { getUserToken, getUserName, clearUserSession, getStoreToken, getStoreNom, clearStoreSession } from './lib/session'
// ...
const [userToken, setUserToken] = useState(getUserToken())
const [storeToken, setStoreToken] = useState(getStoreToken())
const clientLoggedIn = !!userToken
const storeLoggedIn = !!storeToken

useEffect(() => {
  setUnauthorizedHandler(() => {
    clearUserSession()
    clearStoreSession()
    setUserToken(null)
    setStoreToken(null)
    toast('Votre session a expiré, merci de vous reconnecter.')
  })
}, [])
```
**Comportement 401 explicite (pas de mécanisme de rafraîchissement, décision actée en Phase 2)** : toute réponse `401` sur n'importe quel appel authentifié efface les deux sessions (User et Store — simplification volontaire : on ne sait pas laquelle a expiré depuis `api.js`, effacer les deux est sans risque puisqu'un seul type de session est actif à la fois dans cette UI) et réaffiche l'écran de connexion correspondant (déjà le comportement naturel de `clientLoggedIn`/`storeLoggedIn` redevenant `false`), avec un toast explicite. Pas de tentative de re-fetch automatique après reconnexion — l'utilisateur relance l'action manuellement, cohérent avec le "pas de retry automatique" déjà acté pour l'enchaînement inscription→connexion en Phase 2.

### 2.9 Écrans — forme du changement (identique pour les 6, détaillé une fois)
Chaque écran suit le même patron, déjà partiellement en place (`useMockLoading` existe déjà comme état de chargement simulé — remplacé par un vrai état de chargement) :
```js
const [loading, setLoading] = useState(true)
const [error, setError] = useState(null)

useEffect(() => {
  let cancelled = false
  setLoading(true)
  listBoxes()
    .then((data) => { if (!cancelled) setBoxes(data) })
    .catch((e) => { if (!cancelled) setError(e.detail || 'Erreur de chargement') })
    .finally(() => { if (!cancelled) setLoading(false) })
  return () => { cancelled = true }
}, [])
```
`useMockLoading.js` est supprimé une fois qu'un écran n'en dépend plus plutôt que laissé mort — pas de code inutilisé conservé "au cas où".

---

## 3. Câblage écran par écran (routes appelées, ordre, gaps résolus)

| Écran | Au montage | Actions mutantes | Note |
|---|---|---|---|
| `AuthScreen` | — | `POST /users/` puis `POST /login/` (inscription+auto-connexion) · `POST /login/` (connexion) | Échec du login auto après inscription réussie : message explicite ("compte créé, connectez-vous manuellement"), pas de retry — identique à la décision Phase 2 |
| `StoreLoginScreen` | — | `POST /stores/login/` | |
| `HomeScreen` | `GET /boxes/` + `GET /stores/` (lookup nom/adresse, gap résolu 0bis) | `POST /orders/` (réservation, via `PaymentModal` simulé existant) | Après réservation réussie, refetch `GET /boxes/` pour resynchroniser le stock affiché plutôt qu'une décrémentation locale optimiste risquant de diverger |
| `CommunityScreen` | `GET /community-meals/` | `POST /community-meals/` (création) · `POST /community-orders/` (réservation, révèle `adresse_exacte`/`telephone_cuisinier` retournés directement par la route) | `auteur_nom` remplacé par libellé générique (gap résolu 0bis) |
| `ProfileScreen` | `GET /users/me` + `GET /orders/me` | `POST /orders/{id}/rate` · `DELETE /community-meals/{id}` (409 si réservations actives — message affiché tel quel, pas de contournement) | "Mes dons" toujours filtré côté client (`meal.user_id === currentUser.id` sur la liste `GET /community-meals/` déjà chargée), même logique que l'ancien `profile.html` (PLAN_AUTH section 5, pas un problème de sécurité) |
| `StoreDashboard` | `GET /boxes/` filtré côté client par `store_id` | `POST /boxes/` (création) · `PUT /boxes/{id}` (édition) · `DELETE /boxes/{id}` | Erreur `400` backend (`prix_reduit >= prix_original`) affichée dans le formulaire, pas juste logguée — c'est le cas de rejet de validation explicitement demandé par l'utilisateur pour ce flux |

---

## 4. Tests TDD (matrice complète — 12 appels réseau mutants, décision explicite de l'utilisateur)

Un fichier de test par module `api/*.js`, chaque fonction mutante reçoit au minimum : un cas de succès (corps/en-têtes envoyés correctement, réponse renvoyée telle quelle) et un cas d'échec (le code d'erreur backend documenté en section 3/`PLAN_AUTH.md` propage bien un `ApiError` avec le bon `status`/`detail`).

| # | Fonction testée | Fichier | Cas succès | Cas échec couvert |
|---|---|---|---|---|
| 1 | `login` | `auth.test.js` | `200` + token retourné | `401` identifiants incorrects |
| 2 | `registerUser` | `auth.test.js` | `200` + user retourné | `400` téléphone déjà utilisé |
| 3 | `storeLogin` | `auth.test.js` | `200` + token retourné | `401` identifiants incorrects |
| 4 | `apiFetch` (401 générique) | `api.test.js` | — | `401` sur n'importe quelle route déclenche `onUnauthorized()` avant de lever `ApiError` |
| 5 | `reserveBox` | `boxes.test.js` | `200` + commande retournée, en-tête `Authorization` présent | `400` panier épuisé/introuvable |
| 6 | `rateOrder` | `orders.test.js` | `200` + commande notée | `403` commande d'un autre utilisateur |
| 7 | `createCommunityMeal` | `communityMeals.test.js` | `200` + plat créé | `401` sans token |
| 8 | `reserveCommunityMeal` | `communityMeals.test.js` | `200` + `code_validation`/`adresse_exacte`/`telephone_cuisinier` | `400` réservation de son propre plat |
| 9 | `deleteCommunityMeal` | `communityMeals.test.js` | `200` | `409` réservations actives |
| 10 | `createBox` | `boxes.test.js` | `200` + panier créé, `store_id` jamais envoyé dans le corps (imposé par le token côté backend) | `400` `prix_reduit >= prix_original` |
| 11 | `updateBox` | `boxes.test.js` | `200` + panier modifié | `403` panier d'un autre commerce |
| 12 | `deleteBox` | `boxes.test.js` | `200` | `403` panier d'un autre commerce |

**Exemple représentatif (Point A, `api.test.js`)**, pour fixer le patron de stub réutilisé dans les 4 autres fichiers :
```js
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { apiFetch, ApiError, setUnauthorizedHandler } from './api'

beforeEach(() => {
  global.fetch = vi.fn()
})

describe('apiFetch', () => {
  it('attache le header Authorization quand un token est fourni', async () => {
    global.fetch.mockResolvedValue({ ok: true, status: 200, headers: new Headers({ 'content-length': '2' }), json: async () => ({ ok: true }) })
    await apiFetch('/orders/me', { token: 'abc' })
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer abc')
  })

  it('lève ApiError avec le detail du backend sur réponse non-ok', async () => {
    global.fetch.mockResolvedValue({ ok: false, status: 400, json: async () => ({ detail: 'Panier non disponible ou épuisé' }) })
    await expect(apiFetch('/orders/', { method: 'POST', body: { box_id: 1 } }))
      .rejects.toMatchObject({ status: 400, detail: 'Panier non disponible ou épuisé' })
  })

  it('déclenche onUnauthorized sur 401 avant de lever', async () => {
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    global.fetch.mockResolvedValue({ ok: false, status: 401, json: async () => ({ detail: 'Token invalide ou expiré' }) })
    await expect(apiFetch('/orders/me', { token: 'expired' })).rejects.toBeInstanceOf(ApiError)
    expect(handler).toHaveBeenCalledOnce()
  })
})
```

---

## 5. Ordre d'exécution — points de contrôle

- **Point A — Infrastructure.** `package.json`/`vite.config.js` (Vitest), `.env`/`.env.example` (frontend + backend CORS), `src/lib/api.js` + `api.test.js` (les 3 tests ci-dessus), `src/lib/session.js`. Vérification manuelle : `curl` avec `Origin: http://localhost:5173` contre l'API réelle (même protocole que Phase 1 section 12) pour confirmer que l'en-tête CORS apparaît désormais pour cette origine.
- **Point B — Auth.** `src/api/auth.js` + tests (#1, #2, #3, #4), câblage `AuthScreen`/`StoreLoginScreen`/`App.jsx` (session réelle, intercepteur 401).
- **Point C — Tout le reste du TDD réseau.** `src/api/boxes.js`, `orders.js`, `communityMeals.js`, `stores.js` + tests (#5 à #12), câblage des 4 écrans restants (`HomeScreen`, `CommunityScreen`, `ProfileScreen`, `StoreDashboard`), suppression des données mortes dans `mockData.js`/`useMockLoading.js`.
- **Point D — Vérification manuelle finale (revue obligatoire).** Backend réel (`uvicorn` + Postgres Docker local) + `frontend-mockup` (`npm run dev`), parcours complet des 6 écrans dans un navigateur réel (Playwright, même protocole que la passe de correctifs précédente) : inscription+auto-connexion, connexion partenaire, réservation de panier, notation, création/réservation/suppression de plat voisin, CRUD panier partenaire y compris le rejet `400`. Mise à jour d'`ARCHITECTURE_FRONTEND.md` pour refléter la connexion réelle.

---

## 6. Hors périmètre (à consigner en dette)

- Paiement Mobile Money réel — `PaymentModal.jsx` reste un simulateur, confirmé explicitement par l'utilisateur.
- Refresh token / re-authentification silencieuse — non prévu depuis la Phase 2, non ajouté ici.
- Route publique de résolution `user_id → nom d'affichage` pour `CommunityScreen` (gap trouvé section 0bis) — nécessiterait un changement d'API backend, hors périmètre d'une migration frontend. Contournée par un libellé générique pour cette phase.
- Toute la dette déjà listée en `PLAN_AUTH.md` section 6 (rate limiting, MFA, en-têtes de sécurité HTTP, légitimité de `POST /stores/`) et en `ARCHITECTURE_FRONTEND.md` section 6 (dette issue du rapport `/impeccable critique`, différée) — inchangée par cette migration.

---

## Prochaine étape

Feu vert donné par l'utilisateur pour ce plan tel quel. Enchaînement immédiat sur le Point A, sans pause de revue intermédiaire sauf échec ou écart de conception.
