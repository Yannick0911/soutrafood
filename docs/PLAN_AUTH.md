# Plan — Authentification JWT SoutraFood (Phase 2)

## Statut d'avancement

**Feu vert donné. Les 4 points de contrôle (A, B, C, D) sont terminés — 58 tests en vert, testés manuellement contre l'API réelle.** En attente de la revue finale de l'utilisateur avant clôture de la Phase 2.

- **Point A — Infrastructure : TERMINÉ, validé.** Base locale recréée (`docker compose down -v` + `up`), colonne `stores.mot_de_passe_hash` vérifiée empiriquement (`\d stores`), `SECRET_KEY` générée via `secrets.token_hex(32)` et présente uniquement dans `.env` local (`git status` confirmé propre).
- **Point B — Cœur d'authentification : TERMINÉ, validé.** `StoreCreate.mot_de_passe` (section 2.3bis, résolu en cours de route — voir note ci-dessous), `create_access_token`, `get_current_user`, `get_current_store`, `POST /login/` (retourne désormais un token), `POST /stores/login/` (nouveau). 19 tests en vert (`tests/test_stores_create.py`, `tests/test_auth_dependencies.py`, `tests/test_login.py`), sortie complète montrée à l'utilisateur.
  - **Gap comblé après revue** : la section 4 regroupait "401 token invalide/expiré" en un seul cas ; seul "expiré" avait un test dédié. Ajout de 4 tests explicites : `test_get_current_{user,store}_rejects_malformed_token` (chaîne quelconque, pas un JWT) et `test_get_current_{user,store}_rejects_tampered_signature` (JWT valide signé avec une autre clé). **Preuve écrite, pas supposition** : les 4 sont passés en vert dès la première exécution — `except jwt.PyJWTError` (main.py, `_decode_token`) couvre bien `DecodeError` (malformé) et `InvalidSignatureError` (signature falsifiée), toutes deux sous-classes de `PyJWTError`. Aucun code changé, sortie brute conservée dans la conversation.
- **Point C — Migration des 16 routes : TERMINÉ, validé.** Les 16 routes migrées selon la classification (section 3) : `BoxCreate.store_id`, `OrderCreate.user_id` et `CommunityOrderCreate.user_id` supprimés des schémas d'entrée (dérivés du token, plus jamais acceptés du client) ; `POST /boxes/`, `POST /orders/`, `POST /community-meals/` (bascule du `user_id: int = Query(...)` vers `Depends(get_current_user)`), `POST /community-orders/` protégés + identité imposée par le token ; `PUT`/`DELETE /boxes/{id}`, `POST /orders/{id}/rate`, `DELETE /community-meals/{id}` protégés + vérification de propriété (403 si non-propriétaire) ; `GET /users/` → `GET /users/me`, `GET /orders/` → `GET /orders/me`.
  - **57 tests en vert, comptage exact par fichier** : `test_auth_dependencies.py`(12) + `test_boxes_auth.py`(10) + `test_community_auth.py`(10) + `test_login.py`(6) + `test_orders_auth.py`(10) + `test_public_routes.py`(4) + `test_stores_create.py`(1) + `test_users_me.py`(4) = 57. Liste brute complète et sortie `pytest -v` montrées à l'utilisateur (pas un résumé par catégorie).
  - **Garanties vérifiées explicitement, par nom de test, après demande de preuve** : anti-usurpation couvert par 4 tests (`test_boxes_auth.py::test_create_box_ignores_injected_store_id`, `test_orders_auth.py::test_create_order_ignores_injected_user_id`, `test_community_auth.py::test_create_community_meal_ignores_injected_user_id`, `test_community_auth.py::test_create_community_order_ignores_injected_user_id_for_self_reservation_check`) ; les 4 routes publiques `200` sans token couvertes par `test_public_routes.py` (`test_root_is_public`, `test_list_stores_is_public`, `test_list_boxes_is_public`, `test_list_community_meals_is_public`).
- **Point D — Impact frontend : TERMINÉ, validé.** `static/config.js` : ajout de `authHeaders(tokenKey)`. `index.html` : `POST /login/` stocke `soutrafood_token` ; enchaînement inscription → connexion automatique implémenté (`POST /users/` puis `POST /login/`), avec message explicite ("compte créé, connexion automatique a échoué, connectez-vous manuellement") et **pas de retry automatique** si l'enchaînement échoue ; 3 appels protégés migrés (`POST /orders/`, `POST /community-meals/`, `POST /community-orders/`). `business.html` : écran de connexion Store ajouté (`POST /stores/login/`), `STORE_ID = 1` codé en dur supprimé au profit de `soutrafood_store_id`, bouton déconnexion ajouté, 3 appels d'écriture (`POST`/`PUT`/`DELETE /boxes/`) migrés. `profile.html` : `GET /users/` → `GET /users/me`, `GET /orders/` → `GET /orders/me`, déconnexion efface aussi `soutrafood_token`.
  - **Gap trouvé par rapport à la section 5 du plan (non anticipé, corrigé)** : la section 5 ne listait pour `profile.html` que la migration de `DELETE /community-meals/{id}`. En lisant le fichier réel, **deux autres appels protégés existaient et étaient absents de cette liste** : `rateOrder` (`POST /orders/{id}/rate`, ligne ~576) et un second formulaire de création de plat communautaire propre à `profile.html` (`POST /community-meals/`, ligne ~382, dupliqué de celui d'`index.html`). Les deux auraient silencieusement renvoyé `401` une fois le point C en place si non corrigés. Migrés vers `Authorization` comme les autres.
  - **Bug pré-existant découvert en test manuel réel (hors périmètre auth), corrigé avec TDD — comportement revu après revue utilisateur** : `DELETE /community-meals/{id}` plantait en `500` (`IntegrityError`, `NOT NULL constraint` sur `community_orders.meal_id`) dès qu'un plat avait déjà au moins une réservation — `CommunityMeal.orders` n'avait pas de cascade, SQLAlchemy tentait de mettre `meal_id` à `NULL` sur les réservations orphelines au lieu de les supprimer. Reproduit d'abord isolément sous SQLite (donc bien pré-existant, sans rapport avec Postgres ni avec la migration JWT).
    - **Premier correctif rejeté en revue** : `cascade="all, delete-orphan"` sur `CommunityMeal.orders` faisait passer le test à `200`, mais supprimait silencieusement la réservation existante — un utilisateur aurait perdu sa réservation sans le savoir. Rejeté et retiré (retour à l'état par défaut, sans cascade).
    - **Décision produit retenue** : bloquer la suppression (`409 Conflict`) tant que des réservations existent, plutôt que les supprimer en cascade. Raison : **une réservation ne doit jamais disparaître silencieusement** — le cuisinier doit d'abord traiter ses réservations en cours (aucun mécanisme d'annulation n'existe à ce jour ; laisser le plat en l'état, hors périmètre de cette phase) avant de pouvoir retirer l'annonce.
    - **TDD** : `tests/test_community_auth.py::test_delete_community_meal_with_existing_reservation_returns_409` — RED confirmé après retrait de la cascade (retombe sur l'`IntegrityError` `500` d'origine), GREEN après ajout d'une vérification explicite dans `delete_community_meal` (`main.py`) : compte les `CommunityOrder` liés au `meal_id` avant suppression, `409` + message `"Impossible de supprimer un repas avec des réservations actives"` si au moins une existe. `test_delete_community_meal_allows_owner_user` (sans réservation) confirme l'absence de régression sur le cas simple (`200`).
    - **Revérifié contre le serveur réel** : `DELETE` d'un plat réservé → `409` (pas `500`, pas `200`) ; un second `DELETE` sur le même plat redonne `409` (pas `404`) — la réservation et le plat n'ont pas disparu ; `DELETE` d'un plat sans réservation → `200` inchangé.
  - **Test manuel contre l'API réelle** (uvicorn + Postgres Docker local, pas seulement `pytest`) : chaque appel `fetch()` des 3 pages a été rejoué via `curl` en reproduisant exactement la requête que le JS construit (mêmes méthodes, en-têtes, corps) — inscription + auto-login, `GET /users/me`, inscription/connexion Store, création/édition de panier sans `store_id` dans le corps, commande, notation, création/réservation/suppression de plat communautaire (y compris le cas du bug ci-dessus), blocage de l'auto-réservation, 4 routes publiques toujours `200` sans token, CORS revérifié (origine autorisée reçoit l'en-tête, origine inconnue non). Les 3 pages servies statiquement (`http://127.0.0.1:8090`) répondent `200` et chargent `static/config.js`. Les 3 blocs `<script>` inline ont été syntaxiquement validés avec `node --check` (aucune erreur).
  - **Limite assumée et signalée** : aucun navigateur réel n'était disponible dans cet environnement pour cliquer effectivement dans l'interface. La vérification ci-dessus prouve que chaque requête réseau que le JS émet fonctionne bout-en-bout contre l'API réelle, mais ne peut pas détecter un bug purement DOM (mauvais `id` d'élément, affichage cassé) qui n'apparaîtrait qu'au rendu navigateur — à confirmer par l'utilisateur en ouvrant les pages lui-même si un doute subsiste.

**Point résolu en cours de route (avant B)** : `Store.mot_de_passe_hash` étant `NOT NULL` (point A), `StoreCreate`/`POST /stores/` devaient être mis à jour pour accepter un mot de passe à la création — tranché **dans le périmètre** (conséquence nécessaire du login Store, distincte du gap de légitimité déjà signalé en section 3/6). Détail complet en section 2.3bis.

> Pas de TDD ni de code au-delà d'un point de contrôle sans revue explicite de l'utilisateur.

**Reconstruction post-`/clear` :** ce document compile les décisions validées dans une conversation dont le contexte a été perdu par un `/clear` (deuxième perte de contexte non écrit après un premier redémarrage d'IDE — voir section 0 et la note de fin de document sur le changement de process). Chaque section a été revérifiée contre l'état réel du dépôt avant compilation ; les écarts trouvés sont signalés explicitement en section 7, pas absorbés en silence.

Référence permanente : [AUDIT_SOUTRAFOOD.md](AUDIT_SOUTRAFOOD.md) — le plan précédent, [PLAN_FONDATIONS.md](PLAN_FONDATIONS.md) (Phase 1, terminée et validée), a déjà mis en place `.env`/Docker/Postgres local, CORS piloté par variable d'environnement, et `static/config.js`. Cette Phase 2 part de cet état déjà en place (vérifié section 7).

---

## 0. Cadrage méthodologique (brainstorm)

### Bibliothèque JWT (validé)
**PyJWT 2.13.0**, plutôt que `python-jose` (plus ancien, couche d'abstraction crypto supplémentaire inutile pour ce besoin). Vérifié actif sur pypi.org. Confirmé conforme à la documentation officielle FastAPI actuelle (`fastapi.tiangolo.com/tutorial/security/oauth2-jwt/`), qui recommande désormais PyJWT plutôt que `python-jose`.

### Compte partenaire — deux approches évaluées, Approche 1 retenue
- **Approche 1 (retenue) : deux identités, deux guards.** `Store` reçoit ses propres identifiants : réutilisation de `telephone_gerant` (déjà présent sur le modèle, actuellement non exploité comme login — vérifié section 7) comme identifiant de connexion, ajout d'une seule colonne `mot_de_passe_hash` sur `Store`, endpoint `POST /stores/login/` séparé de `POST /login/`, dépendance FastAPI `get_current_store` distincte de `get_current_user`.
- Payload JWT : `{"sub": <id>, "type": "user"|"store", "exp": ...}`. Le claim `type` lève l'ambiguïté entre un `User.id` et un `Store.id` qui peuvent coïncider numériquement (ex. `User.id=1` et `Store.id=1` existent tous les deux, un token sans claim `type` ne permettrait pas de distinguer les deux).
- **Approche 2 (rejetée) : rôle unifié sur `User`.** Ajouter un champ `role`/`is_store` sur `User` polluerait la table avec des champs qui n'ont de sens que pour les comptes partenaires (pas de `telephone_gerant`, pas de paniers associés, etc.) — rejetée pour ne pas mélanger deux entités métier distinctes dans un seul modèle.

### Alignement avec la Phase 1
Le protocole bcrypt (coût ≥ 12, `CryptContext(schemes=["bcrypt"])`) et la gestion `.env`/CORS mis en place en Phase 1 restent inchangés — cette phase ajoute un mécanisme de jeton par-dessus l'authentification par mot de passe existante, elle ne la remplace pas.

---

## 1. Vue d'ensemble des fichiers touchés

| Fichier | Action |
|---|---|
| `requirements.txt` | Modifié — ajout de `PyJWT`, `pytest`, `httpx` |
| `.env` local (non commité) | Modifié — ajout de `SECRET_KEY` (générée aléatoirement, jamais dans `.env.example`) |
| `models.py` | Modifié — ajout de `Store.mot_de_passe_hash` |
| Postgres local (Docker) | **Recréé** — `create_all()` ne modifie jamais une table déjà existante ; la base créée en Phase 1 doit être réinitialisée après l'ajout de la colonne (détail section 2.2bis) |
| `schemas.py` | Modifié — ajout d'un schéma de login Store (`StoreLogin`), ajout `UserMe`/`OrderResponse` scopés si besoin de schéma dédié à `/me` |
| `main.py` | Modifié — génération/validation JWT, `get_current_user`, `get_current_store`, changements de route par catégorie (section 3), suppression de `GET /users/` et `GET /orders/` au profit de `GET /users/me` et `GET /orders/me`, ajout de `POST /stores/login/` |
| `tests/` (nouveau dossier) | Créé — suite pytest + httpx, matrice section 4 |
| `static/config.js` | Modifié — ajout d'un helper `authHeaders(tokenKey)` |
| `index.html` | Modifié — stockage `soutrafood_token`, enchaînement inscription → connexion automatique, 4 appels protégés migrés vers `Authorization` |
| `business.html` | Modifié — écran de connexion Store, stockage `soutrafood_store_token`/`soutrafood_store_id` (remplace `STORE_ID = 1` codé en dur), bouton déconnexion, 3 appels d'écriture migrés vers `Authorization` |
| `profile.html` | Modifié — `GET /users/` → `GET /users/me`, `GET /orders/` → `GET /orders/me`, `DELETE /community-meals/{id}` migré vers `Authorization` |

Aucun changement de `database.py` (Phase 1 déjà conforme aux besoins de cette phase).

---

## 2. Détail par composant

### 2.1 `requirements.txt`
Ajout de trois lignes aux 8 dépendances déjà pinées par la Phase 1, versions confirmées après installation réelle dans le venv (pas des valeurs supposées) :
```
PyJWT==2.13.0
pytest==9.1.1
httpx==0.28.1
```
`httpx` est nécessaire car `fastapi.testclient.TestClient` s'appuie dessus depuis l'abandon de `requests` par Starlette.

### 2.2 `models.py` — `Store.mot_de_passe_hash`
Une seule colonne ajoutée à la classe `Store` existante (models.py:29-40) :
```python
mot_de_passe_hash: Mapped[str] = mapped_column(String)
```
`telephone_gerant` (déjà présent, actuellement jamais utilisé comme identifiant de connexion — vérifié section 7) devient l'identifiant de `POST /stores/login/`.

### 2.2bis Recréation de la base locale (point résolu, ajouté après revue)

**Problème identifié** : `Base.metadata.create_all(bind=engine)` (main.py:21, hérité tel quel de la Phase 1) ne fait que créer les tables qui n'existent pas encore — il ne modifie **jamais** le schéma d'une table déjà existante. Or `Store` a été créée dans le Postgres local dès la Phase 1 (6 tables confirmées via `\dt`, voir PLAN_FONDATIONS.md §8). Ajouter `mot_de_passe_hash` au modèle `Store` ne fera donc **pas** apparaître la colonne dans la base réelle tel quel — `create_all()` verrait la table `stores` déjà présente et ne toucherait à rien.

**Solution retenue** : comme la base locale ne contient que des données de test (aucune donnée réelle à préserver), la solution la plus simple est de **recréer entièrement la base locale** plutôt que d'écrire une migration Alembic pour une seule colonne sur un projet sans outil de migration existant (pas de sur-ingénierie pour ce besoin ponctuel — si des migrations incrémentales deviennent nécessaires plus tard, ce sera un choix d'outillage à part entière, pas improvisé ici).

Deux options équivalentes, la première préférée car elle repart d'un état garanti propre :
1. `docker compose down -v` (supprime le volume nommé `soutrafood_pgdata`, donc toutes les données) puis `docker compose up -d` — le conteneur redémarre avec une base vide, `Base.metadata.create_all()` recrée les 6 tables au prochain démarrage de `main.py`, cette fois avec `mot_de_passe_hash` sur `stores`.
2. Alternative sans redémarrer le conteneur : `DROP TABLE` sur les 6 tables (ou `DROP SCHEMA public CASCADE; CREATE SCHEMA public;`) via `psql`, puis relancer `main.py` pour déclencher `create_all()`.

**Vérification empirique obligatoire après exécution** (ne pas supposer que ça a fonctionné, même protocole que la Phase 1 pour les 6 tables initiales) :
```bash
docker exec soutrafood-postgres-1 psql -U soutrafood -d soutrafood -c '\d stores'
```
Confirmer explicitement que la colonne `mot_de_passe_hash` apparaît dans la sortie, avant de considérer cette étape terminée. Cette vérification sera exécutée et sa sortie brute montrée au moment de l'implémentation (pas anticipée ici, puisqu'aucun code n'a encore été modifié).

### 2.3 `schemas.py` — schéma de login Store
Un schéma dédié, symétrique à `UserLogin` (aujourd'hui définie directement dans `main.py:50-52`, pas dans `schemas.py`) :
```python
class StoreLogin(BaseModel):
    telephone_gerant: str
    mot_de_passe: str
```
Pas de nouveau schéma de réponse pour `/users/me` ou `/orders/me` : `UserResponse` et `OrderResponse` existants suffisent déjà (ce sont des routes qui changent de portée d'accès, pas de forme de réponse).

### 2.3bis `StoreCreate.mot_de_passe` (point résolu, ajouté après revue)

**Problème identifié en revue** : `Store.mot_de_passe_hash` est désormais `NOT NULL` (section 2.2), mais `StoreCreate`/`POST /stores/` n'ont jamais été mis à jour pour accepter un mot de passe en entrée. Tel quel, `POST /stores/` casserait immédiatement (`Store(**store.model_dump())` sans `mot_de_passe_hash` → violation de contrainte `NOT NULL` en base).

**Tranché : dans le périmètre de cette phase.** Ce n'est pas la même question que le gap déjà signalé en section 3/6 ("n'importe qui peut créer un faux commerce", c'est-à-dire l'absence de vérification de *légitimité* d'un Store) — c'est une conséquence directe et nécessaire de l'ajout du login Store : un Store ne peut pas se connecter avec un mot de passe qu'il n'a jamais pu définir. Laisser `POST /stores/` hors périmètre rendrait la fonctionnalité de login Store inutilisable de bout en bout (aucun moyen de créer un Store valide), ce qui n'est pas une simplification légitime mais un blocage fonctionnel. Le gap de légitimité (vérifier qu'un vrai commerce est derrière la création) reste, lui, hors périmètre et non traité ici.

**Changement** :
```python
class StoreCreate(BaseModel):
    nom: str
    adresse: str
    telephone_gerant: str
    mot_de_passe: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
```
`mot_de_passe` (brut) n'apparaît que dans `StoreCreate` — jamais dans `StoreResponse` (déjà exclu, `StoreResponse` n'expose que `id`/`nom`/`adresse`/`telephone_gerant`/`latitude`/`longitude`). Dans `main.py`, `create_store` hache le mot de passe avant stockage, même fonction `get_password_hash` déjà utilisée pour `User` — pas de nouvelle logique de hachage, réutilisation directe.

**Conséquence pour les tests (section 4)** : les Store de test utilisés par la matrice de login/accès sont créés via `POST /stores/` (mot de passe connu passé en clair à la création), pas insérés directement via la session DB — cohérent avec la façon dont les tests `User` créent déjà leurs fixtures via `POST /users/`.

### 2.4 `main.py` — jeton JWT et dépendances d'authentification
- Génération : `jwt.encode({"sub": id, "type": "user"|"store", "exp": ...}, SECRET_KEY, algorithm="HS256")`.
- `get_current_user` et `get_current_store` : deux dépendances FastAPI (`Depends`) séparées, chacune décode le token via `Authorization: Bearer <token>`, vérifie `type` (403 si le mauvais type de token est présent — authentifié mais mauvaise audience, voir section 4), lève 401 si le token est absent/invalide/expiré.
- Changements route par route : détaillés intégralement en section 3 (table de classification).

### 2.4bis `SECRET_KEY` (point résolu, ajouté après revue)

Même pratique que le mot de passe Postgres en Phase 1 (`.env` local, jamais dans `.env.example`, jamais codée en dur) :
- **Génération** : dans un shell, jamais composée dans ce contexte de conversation ni écrite en dur dans le code —
  ```bash
  python -c "import secrets; print(secrets.token_hex(32))"
  ```
  (module standard `secrets`, pas de dépendance ajoutée — cohérent avec la préférence stdlib déjà appliquée dans ce projet).
- **Écriture** : la valeur générée va uniquement dans `.env` local (non commité, déjà `-rw-------` depuis la Phase 1). `.env.example` reçoit une ligne `SECRET_KEY=` avec un commentaire indiquant comment la générer, jamais une vraie valeur ni un exemple partiellement réel.
- **Lecture côté code** : `os.environ["SECRET_KEY"]` (échec explicite si absente au démarrage — même pattern que `DATABASE_URL` en Phase 1, database.py:11 — pas de valeur par défaut silencieuse pour un secret cryptographique).
- **Vérification après exécution** : `git status` doit confirmer que `.env` reste non suivi (comme vérifié pour l'ensemble du fichier en Phase 1), et que `.env.example` ne contient aucune valeur exploitable.

### 2.4ter Durée de vie du token (`exp`, point résolu, ajouté après revue)

Aucun mécanisme de rafraîchissement (`refresh token`) n'est prévu dans le périmètre de cette phase — la durée de `exp` est donc le seul curseur disponible, à choisir entre reconnexions trop fréquentes (trop court) et fenêtre d'exploitation excessive en cas de token volé (trop long, en particulier ici où le token est stocké en `localStorage`, donc exposé à un vol par XSS).

Différenciation retenue entre les deux types de compte, motivée par une différence réelle d'usage et de sensibilité :
- **Token User (consommateur) : 7 jours.** Usage occasionnel (un consommateur ne réserve pas un panier tous les jours) — une expiration courte (ex. 24h) forcerait des reconnexions fréquentes sans aucun moyen de les éviter (pas de refresh token), ce qui dégraderait l'usage pour un gain de sécurité marginal : les capacités du compte sont limitées à ses propres commandes/plats communautaires.
- **Token Store (partenaire) : 24 heures.** Usage professionnel régulier — un gérant ouvre son dashboard en début de journée, donc une expiration quotidienne correspond déjà à son rythme naturel d'usage (pas de friction perçue). Ce choix est délibérément plus court que le token User car les capacités d'écriture associées (créer/modifier/supprimer les paniers d'un commerce réel) sont plus sensibles côté impact métier qu'un token User volé, ce qui justifie de réduire la fenêtre d'exploitation en cas de vol.

Valeurs codées comme constantes dans `main.py` (`USER_TOKEN_EXPIRE_DAYS = 7`, `STORE_TOKEN_EXPIRE_HOURS = 24`), pas de variable d'environnement pour ce choix : ce n'est pas un secret ni une valeur qui diffère entre environnements (dev/prod), contrairement à `SECRET_KEY`/`DATABASE_URL` — en faire une variable d'environnement serait de la configuration superflue pour une valeur qui ne change pas selon le déploiement.

---

## 3. Classification des routes (validée, vérifiée contre `main.py` réel)

| Route | Catégorie | Notes |
|---|---|---|
| `GET /` | Public | Aucune donnée |
| `POST /stores/` | Public — gap signalé, hors périmètre pour la légitimité ; **mot de passe désormais requis** (section 2.3bis) | Confirmé (main.py:65-73) : aucune vérification de légitimité à la création d'un Store, n'importe qui peut créer un faux commerce — dette non traitée ici. Distinct : `StoreCreate.mot_de_passe` ajouté (obligatoire, haché avant stockage) car `Store.mot_de_passe_hash` est `NOT NULL` depuis la section 2.2 — sans ce champ la route casse, ce n'est pas une extension optionnelle |
| `GET /stores/` | Public | Nom/adresse = donnée publique par nature |
| `POST /boxes/` | Accès bloqué + `store_id` imposé par le token | Confirmé (main.py:87-97, `BoxCreate.store_id`) : `store_id` est aujourd'hui fourni tel quel par le client dans le corps de la requête, sans aucune vérification — à remplacer par `current_store.id`, le champ du schéma devenant informatif/ignoré |
| `GET /boxes/` | Public | Catalogue public par nature ; le fetch-all de `business.html` (main.py:100-104, filtré côté client par `STORE_ID`) est une inefficacité, pas un problème de sécurité |
| `PUT /boxes/{id}` | Filtré par identité (vérifié propriétaire) | Confirmé (main.py:107-128) : **aucun contrôle de propriété n'existe aujourd'hui**, n'importe qui peut modifier n'importe quel panier — à ajouter : token Store + `box.store_id == current_store.id` (403 sinon) |
| `DELETE /boxes/{id}` | Filtré par identité (vérifié propriétaire) | Confirmé (main.py:131-140) : même absence de contrôle constatée que `PUT` |
| `POST /users/` | Public | Inscription (main.py:147-166) |
| `GET /users/` | **SUPPRIMÉE → `GET /users/me`** | Confirmé (main.py:169-172, `UserResponse` inclut `nom_complet`+`telephone`) : fuite PII réelle — seul appelant constaté est `profile.html:412` qui récupère la liste complète pour retrouver un seul utilisateur par `id` côté client |
| `POST /login/` | Public | Authentification (main.py:175-182) |
| `POST /orders/` | Accès bloqué + `user_id` imposé par le token | Confirmé (main.py:189-226, `OrderCreate.user_id`) : `user_id` fourni tel quel par le client, sans vérification — même logique que `/boxes/` |
| `GET /orders/` | **SUPPRIMÉE → `GET /orders/me`** | Confirmé (main.py:229-232) **CRITIQUE** : `OrderResponse` inclut `code_validation` (main.py:107-117 de schemas.py) — la route expose aujourd'hui le code secret de retrait de **toutes** les commandes de **tous** les utilisateurs, sans authentification. Seul appelant constaté : `profile.html:422` (fetch-all puis filtre côté client par `user_id`) |
| `POST /orders/{id}/rate` | Filtré par identité (vérifié propriétaire) | Confirmé (main.py:235-245) : aucun contrôle de propriété aujourd'hui — n'importe qui peut noter n'importe quelle commande. À ajouter : token User + `order.user_id == current_user.id` |
| `POST /community-meals/` | Accès bloqué + `user_id` imposé par le token | Confirmé (main.py:252-263, `user_id: int = Query(...)`) : fourni par le client en paramètre de requête, sans vérification |
| `GET /community-meals/` | Public | Confirmé (main.py:265-267) : déjà filtré `quantite_dispo > 0`, `CommunityMealResponse` (schemas.py:132-143) exclut déjà `adresse_exacte` — pas de PII exposée |
| `POST /community-orders/` | Accès bloqué + `user_id` imposé par le token | Confirmé (main.py:269-310, `CommunityOrderCreate.user_id`) : même logique |
| `DELETE /community-meals/{id}` | Filtré par identité (vérifié propriétaire) | Confirmé (main.py:312-323) : le contrôle 403 (`db_meal.user_id != user_id`) **existe déjà** — seul changement : la source du `user_id` passe du paramètre de requête client-falsifiable (`profile.html:612`) au token décodé |

**Verdict de vérification : la table est exacte, aucun écart trouvé entre elle et le code réel de `main.py`.**

---

## 4. Tests TDD (matrice validée)

- **Outillage** : `pytest` + `httpx` (requis pour `TestClient` depuis l'abandon de `requests` par Starlette). Ni l'un ni l'autre n'est installé dans le venv actuel (vérifié section 7) — versions exactes pinées à l'installation réelle.
- **Base de test** : SQLite en mémoire, en réutilisant la branche `connect_args` déjà prévue en Phase 1 (`database.py:16-20`, condition déjà écrite sur `startswith("sqlite")`) — pas de second Postgres pour les tests.
- **Matrice par catégorie de route** :
  - **Login** (`POST /login/`, `POST /stores/login/`) : `200` + token (bonnes creds) · `401` mauvais mot de passe · `401` identifiant inconnu · le payload décodé du token contient bien `sub`/`type`/`exp` corrects.
  - **Accès bloqué + identité imposée** (`POST /boxes/`, `POST /orders/`, `POST /community-meals/`, `POST /community-orders/`) : `401` sans token · `401` token invalide/expiré · `403` mauvais type de token (ex. token Store sur une route User) · `200` + ressource rattachée à l'identité du token · **test anti-usurpation explicite** (un `store_id`/`user_id` différent envoyé dans le corps de la requête est ignoré, la valeur du token prévaut).
  - **Filtré par identité / vérifié propriétaire** (`PUT`/`DELETE /boxes/{id}`, `POST /orders/{id}/rate`, `DELETE /community-meals/{id}`) : `401` sans token · `401` invalide/expiré · `403` mauvais type · `403` token valide d'un **autre** propriétaire · `200` token valide + propriétaire réel.
  - **Liste scopée** (`GET /users/me`, `GET /orders/me`) : `401` sans/mauvais token · **test d'isolation** (deux utilisateurs créés, la réponse de l'un ne contient jamais les données de l'autre).
  - **Public** (`GET /`, `GET /stores/`, `GET /boxes/`, `GET /community-meals/`) : `200` sans aucun token — test de non-régression, pour garantir qu'une future modification n'ajoute pas accidentellement une exigence d'authentification sur une route publique par nature.
  - **Expiration** : token fabriqué manuellement avec un `exp` dans le passé → `401` sur n'importe quelle route protégée.
- **Décision tranchée** : la catégorie "mauvais type de token" retourne **403** (authentifié, mais mauvaise audience), pas 401 (réservé strictement à l'absence totale de credential valide — token manquant, invalide ou expiré).

---

## 5. Impact frontend (validé)

- **Pas de décodage JWT côté client.** La réponse de login embarque `id`/`store_id` + `nom` en plus du token, stockés en `localStorage` comme aujourd'hui mais **en valeurs d'affichage uniquement** — jamais utilisés comme preuve d'identité côté serveur (c'est le token, envoyé en en-tête `Authorization`, qui fait foi).
- **`static/config.js`** (actuellement une seule constante `API_BASE_URL`, vérifié section 7) : ajout d'un helper `authHeaders(tokenKey)`, réutilisé sur les ~11 points d'appel authentifiés identifiés dans les 3 pages. Pas de wrapper `fetch` complet, pas de gestion automatique du `401` (YAGNI — noté comme amélioration future, pas traité ici).
- **`index.html`** :
  - `POST /login/` stocke désormais `soutrafood_token` (en plus de l'id/nom pour l'affichage).
  - **Enchaînement automatique inscription → connexion**, décision validée pour préserver le comportement actuel "inscrit = connecté" (aujourd'hui, `POST /users/` seul suffit à connecter l'utilisateur — voir écart signalé en section 7 : ce chaînage est un **comportement nouveau à construire**, pas une reconduction de code existant, car `UserResponse` ne contient pas de token).
  - Si le `POST /login/` automatique échoue après un `POST /users/` réussi : message explicite ("compte créé, connecte-toi manuellement"), **pas d'échec silencieux, pas de retry automatique** — l'utilisateur ne doit pas rester dans un état confus (compte créé en base mais rien à l'écran ne l'indique).
  - Les 4 appels protégés identifiés (`orders/`, `community-meals/` en écriture, `community-orders/`) perdent leur `user_id` client, gagnent l'en-tête `Authorization`.
- **`business.html`** :
  - Ajout d'un vrai écran de connexion (`telephone_gerant`/mot de passe → `POST /stores/login/`), stockage de `soutrafood_store_token` + `soutrafood_store_id` (remplace `STORE_ID = 1` codé en dur, confirmé ligne 253).
  - Ajout d'un bouton déconnexion (absent aujourd'hui — confirmé, `business.html` ne touche actuellement à aucun mécanisme de session, section 7).
  - Les 3 appels d'écriture identifiés (`POST`/`PUT`/`DELETE /boxes/`) gagnent l'en-tête `Authorization`, perdent le `store_id` codé en dur envoyé dans le corps (ligne 493).
- **`profile.html`** :
  - `GET /users/` (fetch-all, ligne 412) → `GET /users/me` (objet unique, plus de filtrage côté client par id).
  - `GET /orders/` (fetch-all, ligne 422) → `GET /orders/me`.
  - `DELETE /community-meals/{id}` (ligne 612, `user_id` en paramètre de requête) perd ce paramètre, gagne l'en-tête `Authorization`.
  - `GET /community-meals/?user_id=...` (onglet "mes plats", ligne 382) **reste en fetch-all-puis-filtre côté client** — pas un problème de sécurité (la liste source `GET /community-meals/` est déjà publique et sans PII, section 3), aucun changement de fond ici.

---

## 6. Hors périmètre (à consigner en dette)

- Refonte frontend / choix de stack.
- PWA.
- Rate limiting, MFA, en-têtes de sécurité HTTP.
- `POST /stores/` sans aucune vérification de légitimité (création de faux commerces) — signalé en section 3, non traité par cette phase.

---

## 7. Écarts constatés entre la reconstruction et l'état réel du dépôt

Vérification menée fichier par fichier avant compilation (pas une reconduction de mémoire de conversation) :

1. **Table de classification des routes (section 3)** : **aucun écart** — les 16 routes, leurs numéros de ligne, leurs schémas (`BoxCreate.store_id`, `OrderCreate.user_id`, `OrderResponse.code_validation`, `CommunityMealResponse` sans `adresse_exacte`, contrôle 403 déjà existant sur `DELETE /community-meals/{id}`) correspondent exactement au code réel.
2. **`Store.telephone_gerant`** : confirmé présent sur le modèle (models.py:35) et confirmé **jamais utilisé comme identifiant de connexion** aujourd'hui — cohérent avec le plan.
3. **`business.html` sans session** : confirmé, aucun `localStorage` ni bouton déconnexion dans ce fichier — cohérent avec le plan ("un vrai écran de connexion ajouté").
4. **`PyJWT`, `pytest`, `httpx`** : confirmés absents de `requirements.txt` et non installés dans le venv actuel — cohérent, versions à pinner à l'installation réelle.
5. **Point à nuancer, signalé explicitement (pas absorbé en silence)** : le brief présente l'enchaînement "inscription → connexion automatique" comme un comportement déjà "confirmé". Vérification du code réel (`index.html:806-849`) : ce chaînage **n'existe pas aujourd'hui**. Actuellement, `POST /users/` (register) retourne directement `UserResponse` (id/nom/téléphone, pas de token), et c'est cet `id` seul qui sert de preuve de connexion via `localStorage`. "Confirmé" fait donc référence à la **décision de conception validée pour la Phase 2** (construire ce chaînage, pour préserver le ressenti actuel "inscrit = connecté" alors que le token n'est plus disponible dans la réponse de `POST /users/`), pas à une reconduction de code existant. Le comportement de repli en cas d'échec du `POST /login/` automatique (message explicite, pas de retry) est donc une spécification **nouvelle**, pas la description d'un filet de sécurité déjà en place.

Aucun autre écart trouvé.

---

## Changement de process (à partir de cette mission)

Deux pertes de contexte non écrit constatées (redémarrage d'IDE, puis `/clear`). À partir de maintenant, sur cette mission et toutes les suivantes (Phase 3 frontend, PWA, etc.) : chaque section validée en conversation est écrite directement dans le fichier de plan **au fur et à mesure**, pas seulement en fin de mission. Ce fichier (`PLAN_AUTH.md`) est désormais la source de vérité pour cette mission — toute validation ultérieure (matrice TDD affinée, choix d'implémentation) doit être répercutée ici immédiatement après validation, pas en différé.

---

## Prochaine étape

Trois points bloquants résolus et documentés (2.2bis recréation de la base locale, 2.4bis `SECRET_KEY`, 2.4ter durée de vie des tokens). En attente du feu vert explicite de l'utilisateur avant de commencer le TDD — aucune de ces trois résolutions n'a encore été exécutée (aucune commande shell lancée, aucun `.env` modifié, aucune base recréée à ce stade), conformément à la discipline "écrire au fur et à mesure" définie plus haut : la résolution est écrite ici avant l'action, pas après.
