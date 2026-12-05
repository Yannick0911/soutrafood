# Plan - Durcissement local SoutraFood (robustesse, sécurité API, perf, avant démo)

## Statut d'avancement

Aucun chantier commencé. Ce document est le plan de cadrage validé avant
implémentation - pas de code écrit avant revue, conformément à la demande.

## 0. Cadrage méthodologique (brainstorm)

### Périmètre confirmé par l'utilisateur (rappel, ne sont pas des questions ouvertes)

- **But : démo locale crédible pour un proche, pas une préparation à un vrai
  lancement.** Hébergement et paiement réel restent hors périmètre, traités
  plus tard séparément.
- Un test de charge **léger** (attraper un problème évident) est dans le
  périmètre ; une vraie campagne de charge à l'échelle production ne l'est
  pas.
- BOLA est déjà couvert et testé en Phase 2 (`PLAN_AUTH.md`) - pas retesté
  ici.
- TDD obligatoire sur tout ce qui touche à une vraie logique serveur.
- Priorisation par risque réel, pas par facilité d'implémentation.

### 0bis. Audit `.agents/rules/` - relecture réelle, pas une paraphrase

Les 6 fichiers de `.agents/rules/` (00, 05, 10, 15, 20, 25) ont été relus
intégralement et confrontés au code réel (`main.py`, `schemas.py`,
`models.py`, `database.py`, la couche `frontend-mockup/src/api|lib`,
`.env`/`.env.example`). **Correction** : `25-port-allocation.md` n'était
pas absent - ma recherche initiale (`find` avec une profondeur limitée)
n'atteignait pas `~/dev/saas-starter-kit/.agents/rules/`, où le fichier
existait bien. Il a été recopié à l'identique dans
`SoutraFood/.agents/rules/25-port-allocation.md` (diff vérifié, contenu
strictement identique à la source). `~/dev/PORTS.md` est également intact,
avec tout l'historique des ports déjà attribués - aucune reconstitution
nécessaire. Cette règle ne s'applique pas directement à ce plan : aucun
checkpoint ci-dessous n'introduit de nouveau service lié à un port (locust
tourne en mode local sans port dédié, le hook pre-push n'en ouvre aucun).

Tableau complet livré dans la conversation qui précède ce plan (pas
dupliqué ici intégralement pour éviter la redondance - voir aussi
`DETTE.md` pour les items déjà trackés ailleurs). Résumé des catégories :

| Résultat | Nombre approx. | Exemples |
|---|---|---|
| ✅ Vérifié avec preuve | ~30 directives | BOPLA, excessive data exposure, CORS, guard clauses, hachage bcrypt, algorithme JWT figé, échec fermé par défaut |
| ⚠️ Applicable, devient un point de ce plan | 9 directives | Voir section 2 |
| ❌ Pas fait, mais délibérément hors scope | ~8 directives | Alembic, MFA, refresh token JWT, CI cloud, RGPD/ARTCI, Sentry - déjà dans `DETTE.md` ou tranché ci-dessous |
| N/A avec raison | ~15 directives | RLS (pas de Supabase), confirmation e-mail (pas de champ e-mail), webhooks (paiement simulé), upload fichiers classique (photo en base64 colonne DB, jamais servie comme fichier) |

### Deux conflits signalés et tranchés (protocole `00-code-quality-core.md §0`)

1. **JWT vs session serveur classique** (`10-security-checklist.md`
   recommande une session serveur pour une appli mono-service comme
   celle-ci). **Décision confirmée : garder le JWT, mais fermer le vrai
   trou** - l'absence de révocation. Pas une réécriture vers des sessions
   serveur (disproportionné pour une démo locale), mais un mécanisme de
   révocation scopé au logout : `jti` dans le payload, table
   `revoked_tokens`, vérification à chaque requête authentifiée, vraie
   route de déconnexion serveur. Traité comme checkpoint à part entière
   (Checkpoint 13), pas comme une simple ligne dans `DECISIONS.md` - voir
   détail plus bas. `DECISIONS.md` documente le choix final une fois le
   checkpoint fait (JWT gardé + révocation scopée au logout), pas un
   conflit non résolu.
2. **En-têtes de sécurité HTTP incomplets** : le middleware ajouté au
   chantier précédent vit dans `main.py`, qui ne sert que du JSON API - il
   ne protège jamais le document HTML/JS réellement exposé au navigateur
   (`vite preview` n'ajoute aucun en-tête). **Décision : corrigé dans ce
   plan** (Checkpoint 5).

### Décisions complémentaires prises avant d'écrire ce plan

- **Outil de charge léger : `locust`** (vérifié légitime sur PyPI, v2.46.5,
  dépôt réel). Le paquet PyPI nommé littéralement `k6` a été vérifié et
  écarté : zéro description/auteur/URL, seulement 2 releases - signal
  d'alerte de type slopsquatting (`05-ai-agent-safety.md §2`), pas une
  preuve de légitimité malgré le nom familier.
- **CI locale : un hook `pre-push` léger**, pas une CI cloud (GitHub
  Actions impliquerait un hébergement remote hors du périmètre "local"
  explicite de ce plan).
- **Rate limiting étendu** aux routes d'écriture métier les plus exposées
  (`POST /orders/`, `POST /community-orders/`), pas seulement aux 3 routes
  d'auth existantes - même limiteur `slowapi`, même TDD.

### Bibliothèques vérifiées avant d'être nommées dans ce plan

| Paquet | Usage | Vérification |
|---|---|---|
| `locust` | Test de charge léger | PyPI, v2.46.5, `github.com/locustio/locust`, doc officielle |
| (aucune nouvelle dépendance frontend) | - | Motion design, tests réseau : tout en JS natif / bibliothèques déjà installées |

## 1. Priorisation par risque réel

| # | Checkpoint | Risque si non traité | Catégorie utilisateur |
|---|---|---|---|
| 1 | Idempotence réservations (race condition stock) | Survente réelle : deux clients réservent le dernier panier | 1 |
| 2 | Pagination + rate limiting étendu | Un client peut épuiser la DB ou spammer des réservations | 2 |
| 3 | Bornes serveur sur champs numériques/texte | Données corrompues (quantité négative, prix négatif) contournant la validation HTML5 | 3 |
| 4 | Résilience réseau frontend | Écran blanc/spinner infini si le backend tombe pendant la démo | 3 |
| 5 | En-têtes de sécurité sur le vrai serveur frontend | XSS/clickjacking sur le document HTML réel, pas juste l'API JSON | Conflit signalé |
| 6 | Sauvegarde/restauration Postgres | Perte de données de démo sans filet | 6 |
| 7 | Indices DB manquants + audit N+1 + Lighthouse | Lenteurs perçues pendant la démo | 4 |
| 8 | Test de charge léger (locust) | Endpoint anormalement lent non détecté avant la démo | 5 |
| 9 | Cohérence `.env`/`.env.example` | - déjà vérifié clean, aucune action | 7 |
| 10 | Parcours clavier complet + lecteur d'écran | Compte rendu comme "accessible" sans jamais avoir été testé au clavier de bout en bout | 8 |
| 11 | Hook pre-push (tests + gitleaks + pip-audit) | Régression silencieuse sur tout ce qui précède | 9 (readiness) |
| 12 | Petits durcissements (bcrypt rounds explicites, format `photo_base64`, logging stdlib) | Marginal, regroupés pour éviter le bruit de chantiers séparés | 9 |
| 13 | Révocation JWT au logout | Token volé/partagé reste valide jusqu'à 7j/24h après déconnexion, aucune route serveur ne l'invalide | Conflit signalé (corrigé) |

## 2. Détail par checkpoint

### Checkpoint 1 - Idempotence : verrouillage des décréments de stock

**Constat exact** (`main.py:314-350` et `:396-432`) : `create_order` lit
`box.quantite_dispo`, vérifie `< 1`, puis décrémente - sans verrou. Deux
requêtes concurrentes sur le dernier exemplaire peuvent toutes les deux
passer la vérification avant que l'une des deux ne commite. Même défaut
identique sur `create_community_order` (`quantite_dispo` du repas).
Aujourd'hui : **zéro test de concurrence n'existe** dans `tests/`.

**Fix proposé** : verrou pessimiste au niveau ligne via
`db.query(Box).filter(Box.id == order.box_id).with_for_update().first()`
(équivalent `SELECT ... FOR UPDATE` de Postgres - npackage natif
SQLAlchemy, pas de dépendance nouvelle). Idem sur `CommunityMeal` dans
`create_community_order`. La transaction qui perd la course attend le
verrou puis relit une quantité déjà décrémentée à 0 → échoue proprement
avec le 400 existant, au lieu de survendre.

**Test TDD** : un test qui lance deux requêtes `POST /orders/` en parallèle
(via `ThreadPoolExecutor`, chacune avec sa propre session DB) sur un panier
à `quantite_dispo=1`, et vérifie qu'une seule réussit (201) et l'autre
échoue proprement (400), jamais les deux à 201 et jamais `quantite_dispo`
négatif en base après coup. Répété pour `community-orders`.

**Contrainte spécifique confirmée : ce test doit tourner contre le vrai
Postgres, pas la base de test SQLite en mémoire.** `SELECT ... FOR UPDATE`
n'a pas de verrouillage ligne fiable sous SQLite (le driver sérialise déjà
tout l'accès via un verrou fichier global) - un test vert sous SQLite ne
prouverait rien sur le comportement réel. Deux threads qui partagent une
seule connexion/transaction SQLite ne peuvent de toute façon pas
matérialiser une vraie race condition entre deux sessions indépendantes.

Le test de concurrence vit dans un fichier séparé,
`tests/test_order_concurrency.py`, avec sa **propre fixture** (pas la
fixture `client` partagée par le reste de la suite) :
- `create_engine(os.environ["DATABASE_URL"])` - pointe explicitement sur le
  conteneur Docker Postgres local existant (`soutrafood-postgres-1`, port
  5436 déjà utilisé par tout le projet), pas une base fraîche.
- La fixture crée un store + un box isolé au nom explicite
  (`"TEST-CONCURRENCE-NE-PAS-UTILISER"`) juste avant le test, et les
  supprime (box, store, et toute commande créée pendant le test) dans un
  bloc `finally`/teardown, que le test réussisse ou échoue - pour ne jamais
  laisser de résidu dans les données de démo (même défaut que celui purgé
  au chantier précédent avec les artefacts Playwright).
- Le reste de la suite (58+ tests existants) continue de tourner sur
  SQLite en mémoire - pas de migration de la suite complète vers Postgres,
  seul ce test précis a besoin du vrai moteur de verrouillage.

### Checkpoint 2 - Pagination + rate limiting étendu

**Pagination** : ajouter `skip: int = 0, limit: int = Query(50, le=200)` en
paramètres de requête sur `GET /boxes/`, `GET /stores/`, `GET /orders/me`,
`GET /stores/me/orders/`, `GET /community-meals/` - `Query` est déjà fourni
par FastAPI, aucune dépendance nouvelle. Défaut à 50 pour ne rien casser
côté frontend (qui ne passera pas encore ces paramètres - c'est un plafond
de sécurité, pas une pagination UI dans ce chantier).

**Rate limiting étendu** : `@limiter.limit("20/minute")` sur
`POST /orders/` et `POST /community-orders/` - seuil plus généreux que les
routes d'auth (5/minute) puisqu'un usage normal peut légitimement réserver
plusieurs paniers d'affilée, mais borne le spam automatisé.

**Tests TDD** : un test par route de liste vérifiant que `limit` est
respecté (créer 3 objets, demander `limit=2`, recevoir 2) ; un test par
route de réservation vérifiant le 429 au-delà du seuil (pattern identique à
`tests/test_rate_limiting.py` existant, réutilisé).

### Checkpoint 3 - Bornes serveur sur champs numériques et texte

**Constat exact** (`schemas.py`) :
- `BoxCreate.quantite_dispo` a `le=200` mais **aucun `ge=0`** → une valeur
  négative passe la validation Pydantic aujourd'hui.
- `BoxCreate.prix_original`/`prix_reduit` sont de simples `int` sans borne
  → un prix négatif est accepté.
- `CommunityMealCreate.quantite_dispo` n'a **aucune** contrainte `Field`
  (ni `le`, ni `ge`) - protection encore plus faible que `BoxCreate`.
- Champs texte (`titre`, `adresse`, `description`, `zone`,
  `heure_recuperation`, `nom_complet`) n'ont aucun `max_length` côté
  serveur - seule la validation HTML5 côté frontend limite la saisie, donc
  un appel direct à l'API contourne tout.

**Fix proposé** : ajouter `Field(..., ge=0, le=200)` sur les deux
`quantite_dispo` (Box et CommunityMeal), `Field(..., ge=0)` sur les deux
champs prix, et des `max_length` raisonnables sur les champs texte (alignés
sur les `maxLength` déjà posés côté frontend dans les formulaires
correspondants, pour rester cohérent plutôt qu'arbitraire).

**Tests TDD** : un test par contrainte ajoutée, envoyant la valeur
invalide en direct à l'API (contournant le frontend) et vérifiant le 422 -
c'est exactement le scénario "payload limite" demandé (y compris un test
avec emoji/unicode dans `titre`, qui doit être accepté tant qu'il respecte
la longueur, pour confirmer qu'on ne bloque pas l'unicode par accident).

### Checkpoint 4 - Résilience réseau frontend

**Constat exact** (`frontend-mockup/src/lib/api.js:16-37`) : `apiFetch`
enveloppe les réponses HTTP en erreur (`!res.ok`) dans une `ApiError` avec
`.detail`, mais si `fetch()` lui-même échoue (backend éteint,
`TypeError: Failed to fetch`), l'erreur brute remonte sans `.detail`. Les
écrans qui font `.catch((e) => setError(e.detail || 'message par
défaut'))` (ex. `ProfileScreen.jsx:30`) fonctionnent **par accident**
(`undefined` déclenche le fallback) plutôt que par une gestion explicite -
fragile si un écran fait `.catch((e) => console.error(e))` sans fallback.

**Fix proposé** : `apiFetch` catch explicitement l'échec réseau et le
normalise en `ApiError(0, "Impossible de contacter le serveur. Vérifiez
votre connexion.")` - un seul point de normalisation au lieu de compter sur
un comportement accidentel dans chaque écran appelant.

**Test TDD** : un test qui mocke `fetch` pour qu'il rejette (simulateur de
backend coupé), vérifie que `apiFetch` lève une `ApiError` avec ce message,
et un test Playwright manuel (pas automatisé, juste vérifié une fois) qui
coupe réellement le backend en cours de session et confirme visuellement
qu'un message d'erreur clair s'affiche sur Home/Voisins/Dashboard au lieu
d'un écran blanc ou d'un spinner infini.

### Checkpoint 5 - En-têtes de sécurité sur le serveur qui sert le frontend

**Constat exact** : `frontend-mockup/package.json` ne propose que `vite
preview` pour servir le build de production localement - aucune config
n'ajoute d'en-têtes. Les en-têtes ajoutés au chantier précédent sur
`main.py` ne s'appliquent qu'aux réponses JSON de l'API.

**Fix proposé** : configurer les mêmes en-têtes (X-Content-Type-Options,
Referrer-Policy, Permissions-Policy, CSP adaptée au HTML - `default-src
'self'` pour rester cohérent avec l'API) directement sur le serveur de
preview, via l'option native Vite `preview.headers` dans
`vite.config.js` (fonctionnalité déjà fournie par le framework, pas de
dépendance nouvelle).

**Test** : vérification manuelle (`curl -I` sur `vite preview`) confirmant
la présence des 5 en-têtes - pas un test automatisé, c'est une
configuration statique sans logique à couvrir par TDD.

### Checkpoint 6 - Sauvegarde/restauration Postgres

**Constat** : aucune procédure de sauvegarde n'existe aujourd'hui, malgré
la règle 3-2-1-1-0 de `10-security-checklist.md` (même très en-deçà de ce
niveau, un `pg_dump` de base est absent).

**Livrable** : un script `scripts/backup_db.sh` (`pg_dump` vers un fichier
horodaté) et `scripts/restore_db.sh` (`pg_restore` ou `psql < dump`,
au choix selon le format retenu), plus une procédure documentée dans
`DETTE.md` ou un nouveau `RUNBOOK.md` court. **Test réel** : exécuter
`backup_db.sh`, tronquer une table de test, exécuter `restore_db.sh`,
vérifier via `psql` que les données sont revenues à l'identique - documenté
comme preuve, pas seulement affirmé.

### Checkpoint 7 - Indices DB manquants, audit N+1, Lighthouse

**Constat exact** (`models.py`) : `Order.user_id`, `Order.box_id`,
`CommunityMeal.user_id`, `CommunityOrder.user_id`, `CommunityOrder.meal_id`
et `Store.telephone_gerant` (utilisé par `store_login`) n'ont **pas**
`index=True`, contrairement à `User.telephone` qui l'a déjà. Postgres
n'indexe pas automatiquement les clés étrangères contrairement à la clé
primaire.

**Audit N+1 - vérifié empiriquement, pas seulement par lecture** : un
script (`check_n1.py`, scratch, exécuté pendant ce cadrage) a seedé 1
store, 3 boxes et des commandes réparties dessus, activé un listener
SQLAlchemy `before_cursor_execute` pour compter les requêtes SQL
réellement émises, puis appelé `GET /orders/me` et
`GET /stores/me/orders/` via `TestClient`. Mesuré une première fois
pendant le cadrage (avant le Checkpoint 13) : 2 requêtes par endpoint (1
pour résoudre l'identité via le token, 1 pour la liste). **Remesuré après
le Checkpoint 13** (révocation JWT), qui a ajouté une vérification
`RevokedToken` dans `_decode_token` - chiffre mis à jour : **3 requêtes
SQL constantes par endpoint** (1 vérification de révocation, 1 résolution
de l'identité, 1 liste elle-même - `JOIN` déjà intégré côté
`get_my_store_orders`), confirmé identique avec 8 puis 18 commandes en
base. Explication de la stabilité : `OrderResponse` n'expose que des
champs scalaires (`id`, `user_id`, `box_id`, `date_commande`, `statut`,
`code_validation`, `note`) - aucune relation SQLAlchemy paresseuse (`.box`,
`.user`) n'est jamais accédée pendant la sérialisation Pydantic, donc
aucun N+1 n'est possible sur ces deux routes avec le schéma actuel. Rien à
corriger ; ce constat empirique remplace la relecture de code comme
preuve, et a été revérifié après coup plutôt que laissé obsolète suite au
Checkpoint 13.

**Fix proposé** : ajouter `index=True` aux colonnes citées dans
`models.py` (effet immédiat sur une base fraîche via `create_all()`) **et**
exécuter une fois manuellement les `CREATE INDEX` correspondants sur la
base Postgres locale existante, puisque `create_all()` ne modifie jamais
les tables déjà créées. Documenté comme opération manuelle ponctuelle, pas
une migration Alembic (cohérent avec la décision de ne pas introduire
Alembic dans ce plan).

**Lighthouse** : lancer `vite build` + `vite preview`, exécuter Lighthouse
(CLI ou Chrome DevTools) contre le build de production servi en local,
consigner le score chiffré (LCP/INP/CLS) dans le résumé de ce checkpoint -
pas une impression qualitative.

### Checkpoint 8 - Test de charge léger avec `locust`

**Objectif** : attraper un problème évident (endpoint anormalement lent,
pool de connexions DB mal configuré), pas une campagne à l'échelle
production. Un fichier `locustfile.py` minimal simulant ~20-50 utilisateurs
virtuels qui consultent `GET /boxes/` et réservent (`POST /orders/`),
exécuté quelques minutes en local contre l'API réelle. Résultat attendu :
un rapport de latences (pas un test automatisé dans la suite pytest - un
outil de diagnostic ponctuel, exécuté et son résultat consigné dans le
résumé du chantier).

### Checkpoint 9 - Cohérence `.env`/`.env.example`

**Déjà vérifié pendant ce cadrage** : les 6 variables de `.env` et
`.env.example` correspondent exactement (`POSTGRES_USER`,
`POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `CORS_ORIGINS`,
`SECRET_KEY`). Aucun écart, aucune action nécessaire - consigné pour que le
point 7 de la demande initiale ait une réponse explicite plutôt qu'un
silence.

### Checkpoint 10 - Parcours clavier complet + lecteur d'écran

**Portée** : Tab à travers le flux complet de réservation (Home → carte
panier → confirmation → code de retrait) et de création de panier
partenaire (StoreDashboard → formulaire → soumission), pas seulement les
modales déjà couvertes par l'audit `/impeccable critique` précédent. Test
manuel avec VoiceOver ou NVDA (selon la machine disponible) sur le flux de
réservation uniquement (le plus critique), maintenant que l'app tourne sur
de vraies données. Livrable : une liste de blocages trouvés (s'il y en a),
pas un rapport "tout va bien" non vérifié.

### Checkpoint 11 - Hook `pre-push` (tests + gitleaks + pip-audit)

Un script shell (`.git/hooks/pre-push` ou `scripts/pre-push-checks.sh`
invoqué par le hook) qui exécute `pytest`, `gitleaks protect`, et
`pip-audit`, bloque le push si l'un des trois échoue. Complète le hook
`pre-commit` (gitleaks seul) déjà en place - le pre-push est le bon endroit
pour la suite de tests complète, trop lente pour tourner à chaque commit.

### Checkpoint 12 - Petits durcissements groupés

- `pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")` →
  ajouter `bcrypt__rounds=12` explicite au lieu de compter sur le défaut
  de la librairie (le défaut est déjà 12 aujourd'hui, ceci fige la valeur
  contre un changement de défaut futur de `passlib`).
- Validation minimale de format sur `photo_base64` (préfixe
  `data:image/` attendu) en plus de la limite de taille déjà en place -
  coût quasi nul, ferme la porte à un champ détourné pour stocker du texte
  arbitraire.
- Logging stdlib minimal sur `main.py` (config `logging` basique,
  remplace l'absence totale de trace applicative) - pas Sentry (hors
  scope local, déjà dans `DETTE.md`), juste de quoi déboguer pendant la
  démo si quelque chose échoue silencieusement côté serveur.
### Checkpoint 13 - Révocation JWT au logout

**Constat exact** : `handleClientLogout`/`handleStoreLogout`
(`App.jsx:61-64` et `:71-74`) vident uniquement le `localStorage` - aucun
appel au serveur. Un token JWT volé (ou simplement partagé par erreur)
reste valide jusqu'à expiration naturelle (7j/24h) même après que
l'utilisateur clique sur "Déconnexion". C'est le vrai trou derrière le
conflit JWT-vs-session signalé en section 0bis - fermé ici sans réécrire
toute l'authentification.

**Fix backend** :
- `create_access_token` ajoute un `jti` (identifiant unique du token,
  `secrets.token_hex(16)`) dans le payload JWT, en plus de `sub`/`type`/
  `exp` existants.
- Nouvelle table `RevokedToken` (`models.py`) : `id`, `jti` (indexé,
  unique), `expire_at` (copie de l'`exp` du token révoqué, pour permettre
  une purge future des lignes obsolètes - pas construite dans ce
  checkpoint, YAGNI tant que le volume reste faible). Table neuve → créée
  automatiquement par `Base.metadata.create_all()`, pas besoin de DDL
  manuel contrairement aux index du Checkpoint 7.
- `_decode_token` (le point unique déjà utilisé par `get_current_user` ET
  `get_current_store` - DRY) prend `db: Session` en paramètre
  supplémentaire, et après un décodage réussi, vérifie que `jti` n'est pas
  dans `revoked_tokens` ; si présent → 401 "Token révoqué".
- Nouvelle route `POST /logout/` : accepte n'importe quel token valide
  (user ou store, via `bearer_scheme` + `_decode_token` directement, pas
  `get_current_user`/`get_current_store` qui forceraient un type précis),
  insère son `jti`/`exp` dans `revoked_tokens`, renvoie 204. Une seule
  route pour les deux types de compte plutôt que dupliquer
  `/stores/logout/` - le logout n'a pas besoin de savoir de quel type de
  compte vient le token, juste de le révoquer.

**Fix frontend** : `api/auth.js` gagne `logoutUser(token)`/
`logoutStore(token)` (appel `POST /logout/`). `handleClientLogout`/
`handleStoreLogout` dans `App.jsx` appellent la fonction correspondante
**avant** de vider le `localStorage`, en best-effort (`.catch(() => {})` -
si le serveur est injoignable, la déconnexion locale doit quand même
réussir, l'utilisateur ne doit jamais rester bloqué "connecté" à l'écran
faute de réseau).

**Tests TDD** :
- Login → `GET /users/me` (200) → `POST /logout/` (204) → `GET /users/me`
  avec le même token (401 "Token révoqué"). Idem côté store.
- Deux logins distincts (deux tokens différents pour le même compte ou des
  comptes différents) → révoquer le token A → confirmer que le token B
  fonctionne toujours normalement (la révocation est scopée au token, pas
  un "déconnecter partout").
- Un token jamais révoqué continue de fonctionner comme avant (test de
  non-régression sur les routes existantes).

**Documentation** : une fois ce checkpoint fait, `DECISIONS.md` reçoit une
entrée "JWT conservé, révocation ajoutée au logout" - le choix final, pas
le conflit brut de la section 0bis.

## 3. Hors périmètre de ce plan (reste en dette, déjà tracké)

- Migrations Alembic (`DETTE.md` - sécurité).
- MFA/2FA (`DETTE.md` - sécurité).
- Refresh token JWT / migration vers sessions serveur (`DETTE.md` +
  `DECISIONS.md` après ce plan).
- CI cloud (GitHub Actions) - le hook pre-push local (Checkpoint 11) est le
  choix retenu pour ce périmètre, pas un remplacement complet.
- Conformité RGPD/ARTCI réelle, déclaration CPD - déjà explicitement non
  conforme et affiché comme tel (`DETTE.md` - légal).
- Sentry/suivi d'erreurs centralisé - logging stdlib local suffit pour une
  démo (Checkpoint 12), Sentry reste `DETTE.md`.
- `sitemap.xml`, schema.org par panier individuel - bloqués par l'absence
  de routeur, déjà documenté (`ARCHITECTURE_FRONTEND.md §6`).
- Paiement réel, hébergement - explicitement hors périmètre par consigne
  initiale de l'utilisateur.

## 4. Ordre d'exécution - un commit par checkpoint terminé

Même règle git que les chantiers précédents : pas un commit géant final,
un commit par checkpoint, message clair.

1. Checkpoint 1 (idempotence) - le plus risqué, en premier.
2. Checkpoint 3 (bornes numériques/texte) - rapide, prépare le terrain pour
   les tests de charge (checkpoint 8) qui doivent taper une API déjà
   cohérente.
3. Checkpoint 2 (pagination + rate limiting étendu).
4. Checkpoint 4 (résilience réseau frontend).
5. Checkpoint 5 (en-têtes HTTP frontend).
6. Checkpoint 7 (indices DB + Lighthouse - le Lighthouse se fait après que
   tout le reste du backend soit stable, pour un score représentatif).
7. Checkpoint 6 (sauvegarde/restauration).
8. Checkpoint 8 (test de charge locust - dernier test dynamique, une fois
   que 1-7 ont changé le comportement de l'API).
9. Checkpoint 10 (accessibilité clavier/lecteur d'écran - dernière passe,
   sur l'app dans son état final de ce plan).
10. Checkpoint 13 (révocation JWT au logout) - juste avant le verrouillage
    final, comme demandé, puisqu'il touche encore à une vraie logique
    serveur (auth) qu'on veut avoir testée avant de figer le hook pre-push.
11. Checkpoint 11 (hook pre-push - verrouille tout ce qui précède,
    Checkpoint 13 inclus, contre une régression future).
12. Checkpoint 12 (petits durcissements groupés) + Checkpoint 9 (déjà
    vérifié, juste consigné) - en clôture.

Résumé compact après chaque checkpoint, comme pour les chantiers
précédents - pas seulement en fin de plan.

## Prochaine étape

Plan écrit, en attente de ta revue. Aucune implémentation ne démarre avant
validation explicite de ce document (ou de ses ajustements).
