# Architecture — Frontend React (`frontend-mockup/`)

> **Mise à jour (Phase 3, `PLAN_MIGRATION_FRONTEND.md`) : la migration vers
> l'API réelle est terminée et vérifiée de bout en bout (Point D — Docker
> Postgres + `uvicorn` réels, parcours Playwright complet des 6 écrans,
> données revérifiées directement en base après chaque mutation).**
> `frontend-mockup/` n'est plus une maquette de données factices : authentification
> réelle (JWT), tous les écrans appellent l'API réelle, seul le paiement Mobile
> Money reste simulé (décision explicite, non remise en cause — voir section 4).
> Le reste de ce document (sections 1-2, 4-7) a été écrit pendant la phase de
> maquette ; les affirmations encore formulées au présent de la maquette
> ("la maquette ne s'authentifie pas", "aucune donnée réelle") sont désormais
> obsolètes là où ce bandeau ne les corrige pas explicitement — se référer à
> `PLAN_MIGRATION_FRONTEND.md` pour le détail de ce qui a changé.

Rédigé pour quelqu'un qui doit vérifier que le travail est fait dans les règles
avant de lancer la vraie migration (branchement sur l'API JWT de la Phase 2).
Même esprit que `PLAN_FONDATIONS.md`/`PLAN_AUTH.md` : affirmations vérifiées
contre le code réel au moment de la rédaction, pas contre la mémoire de
conversation.

---

## 1. Structure générale du projet

```
frontend-mockup/src/
├── App.jsx                  # État racine (boxes/communityMeals/orders en useState,
│                             # navigation client/partenaire), coquille pleine largeur
├── main.jsx                 # Point d'entrée React
├── index.css                # @theme Tailwind v4 : palette (olive custom), classe .input
├── data/
│   └── mockData.js          # Données factices + helpers (formatFcfa, getStoreById...)
├── hooks/
│   └── useMockLoading.js    # Simule un délai réseau pour les skeletons de chargement
├── lib/
│   ├── UIContext.jsx        # Contexte toast()/confirm() — remplace alert()/confirm()
│   └── compressImage.js     # Compression canvas d'image avant upload (800px/JPEG 60%)
├── components/               # Briques réutilisées par plusieurs écrans
│   ├── Container.jsx         # Largeur de contenu partagée (max-w-6xl mx-auto px-4)
│   ├── Modal.jsx              # Overlay centré générique + transition CSS
│   ├── BottomSheet.jsx        # Feuille mobile glissée depuis le bas
│   ├── Footer.jsx              # Pied de page léger, un seul point de rendu (App.jsx)
│   ├── BottomNav.jsx           # Barre d'onglets mobile (Paniers/Voisins/Profil)
│   ├── PaymentModal.jsx        # Simulateur Mobile Money
│   ├── ReservationSuccessModal.jsx  # Confirmation post-réservation (QR + code)
│   └── StatusBadge.jsx         # Badge de statut de commande
└── screens/                  # Un fichier par écran, chacun reçoit ses données en props
    ├── AuthScreen.jsx          # Invité : hero + inscription/connexion
    ├── HomeScreen.jsx          # Grille des paniers
    ├── CommunityScreen.jsx     # Coin des Voisins
    ├── ProfileScreen.jsx       # Profil consommateur
    ├── StoreLoginScreen.jsx    # Connexion partenaire
    └── StoreDashboard.jsx      # Dashboard partenaire (création/édition/suppression panier)
```

**Pourquoi cette organisation :**
- **État centralisé dans `App.jsx`, pas dans chaque écran.** `boxes`, `communityMeals`,
  `orders` sont en `useState` au niveau racine et redescendus en props, parce que
  plusieurs écrans lisent et modifient les mêmes données (ex. réserver un panier sur
  `HomeScreen` doit décrémenter le stock que voit aussi `StoreDashboard`). Pas de
  Redux/Zustand/Context dédié aux données métier : 3 `useState` suffisent pour 4-5
  écrans, une librairie d'état global serait une abstraction non justifiée à cette
  échelle (YAGNI).
- **`Container` comme seul point de largeur de contenu.** Les bandeaux (header,
  hero) posent leur propre fond et s'étirent bord à bord ; c'est leur contenu
  interne qui passe par `Container` pour rester lisible. Centraliser cette règle
  dans un composant évite de répéter la même chaîne de classes Tailwind dans une
  quinzaine d'endroits, et garantit que toute future page respecte automatiquement
  la même largeur de lecture.
- **`UIContext` (toast/confirm) global plutôt que prop-drillé.** Remplace les
  anciennes `alert()`/`confirm()` natives ; appelable depuis n'importe quel écran
  sans faire remonter une fonction de callback à travers plusieurs niveaux de props.
- **Pas de routeur (`react-router` ou équivalent).** La navigation est un simple
  `useState` de "tab" au niveau d'`App.jsx`. Justifié pour 4-5 écrans sans URLs
  profondes à partager ; à réévaluer si la vraie migration introduit des liens
  partageables (ex. lien direct vers un panier précis) — noté en dette ci-dessous,
  pas un oubli.

---

## 2. Formulaires

Inventaire réel du code (`AuthScreen.jsx`, `StoreLoginScreen.jsx`,
`StoreDashboard.jsx`, `CommunityScreen.jsx` — formulaire "Partager un repas",
`PaymentModal.jsx`, `UIContext.jsx` — modale de confirmation).

### Respecté

- **Labels associés à chaque champ.** Pattern `<label><span>Libellé</span><input/></label>`
  (composant `Field` dans `AuthScreen.jsx`, répété inline ailleurs) — l'`<input>`
  est un enfant direct du `<label>`, ce qui constitue une association implicite
  valide (cliquer/toucher le libellé active le champ, un lecteur d'écran annonce
  le libellé). Vérifié sur les 3 formulaires de saisie principaux (inscription,
  connexion partenaire, création de panier).
- **Types de champ adaptés.** `type="tel"` sur les 4 champs téléphone
  (`AuthScreen.jsx`, `StoreLoginScreen.jsx`, `PaymentModal.jsx`), `type="password"`
  sur les mots de passe, `type="number"` sur prix/quantité, `type="time"` sur les
  heures de retrait, `type="file" accept="image/*"` sur les uploads photo —
  aucun champ numérique ou téléphonique en `type="text"` par défaut.
- **`required` posé sur tous les champs obligatoires**, ce qui déclenche la
  validation native du navigateur (bulle d'erreur HTML5) avant toute soumission.
- **Validation métier avec message explicite.** `StoreDashboard.jsx` (création de
  panier) vérifie prix réduit < prix original, quantité ≤ 200, heure de fin >
  heure de début, avec un message clair par cas via `toast(..., 'error')` plutôt
  qu'un rejet silencieux ou un message générique.
- **États de soumission visibles.** Chaque formulaire désactive son bouton et
  change son libellé pendant l'envoi simulé (`disabled={submitting}`, "Un
  instant...", "Publication...") — pas de double-soumission possible, retour
  visuel conforme à l'heuristique Nielsen "visibilité de l'état du système".

### Manque encore (à corriger avant la vraie migration, pas critique pour une maquette)

- **Aucun attribut `autoComplete`.** Vérifié par recherche exhaustive
  (`grep -rn autoComplete src/` → aucun résultat) : les champs téléphone,
  mot de passe et nom n'ont pas `autoComplete="tel"` / `"current-password"` /
  `"new-password"` / `"name"`. Sur mobile (cœur de cible du produit), ça prive
  l'utilisateur du remplissage automatique du clavier — un vrai coût d'usage sur
  le marché visé (saisie au clavier tactile pénible), pas juste un détail
  cosmétique.
- **Erreurs de validation non associées au champ fautif.** `StoreDashboard.jsx`
  signale ses erreurs de validation via un toast global (`toast(message, 'error')`),
  pas via `aria-invalid`/`aria-describedby` sur le champ concerné ni surlignage
  visuel du champ en erreur. Un lecteur d'écran entend l'erreur (si `aria-live`
  était posé — voir section 5, ce n'est pas le cas actuellement) mais rien ne
  relie l'erreur au champ précis à corriger.
- **`id`/`htmlFor` explicites absents.** L'association label→input actuelle
  (wrapping) fonctionne mais reste plus fragile qu'une paire `id`/`htmlFor`
  explicite, en particulier si un champ custom (ex. sélecteur de photo) est
  ajouté plus tard entre le `<label>` et l'`<input>` réel.
- **Aucun formulaire de saisie de carte/numéro de paiement réel** — attendu,
  voir section 4 (Paiement) : le champ "Numéro de facturation" du simulateur
  n'est même pas relié à un état React (aucune valeur capturée), donc il n'y a
  littéralement rien à valider aujourd'hui.

---

## 3. Authentification (migration terminée — implémentée telle que décrite ci-dessous)

**Mise à jour Phase 3** : ce qui suit n'est plus une description de la future
migration mais l'état réel implémenté et vérifié (`src/api/auth.js`,
`src/lib/session.js`, `App.jsx`). `clientLoggedIn`/`storeLoggedIn` sont
désormais dérivés de la présence d'un token réel (`!!userToken`/`!!storeToken`),
plus des booléens locaux arbitraires.

**Décision déjà actée en Phase 2, rappelée ici et non remise en cause :** le
token JWT est stocké en `localStorage` (`soutrafood_token`/`soutrafood_store_token`),
envoyé en en-tête `Authorization: Bearer`, pas en cookie `httpOnly`.

**Compromis de sécurité que ce choix implique, assumé en connaissance de cause :**
- Un token en `localStorage` est lisible par n'importe quel JavaScript exécuté
  dans la page — une faille XSS sur le frontend suffit à l'exfiltrer, alors
  qu'un cookie `httpOnly` serait invisible au JavaScript même en cas d'injection
  de script.
- Contrepartie choisie : un cookie `httpOnly` cross-origin (le frontend statique
  et l'API FastAPI ne sont pas nécessairement servis depuis la même origine)
  exige `SameSite`/`Secure` corrects et surtout `Access-Control-Allow-Credentials: true`
  côté CORS — or `main.py` a **délibérément** `allow_credentials=False`
  (vérifié `main.py:39`) avec une liste blanche stricte de `CORS_ORIGINS`
  (`main.py:35`, jamais de wildcard). Passer aux cookies imposerait de rouvrir
  cette configuration CORS et de gérer le cross-origin credentials, pour un
  gain de sécurité qui suppose déjà un risque XSS actif — la simplicité
  opérationnelle (pas de cookie cross-origin à faire fonctionner, un seul
  mécanisme d'auth pour `User` et `Store`) l'a emporté à ce stade du projet.
- Ce choix reste correct **uniquement si le risque XSS est contenu par
  ailleurs** (React échappe le rendu par défaut, mais tout futur
  `dangerouslySetInnerHTML` ou dépendance tierce injectant du HTML non
  assaini romprait cette hypothèse).

**Ne pas changer ce compromis sans le signaler d'abord** — c'est une demande
explicite, pas une reformulation de ma part.

---

## 4. Paiement — compatibilité future, pas un audit d'un système qui n'existe pas

**Aucun paiement réel n'existe.** `PaymentModal.jsx` est une simulation UI pure :
sélection Wave/Orange Money (couleurs de marque réelles conservées, ce sont des
identités tierces, pas notre palette), un champ "Numéro de facturation", un
délai `setTimeout` de 1,8s, puis `onConfirm()`. Aucun SDK Mobile Money, aucun
appel réseau vers un agrégateur.

**Ce qui est vérifié comme compatible avec une vraie intégration future :**
- Le champ "Numéro de facturation" n'est relié à **aucun état React**
  (pas de `value`/`onChange`, vérifié `PaymentModal.jsx`) — sa valeur n'est
  jamais lue, jamais stockée dans `mockData`, jamais envoyée nulle part. Il n'y
  a donc aujourd'hui aucune donnée de paiement, même factice, qui transite ou
  persiste où que ce soit dans l'app. Une vraie intégration pourra remplacer ce
  formulaire par le widget/redirection du SDK de l'agrégateur choisi sans avoir
  à "nettoyer" un flux existant qui aurait pris de mauvaises habitudes (stocker
  un numéro en `mockData`, le repasser en props, etc.).
  **Nuance honnête :** ce n'est pas un choix de sécurité délibéré à ce stade,
  c'est parce que la simulation n'a jamais eu besoin de lire ce champ — mais le
  résultat est bien celui qu'on veut : rien à raccorder d'incorrect avant
  d'y brancher un vrai SDK.
- Le montant affiché (`amount`, en FCFA) vient de `box.prix_reduit`, une donnée
  déjà présente côté serveur (Phase 1) — aucun montant n'est recalculé ou
  saisi librement côté client, ce qui est la bonne base pour éviter qu'un
  client falsifie le montant envoyé à un futur agrégateur (le montant réel à
  facturer devra être revérifié côté serveur au moment de créer la commande,
  pas fait confiance au montant affiché côté client — à spécifier explicitement
  dans le plan d'intégration paiement).
- Le composant est isolé (`components/PaymentModal.jsx`), pas mélangé avec la
  logique de réservation (`HomeScreen.jsx` decrémente le stock et affiche le
  succès seulement après `onConfirm()`) — remplacer la simulation par un vrai
  flux agrégateur touchera un seul fichier, pas plusieurs écrans.

---

## 5. Accessibilité de base

### Respecté

- Contraste correct sur les zones à fort contenu textuel : texte principal en
  `stone-900` sur fond blanc/`stone-50` (largement > 4.5:1), boutons CTA
  orange/stone-900 avec texte blanc.
- Focus clavier natif préservé — aucun `outline: none` global trouvé dans
  `index.css`, les éléments interactifs restent de vrais `<button>`/`<input>`
  natifs (pas de `<div onClick>`), donc navigables et activables au clavier par
  défaut.
- `aria-label="Fermer"` posé sur le bouton de fermeture des modales
  (`Modal.jsx:49`).
- **Corrigé depuis la version initiale de cet audit** (passe de correctifs
  ciblés post-`/impeccable critique`) : fermeture au clavier (Échap) sur
  `Modal.jsx`/`BottomSheet.jsx`, ce qui couvre les 6+ overlays de l'app
  (paiement, succès, confirmation, création de repas, mission/partenaire) via
  ce seul composant partagé. Contraste corrigé sur les 3 instances
  précisément citées par le rapport `/impeccable critique`
  (`ProfileScreen.jsx:80`, `CommunityScreen.jsx:80`,
  `ReservationSuccessModal.jsx:22/41` — passées de `text-stone-400` à
  `text-stone-500`, fond sombre non touché car déjà correct). Cibles tactiles
  de la notation par étoiles portées à 44×44 (`ProfileScreen.jsx`). Icônes
  Modifier/Supprimer du dashboard partenaire dotées d'un `aria-label` en plus
  du `title`. Badge BETA remonté à 11px (était 9-10px).

### Manque encore (trouvé par lecture du code, pas supposé)

- **Aucun `role="dialog"`/`aria-modal="true"` sur `Modal.jsx` ni `BottomSheet.jsx`**
  — un lecteur d'écran ne sait pas qu'un overlay vient de s'ouvrir ni que le
  reste de la page est masqué derrière.
- **Aucun piège à focus (focus trap)** — Tab peut sortir de la modale ouverte
  vers le contenu de la page en arrière-plan, et le focus n'est jamais rendu à
  l'élément qui a ouvert la modale lors de sa fermeture.
- **Toasts sans `aria-live`** (`UIContext.jsx`) — un message de succès/erreur
  qui apparaît et disparaît en 3 secondes n'est annoncé à aucun lecteur d'écran.
  C'est le pendant du point "erreurs non associées au champ" de la section 2 :
  la seule source de retour d'erreur actuelle (le toast) est invisible pour un
  usage non-visuel.
- **Contraste texte informationnel** : seules les 3 instances citées ci-dessus
  ont été corrigées (celles nommément relevées par le rapport
  `/impeccable critique`) — un audit exhaustif de tout `text-stone-400`
  restant sur fond clair n'a pas été refait après coup, périmètre de cette
  passe limité à ce qui était listé.

Ces points sont documentés pour être corrigés, pas corrigés dans ce chantier
(le périmètre demandé ici est l'audit/documentation, pas le correctif — sauf
pour la petite liste explicitement corrigée ci-dessus dans une passe
ultérieure).

---

## 6. Fait vs dette connue

### Fait dans ce chantier (maquette)
Palette validée (orange inchangé + stone + olive), zéro emoji, responsive
mobile-first→desktop réel (grilles, conteneurs, header/hero pleine largeur),
paiement/QR/notation/masquage d'adresse/dons en cours réintégrés, footer
ancré, hero asymétrique — le détail de la vérification ligne à ligne de
chacun de ces points est dans le rapport `/impeccable critique` livré à
côté de ce document, pas reproduit ici pour éviter la duplication.

**Passe de correctifs post-critique** (10 points ciblés, issus des priority
issues et minor observations du rapport `/impeccable critique`) : composition
desktop asymétrique sur `AuthScreen.jsx`/`StoreLoginScreen.jsx` (fin du motif
"petite carte centrée sur fond vide", même esprit que le hero), variante
desktop de `BottomNav.jsx` (barre du haut au lieu du widget mobile étiré),
contraste corrigé sur 3 instances nommées, fermeture Échap sur
`Modal.jsx`/`BottomSheet.jsx`, cibles tactiles 44×44 sur la notation par
étoiles, upload photo restylé (label + input masqué, cohérent avec le reste
de l'app), `aria-label` sur les icônes Modifier/Supprimer du dashboard,
badge BETA remonté à 11px, salutation `HomeScreen.jsx` calculée sur l'heure
réelle. Détail dans `IMPECCABLE_CRITIQUE.md`.
**Point vérifié sans changement de code** : le débordement de 48px mesuré par
le détecteur sur `ProfileScreen.jsx:92` (`h3.truncate`) a été revérifié en
direct (`overflow: hidden`, `text-overflow: ellipsis` bien appliqués,
`scrollWidth` > `clientWidth` de 48px est le comportement normal et attendu
d'un texte tronqué avec ellipse, pas un bug visuel) — faux positif du
détecteur, aucun correctif nécessaire.

### Dette déjà signalée en Phase 2 (`PLAN_AUTH.md` section 6) — rappelée, pas re-découverte
- Rate limiting — absent.
- MFA — absent.
- En-têtes de sécurité HTTP (`Content-Security-Policy`, `Strict-Transport-Security`,
  `X-Content-Type-Options`, etc.) — absents.
- `POST /stores/` sans vérification de légitimité — n'importe qui peut créer un
  faux commerce partenaire, aucun contrôle de rattachement à une vraie entreprise.

### Dette identifiée dans ce chantier
- Pas de routeur — pas d'URL profonde partageable (ex. lien direct vers un
  panier). Acceptable pour une maquette, à trancher avant la vraie migration si
  le produit a besoin de liens partageables.
- Formulaires : `autoComplete` absent, erreurs non associées au champ (section 2).
- Accessibilité modales/toasts : `role`/`aria-modal`, focus trap, `aria-live`
  absents (section 5) — la fermeture Échap, elle, a été corrigée (voir
  "Fait dans ce chantier" ci-dessus).
- Contraste de texte informationnel : seules les 3 instances nommées par le
  rapport `/impeccable critique` ont été corrigées ; un audit exhaustif du
  reste de `text-stone-400` sur fond clair reste à faire (section 5).

### Dette SEO/GEO — bloquée par l'absence de routeur, pas construite maintenant
Fondations posées (`index.html` : title/meta description/Open Graph/Twitter
Card/JSON-LD Organization, `robots.txt`, `llms.txt`) — voir résumé du
chantier SEO/GEO. Explicitement **pas construits** tant qu'il n'y a pas de
routeur pour donner une vraie URL à chaque page/panier/plat :
- `sitemap.xml` — n'a de sens qu'avec plusieurs URLs réelles à lister.
- Schema.org par panier/produit (`Product`/`Offer` structurés
  individuellement) — nécessite une URL canonique par panier, inexistante
  en SPA à point d'entrée unique.
- `llms.txt` enrichi avec une liste de pages — même blocage.

À reprendre quand cette dette (absence de routeur) sera traitée, pas avant.

### Dette découverte pendant la migration frontend (Phase 3, `PLAN_MIGRATION_FRONTEND.md`)
- **Route manquante : `GET /stores/me/orders/`.** Le dashboard partenaire
  (`StoreDashboard.jsx`) affichait en maquette trois indicateurs dérivés des
  réservations du commerce ("Résas du jour", "Revenu estimé", liste
  "Réservations récentes"), calculés côté client à partir d'un tableau
  `orders` factice. Une fois connecté à l'API réelle, aucune route ne permet
  à un commerce authentifié de lister les commandes passées sur ses propres
  paniers — seul `GET /orders/me`, scopé à l'identité `User` du token,
  existe (`main.py:314`). Il n'existe pas d'équivalent scopé `Store`. Ces
  trois éléments ont donc été retirés de `StoreDashboard.jsx` plutôt que
  laissés à afficher des données non branchées.
  Ajout futur proposé : `GET /stores/me/orders/`, même patron "filtré par
  identité" que `GET /orders/me` déjà en place côté backend — `Depends(get_current_store)`
  puis une jointure `Order` → `Box` filtrée sur `Box.store_id == current_store.id`.
  Un ajout mineur le jour où on le fait (le guard `get_current_store` et le
  schéma de réponse `OrderResponse` existent déjà), pas une nouvelle
  fonctionnalité à concevoir de zéro.

### Dette issue du rapport `/impeccable critique` — explicitement différée, pas construite dans cette passe
- **Action "dupliquer un panier" sur le dashboard partenaire.** Persona
  Kouassi (commerçant publiant ses invendus en fin de journée, seul ou avec
  un employé, sur Android d'entrée de gamme) : `StoreDashboard.jsx` n'offre
  que la création à vide ou la modification d'un panier existant — pas de
  clonage. Kouassi ressaisit des champs quasi identiques (titre, prix,
  quantité, horaire) chaque soir, alors que c'est l'écran le plus utilisé au
  quotidien (heuristique "Flexibilité et efficacité" notée 1/4 dans le
  rapport). C'est une vraie fonctionnalité à concevoir (quel comportement de
  pré-remplissage, quelle UX de sélection du panier à dupliquer), pas un
  correctif de mise en page — à reprendre après la migration.
- **Explication du concept "panier surprise" avant engagement.** Persona
  Jordan (premier utilisateur d'un concept qui n'a pas d'équivalent connu) :
  la seule note contextuelle de toute l'app (le contenu du panier dépend des
  invendus du jour) n'apparaît aujourd'hui que dans la modale de paiement,
  après que l'utilisateur a déjà décidé de réserver — pas sur la grille
  d'accueil, en amont de la décision. À concevoir (où et comment introduire
  cette explication sans alourdir la grille), pas un correctif ponctuel.
- **Différenciation visuelle du dashboard partenaire (B2B) vs l'app
  consommateur (B2C).** Suggérée dans les "Questions to Consider" du rapport :
  le dashboard partage aujourd'hui exactement le même langage visuel
  (composants, palette, rythme) que l'app consommateur alors qu'il sert un
  usage professionnel répété, quotidien, par une audience différente. Pas un
  bug — une question de direction produit à trancher plus tard, pas dans le
  périmètre de cette passe de correctifs.
- **Hiérarchie typographique plate sur l'écran Profil** (body 12px / h2 14px
  / h1 16px / h3 16px, plus grand écart adjacent 1,17:1 contre une cible de
  1,25:1, mesuré par le rapport `/impeccable critique`). Dette de polish
  typographique, pas un bug fonctionnel — à reprendre dans une passe dédiée.

---

## 7. Vérification de ce document

Chaque affirmation ci-dessus a été vérifiée par lecture directe du code au
moment de la rédaction (`grep`/lecture de fichiers), pas par mémoire de
conversation — méthode identique à `PLAN_FONDATIONS.md`/`PLAN_AUTH.md`. Le
détail visuel/UX (hiérarchie, composition, heuristiques Nielsen, personas) est
couvert par le rapport `/impeccable critique` séparé, pas dupliqué ici.
