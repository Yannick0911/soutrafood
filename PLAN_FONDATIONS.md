# Plan — Fondations backend SoutraFood (sécurité, config, persistance)

## Statut d'avancement

**Mise à jour : 2026-09-08.** Les étapes 1 à 7 de la section 3 (ordre d'exécution) sont **terminées et validées par l'utilisateur**. Vérifié empiriquement contre l'état réel du dépôt au moment de cette mise à jour (pas juste une reconduction de mémoire de conversation) :

1. **`.gitignore`** — diff validé : ajout de la ligne `.env` (les entrées `venv/`, `*.db`, `__pycache__/` préexistaient).
2. **`requirements.txt`** — diff validé : remplacement complet des 328 lignes d'export conda par les 8 dépendances réelles pinées (`fastapi==0.135.3`, `uvicorn==0.44.0`, `sqlalchemy==2.0.49`, `pydantic==2.12.5`, `passlib==1.7.4`, `bcrypt==4.0.1`, `psycopg2-binary==2.9.11`, `python-dotenv==1.2.3` — version confirmée après installation réelle, pas la valeur "à confirmer" du plan initial).
3. **`.env.example`** — créé à la racine, contenu conforme au plan (valeurs factices `POSTGRES_USER`/`POSTGRES_PASSWORD`/`POSTGRES_DB`/`DATABASE_URL`/`CORS_ORIGINS`, aucun vrai secret).
4. **`docker-compose.yml`** — créé, service Postgres unique `postgres:16-alpine`. Contenu légèrement enrichi par rapport à l'esquisse initiale du plan (amélioration assumée, pas un écart à signaler) : port hôte explicitement borné à `127.0.0.1:5436:5432` (plutôt que `5436:5432`, pour ne pas exposer le port sur toutes les interfaces) et ajout d'un `healthcheck` (`pg_isready`) absent de l'esquisse d'origine.
5. **`.env` local** — créé à la racine (non commité, `-rw-------`, permissions restreintes), cohérent avec `.env.example`.
6. **`docker compose up -d`** — conteneur `soutrafood-postgres-1` lancé et **`healthy`**, port `127.0.0.1:5436->5432/tcp` confirmé par `docker compose ps`.
7. **`database.py`** — diff validé : lecture de `DATABASE_URL` via `os.environ["DATABASE_URL"]` (échec explicite si absente, pas de défaut silencieux vers SQLite), `load_dotenv()` en tête de fichier, `connect_args` conditionné au dialecte (`{"check_same_thread": False}` seulement si l'URL commence par `sqlite`, sinon `{}`).

8. **`Base.metadata.create_all()`** — exécuté en isolation (`venv/bin/python -c "..."`, réutilisant l'import `engine`/`Base` exact déjà présent dans `main.py` ligne 19, sans créer de script ni toucher au fichier) contre le Postgres Docker local. Vérifié empiriquement via `docker exec soutrafood-postgres-1 psql -U soutrafood -d soutrafood -c '\dt'` : les 6 tables (`users`, `stores`, `boxes`, `orders`, `community_meals`, `community_orders`) existent bien.

9. **`main.py`** — diff validé et appliqué : `import os` + `from contextlib import asynccontextmanager` ajoutés ; `lifespan` (appelant `cleanup_community_meals()` puis `task.cancel()` à l'arrêt) remplace `@app.on_event("startup")` (supprimé) ; CORS piloté par `CORS_ORIGINS` (liste blanche stricte, `allow_credentials=False`, plus de wildcard `["*"]`). `Base.metadata.create_all(bind=engine)` (étape 8) inchangé.
10. **Démarrage local + protocole bcrypt (section 4)** — exécuté intégralement, sortie brute confirmée :
    - Test isolé passlib : hash `$2b$12$...`, `verify(bon mdp)=True`, `verify(mauvais mdp)=False`.
    - Test bout-en-bout API réelle (contre Postgres Docker) : `POST /users/` → **200**, `POST /login/` bon mdp → **200**, `POST /login/` mauvais mdp → **401**.
    - Coût bcrypt constaté sur le hash réellement stocké en base (`SELECT mot_de_passe_hash FROM users`) : `$2b$12$...` → **coût 12**, conforme au seuil ≥ 12 de `10-security-checklist.md`. Rien à signaler.
    - Nettoyage effectué après test : utilisateur de test supprimé de la base (`DELETE FROM users WHERE telephone='0100000001'`), serveur de test arrêté.
    - **Écart découvert pendant ce test, résolu** : le port 8000 (prévu pour l'API) et le port 8080 (prévu pour le frontend) étaient déjà occupés sur cette machine par un autre projet Docker sans rapport (`chapevent-backend-prod`, `chapevent-evolution-api`). L'audit de ports de la section 5 ne portait que sur les ports Postgres (543x). Le test de ce point a donc été fait sur le port temporaire 8001 (libre, vérifié). Audit complémentaire mené (détail section 5.2) et nouveaux ports retenus : **8010 pour l'API, 8090 pour le frontend**, tous deux enregistrés dans `~/dev/PORTS.md`.

11. **`static/config.js` + remplacement des URLs codées en dur** — `static/config.js` créé (`const API_BASE_URL = "http://127.0.0.1:8010";`) et chargé en premier `<script>` dans les 3 pages HTML. Les 18 occurrences réelles de `http://127.0.0.1:8000` trouvées dans `index.html` (7), `business.html` (4) et `profile.html` (7) — le plan en estimait 16, écart sans conséquence — ont été remplacées par des littéraux de gabarit référençant `${API_BASE_URL}` ; diff vérifié occurrence par occurrence. `CORS_ORIGINS` mis à jour dans `.env` et `.env.example` avec le nouveau port frontend (`http://127.0.0.1:8090`).

12. **Test manuel frontend/API via CORS** — `python -m http.server 8090` (frontend) + `uvicorn` sur 8010 (API) démarrés en parallèle, testé via `curl` avec en-tête `Origin` (pas de navigateur disponible dans cet environnement d'exécution) :
    - `GET http://127.0.0.1:8090/static/config.js` → 200, contenu confirmé (`API_BASE_URL = "http://127.0.0.1:8010"`), et `index.html` servi référence bien `/static/config.js`.
    - `GET /boxes/` avec `Origin: http://127.0.0.1:8090` (origine autorisée) → `200`, en-tête `access-control-allow-origin: http://127.0.0.1:8090` présent — un navigateur laisserait passer la lecture de la réponse.
    - `GET /boxes/` avec `Origin: http://evil.example.com` (origine non listée) → `200` mais **sans** en-tête `access-control-allow-origin` — un navigateur bloquerait la lecture JS de la réponse. Liste blanche confirmée fonctionnelle dans les deux sens (accepte l'autorisée, n'ajoute pas l'en-tête pour l'inconnue).
    - Serveurs de test arrêtés après validation.
13. **Suppression de `soutrafood.db`** — confirmé non suivi par git (`git ls-files --error-unmatch` → erreur attendue), supprimé du disque. `soutrafood_v2.db` conservé (filet de sécurité, conforme section 2.8).

**Phase "Fondations" terminée.** Les 13 étapes de la section 3 sont validées. Prochaine phase hors périmètre de ce plan (section 6) : authentification JWT, refonte frontend, PWA, CI/tests automatisés, rate limiting, MFA, en-têtes de sécurité HTTP, ou reprise du déploiement cloud (Neon/Render/Netlify) actuellement en stand-by.

**Écart constaté puis nettoyé (résolu, pour l'historique)** : `index.html`, `business.html` et `profile.html` sont apparus comme modifiés dans `git status`, mais ce diff ne correspondait à aucune étape de ce plan (pas de `static/config.js`, pas de référence à `API_BASE_URL`). Il s'agissait d'une bascule manuelle antérieure des URLs `http://127.0.0.1:8000/...` vers `https://soutrafood-api.onrender.com/...`, préexistante au début de cette session, devenue obsolète depuis la mise en stand-by du déploiement cloud (section 0) — et de toute façon vouée à être remplacée par `API_BASE_URL` à l'étape 11. Sur demande explicite de l'utilisateur, ces modifications non commitées ont été annulées (`git checkout -- index.html business.html profile.html`) ; `git status` confirme les 3 fichiers redevenus propres. L'étape 11 partira donc d'un état propre pour ces 3 fichiers, sans diff résiduel à démêler.

Fichiers non suivis restants sur le disque, non liés à ce plan : `soutrafood.db` et `soutrafood_v2.db` (suppression prévue seulement à l'étape 13, après validation complète de la bascule Postgres) ; `.agents/`, `AUDIT_SOUTRAFOOD.md` (référence permanente déjà en place).

---

Statut historique : ce plan a démarré à l'état "PLAN UNIQUEMENT — aucune implémentation n'a commencé", feu vert explicite requis avant toute modification. Ce feu vert a été donné ; voir la section "Statut d'avancement" ci-dessus pour l'état réel actuel, qui prévaut sur cette ligne.

**Révision 2026-09-08 (soir)** : périmètre resserré sur le "tout local" à la demande de l'utilisateur. Le déploiement cloud (Postgres managé Neon, config Render, domaine Netlify) est mis en stand-by — objectif de cette phase : tout tourne proprement en local via Docker avant toute bascule cloud.

Référence permanente : [AUDIT_SOUTRAFOOD.md](AUDIT_SOUTRAFOOD.md) (état réel du projet au 2026-09-08).
Règles chargées pour ce projet : [.agents/rules/](.agents/rules/) (copie fidèle du starter-kit, voir section 0).

---

## 0. Cadrage méthodologique (brainstorm)

### Ce qui a été vérifié avant d'écrire ce plan
- `.agents/rules/` a été mis en place (Étape A) par copie fidèle des 5 fichiers du starter-kit (`~/dev/saas-starter-kit/.agents/rules/`), identiques à ceux d'estheti-k. Diff vérifié : zéro différence.
- **superpowers** et **ponytail** sont des plugins de la CLI `agy` (Antigravity/Gemini), installés globalement sous `~/.gemini/config/plugins/`. Ils sont bien actifs sur la machine, mais **n'apparaissent pas dans la liste des skills disponibles pour cette session Claude Code** — ce ne sont pas des commandes que je peux invoquer ici. J'applique donc leur esprit manuellement : brainstorm court avant plan (cette section), refus explicite de sur-ingénierie (section 6), sans prétendre exécuter un skill qui n'existe pas dans cet environnement.
- **impeccable** (design anti-slop, outil Node) est explicitement écarté pour cette mission : projet Python/HTML sans `package.json`, et le périmètre de l'Étape B est backend uniquement.

### Décisions de fond issues du brainstorm
1. **Postgres en local via Docker** (remplace Neon pour cette phase) : un seul service dans `docker-compose.yml`, image officielle `postgres:16-alpine` (aligné avec la version 16 déjà utilisée nativement sur cette machine, pour limiter les surprises de compatibilité SQL), volume nommé pour la persistance des données locales.
2. **Audit des ports avant de fixer le port hôte** (demande explicite) — résultat détaillé en section 5. Port retenu : **5436**.
3. **`psycopg2-binary==2.9.11`** est déjà installé et importable dans le venv local (probablement hérité de l'environnement conda de base) — pas d'installation réseau à risque à ce stade de la planification, juste à le pinner correctement. Il fonctionne identiquement contre un Postgres Docker local ou un Postgres managé plus tard — aucun changement de code lié au choix local-vs-cloud, seule la valeur de `DATABASE_URL` change.
4. **`python-dotenv` n'est pas installé** dans le venv actuel. C'est une dépendance neuve nécessaire pour charger `.env` en local (Python ne le fait pas nativement). Conformément à `05-ai-agent-safety.md` §2 (anti-slopsquatting), son installation devra être vérifiée sur pypi.org au moment de l'implémentation (paquet réel, historique de versions cohérent — c'est un paquet extrêmement établi, le risque est faible mais la vérification reste due).
5. **`python-multipart` n'est pas nécessaire** : aucune route de `main.py` n'utilise `UploadFile`/`File(...)` — tous les uploads de photo passent par `photo_base64` en tant que chaîne dans le corps JSON. Je ne l'ajoute donc pas (KISS — `00-code-quality-core.md` §1, pas de dépendance pour un besoin qui n'existe pas).
6. **`uvicorn[standard]` (watchfiles/httptools) n'est pas installé** — seul `uvicorn` de base l'est. Le `--reload` fonctionne avec le uvicorn actuel mais avec un watcher moins performant. Je ne force pas l'ajout des extras : ce n'est pas dans le périmètre demandé et ce n'est pas un blocage fonctionnel.
7. **`CORS_ORIGINS`** : réglé pour cette phase — le frontend est servi en local via `python -m http.server` sur le port 8080, donc l'unique origine autorisée est `http://127.0.0.1:8080` (confirmé par l'utilisateur). Aucun domaine Netlify n'entre en jeu tant que le déploiement reste en stand-by.

### Alignement avec `.agents/rules/` (et un écart signalé, conformément à la règle 0 de `00-code-quality-core.md`)
- Le choix de garder **bcrypt** (plutôt que de migrer vers Argon2id, recommandé en premier choix par `10-security-checklist.md` § Authentification) est une dérogation explicite déjà actée par l'utilisateur dans la mission ("l'auth à venir sera en JWT... bcrypt 4.0.1"). La règle elle-même prévoit cette possibilité : *"bcrypt (coût ≥ 12) reste acceptable si contrainte de librairie."* Point de vigilance retenu dans le plan : vérifier que `CryptContext(schemes=["bcrypt"])` utilise bien un coût ≥ 12 (le défaut de passlib est 12 — à confirmer explicitement, pas juste supposer).
- **Écart non résolu par ce plan, signalé et non contourné en silence** : `00-code-quality-core.md` §9 (portes CI obligatoires : tests, scan de secrets, audit de dépendances avant merge) n'est pas couvert par cette mission — aucun test automatisé n'existe (confirmé par l'audit), et la mission actuelle ne demande pas d'en créer. Je ne mets rien en place pour combler ça ici : je le signale comme dette à traiter dans une mission dédiée, pas comme un point silencieusement ignoré.
- Idem pour le rate limiting, le MFA, les en-têtes de sécurité HTTP (`10-security-checklist.md`) : hors périmètre de cette mission "fondations", à traiter plus tard.

---

## 1. Vue d'ensemble des fichiers touchés

| Fichier | Action |
|---|---|
| `requirements.txt` | Remplacé entièrement — liste réelle et pinée |
| `docker-compose.yml` (nouveau fichier) | Créé — service Postgres local unique |
| `.env.example` | Créé |
| `.env` | Créé en local uniquement (jamais commité — déjà couvert par le futur `.gitignore`, voir plus bas) |
| `.gitignore` | Modifié — ajout de `.env` |
| `database.py` | Modifié — lecture de `DATABASE_URL` depuis l'environnement, connect_args conditionnés au dialecte |
| `main.py` | Modifié — CORS piloté par env, `lifespan` à la place de `@app.on_event("startup")` |
| `static/config.js` (nouveau fichier) | Créé — constante unique `API_BASE_URL` partagée |
| `index.html`, `business.html`, `profile.html` | Modifiés — remplacement des 16 URLs codées en dur par une référence à `API_BASE_URL` |
| `soutrafood.db` | Supprimé — uniquement après validation de la bascule Postgres locale (dernière étape) |

Aucun changement de `models.py` ni `schemas.py` : ils restent la source de vérité du schéma, conformément à la mission.

---

## 2. Détail fichier par fichier

### 2.1 `requirements.txt` — remplacement complet

Remplace les 328 lignes actuelles (export conda global, inutilisable) par les seules dépendances réellement importées par le code, pinées aux versions **actuellement installées et vérifiées dans `venv/`** (confirmé par `importlib.metadata` lors de l'audit) :

```
fastapi==0.135.3
uvicorn==0.44.0
sqlalchemy==2.0.49
pydantic==2.12.5
passlib==1.7.4
bcrypt==4.0.1
psycopg2-binary==2.9.11
python-dotenv==<version à confirmer à l'installation>
```

Notes :
- `starlette` et `pydantic-core` ne sont **pas** pinés directement : ce sont des dépendances transitives de `fastapi`/`pydantic` respectivement. Les pinner indépendamment est une source classique de conflit de résolution (deux contraintes concurrentes sur la même lib) sans bénéfice réel — `fastapi==0.135.3` fixe déjà une plage compatible.
- `python-dotenv` est la seule ligne dont la version n'est pas encore vérifiée localement (paquet pas installé à ce jour). Avant de la pinner définitivement à l'implémentation : `pip install python-dotenv`, relever la version installée, vérifier son existence/historique sur pypi.org (`05-ai-agent-safety.md` §2), puis pinner la version exacte obtenue — pas une version "au hasard" écrite depuis la mémoire du modèle.
- Un `requirements.txt` propre de moins de 10 lignes remplace le fichier de 328 lignes : aucune dépendance de développement (jupyter, torch, spyder...) n'est reconduite.

### 2.2 `docker-compose.yml` (nouveau fichier, racine du projet) — Postgres local

```yaml
services:
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    ports:
      - "5436:5432"
    volumes:
      - soutrafood_pgdata:/var/lib/postgresql/data

volumes:
  soutrafood_pgdata:
```

- **Port hôte : 5436**, choisi après audit explicite des ports déjà occupés sur cette machine (détail complet en section 5) — évite tout conflit avec vos projets Docker existants.
- Port interne au conteneur laissé à `5432` (standard, sans conséquence puisqu'il n'est jamais exposé directement à l'hôte — seul le port hôte 5436 compte pour éviter les collisions).
- Volume nommé `soutrafood_pgdata` : les données survivent à un `docker compose down` (sans `-v`) — seul un `docker compose down -v` explicite les efface.
- `${POSTGRES_USER}`, `${POSTGRES_PASSWORD}`, `${POSTGRES_DB}` sont lus depuis le `.env` à la racine (Docker Compose charge automatiquement un `.env` situé dans le même dossier que le `docker-compose.yml`) — mêmes valeurs que celles utilisées pour composer `DATABASE_URL` (section 2.3). Léger doublon assumé entre les identifiants "bruts" (nécessaires à Docker) et la chaîne `DATABASE_URL` déjà assemblée (nécessaire à l'app) — c'est le pattern standard pour un docker-compose + app dans le même dépôt, pas une sur-ingénierie à corriger.

### 2.3 `.env.example` (nouveau fichier, racine du projet)

Contenu (valeurs factices uniquement, jamais de vrai secret) :

```
# Postgres local (utilisées par docker-compose.yml pour initialiser le conteneur)
POSTGRES_USER=soutrafood
POSTGRES_PASSWORD=changeme
POSTGRES_DB=soutrafood

# Base de données — doit rester cohérent avec les 3 valeurs ci-dessus
DATABASE_URL=postgresql+psycopg2://soutrafood:changeme@localhost:5436/soutrafood

# Origines autorisées en CORS, séparées par des virgules (jamais de wildcard "*")
CORS_ORIGINS=http://127.0.0.1:8080
```

`CORS_ORIGINS` ne contient pour l'instant que l'origine locale utilisée pour servir le frontend (`python -m http.server` sur le port 8080, confirmé). Aucune valeur cloud/Netlify tant que le déploiement reste en stand-by.

### 2.4 `.gitignore` — ajout d'une ligne

Ajoute `.env` au `.gitignore` existant (qui contient déjà `venv/`, `*.db`, `__pycache__/`). Vérification incluse dans l'ordre d'exécution (section 3) : confirmer qu'aucun `.env` n'a jamais été commité par erreur avant ce changement (`git log --all --full-history -- .env` doit être vide).

### 2.5 `database.py` — lecture de `DATABASE_URL` + connect_args conditionnels

Changements :
- `SQLALCHEMY_DATABASE_URL` n'est plus une chaîne codée en dur : elle est lue via `os.environ["DATABASE_URL"]` (échec explicite et immédiat au démarrage si absente — pas de valeur par défaut silencieuse vers SQLite, pour éviter qu'un lancement oublie la variable et écrive discrètement dans une base locale éphémère).
- `connect_args={"check_same_thread": False}` n'a de sens que pour SQLite ; sous Postgres cet argument n'existe pas côté driver psycopg2. Le code doit détecter le dialecte (`SQLALCHEMY_DATABASE_URL.startswith("sqlite")`) et n'appliquer `connect_args` que dans ce cas — pour ne pas casser un usage futur éventuel de SQLite en test local rapide, sans réintroduire de branchement complexe (une seule condition, pas une abstraction "multi-driver" générique — KISS).
- Chargement de `.env` : `from dotenv import load_dotenv; load_dotenv()` en tête de fichier, avant la lecture de `DATABASE_URL`.

### 2.6 `main.py` — deux changements ciblés

**a) CORS** :
```python
CORS_ORIGINS = os.environ.get("CORS_ORIGINS", "").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in CORS_ORIGINS if o.strip()],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
```
- `allow_credentials=False` : légitime car l'auth à venir (mission séparée) sera en JWT via header `Authorization`, jamais via cookie — conforme à `10-security-checklist.md` (jamais wildcard + credentials, et ici il n'y a même plus de wildcard).
- Liste blanche explicite construite depuis `CORS_ORIGINS` (pour l'instant une seule valeur : `http://127.0.0.1:8080`), jamais de `["*"]`.
- Si `CORS_ORIGINS` est vide/absente au démarrage : aucune origine n'est autorisée (échec fermé, conforme à `00-code-quality-core.md` §4 — "une exception imprévue doit échouer de façon fermée"), plutôt que de retomber silencieusement sur un wildcard permissif.

**b) `lifespan` à la place de `@app.on_event("startup")`** :
```python
from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(cleanup_community_meals())
    yield
    task.cancel()

app = FastAPI(title="SoutraFood API", lifespan=lifespan)
```
Remplace le décorateur déprécié. Ajout d'un `task.cancel()` à l'arrêt propre de l'app — actuellement la tâche de fond n'est jamais annulée proprement (absent du code actuel), petite amélioration directement liée au changement de pattern, pas une extension du périmètre.

**c) Import** : ajout de `import os` en tête (actuellement absent de `main.py`, nécessaire pour lire `CORS_ORIGINS`; `database.py` importe `os` séparément pour `DATABASE_URL`).

### 2.7 `static/config.js` (nouveau fichier) — constante API centralisée

```js
// static/config.js
const API_BASE_URL = "http://127.0.0.1:8000";
```

Un seul fichier, une seule constante, chargé par les 3 pages HTML via :
```html
<script src="/static/config.js"></script>
```
placé avant tout autre `<script>` qui utilise `fetch`. Chacun des 16 appels `fetch('https://soutrafood-api.onrender.com/...')` (ou `http://127.0.0.1:8000/...` pour les occurrences déjà locales du diff non commité) dans `index.html`, `business.html`, `profile.html` devient `fetch(`${API_BASE_URL}/...`)`.

Pourquoi un fichier JS statique plutôt qu'une variable d'environnement côté frontend : les 3 pages sont du HTML statique (pas de build, pas de bundler, confirmé par l'audit — aucun `package.json` à la racine du frontend). Une vraie variable d'environnement nécessiterait une étape de build qui n'existe pas actuellement ; l'introduire uniquement pour cette bascule serait de la sur-ingénierie (`00-code-quality-core.md` §1, KISS) par rapport au problème réel (16 occurrences dupliquées d'une même URL). Un fichier JS unique résout le problème réel sans dépendance nouvelle.
Limite assumée, à revoir la prochaine fois qu'un choix de stack frontend sera fait (hors périmètre ici) : la bascule locale/cloud future restera un edit manuel de `config.js`, mais **un seul edit, dans un seul fichier**, au lieu de 16 remplacements dans 3 fichiers.

### 2.8 Suppression de `soutrafood.db`

Dernière étape seulement, après vérification manuelle que l'app tourne correctement contre le Postgres Docker local (section 3, étape 13) : `git rm` n'est pas nécessaire car le fichier n'est pas suivi par git (`*.db` dans `.gitignore`) — simple suppression sur le disque local (`rm soutrafood.db`). `soutrafood_v2.db` n'est pas supprimé à ce stade : la mission ne le demande pas explicitement, et le garder localement le temps de valider la bascule sert de filet de sécurité.

---

## 3. Ordre d'exécution proposé

1. `.gitignore` : ajout de `.env` (changement isolé, vérification immédiate qu'aucun `.env` n'a jamais été commis).
2. `requirements.txt` : remplacement. Puis `pip install -r requirements.txt` dans le venv existant pour confirmer qu'il n'installe rien de cassé (les paquets sont déjà présents, donc pas de téléchargement réel attendu sauf `python-dotenv`).
3. `.env.example` : création, valeurs factices.
4. `docker-compose.yml` : création.
5. `.env` local (non commité) : créé à partir de `.env.example`, valeurs Postgres locales + `CORS_ORIGINS=http://127.0.0.1:8080`.
6. `docker compose up -d` : démarrage du conteneur Postgres. Vérification : `docker compose ps` (conteneur `healthy`/`running` sur le port 5436), puis `docker exec -it <container> psql -U soutrafood -d soutrafood -c '\l'` pour confirmer l'accès réel — pas seulement que le conteneur est "up".
7. `database.py` : modification (lecture env + connect_args conditionnels).
8. Test isolé : lancer `Base.metadata.create_all(bind=engine)` (ce que `main.py` fait déjà au démarrage) contre le Postgres local pour confirmer que les 6 tables sont créées, avant de toucher `main.py`.
9. `main.py` : CORS + lifespan.
10. Démarrage local (`uvicorn main:app --reload`) contre le Postgres Docker, test manuel des routes clés (`/`, `POST /users/`, `POST /login/`) — voir section 4 pour le protocole bcrypt précis.
11. `static/config.js` + mise à jour des 3 fichiers HTML (16 remplacements `fetch`).
12. Test manuel du frontend servi en local (`python -m http.server 8080`) contre l'API locale (`http://127.0.0.1:8000`), en confirmant que la requête CORS passe bien avec `CORS_ORIGINS=http://127.0.0.1:8080`.
13. Une fois tout validé : suppression de `soutrafood.db`.

Les étapes 7 à 11 touchent des zones identifiées comme "revue humaine obligatoire" par `05-ai-agent-safety.md` §1 (persistance/DB à l'étape 7-8, CORS à l'étape 9) — je m'arrêterai à chacune de ces étapes pour vous montrer le diff avant de passer à la suivante, pas seulement à la fin du plan global.

---

## 4. Vérification manuelle bcrypt/passlib (protocole, pas juste "ça compile")

Après l'étape 2 (nouveau `requirements.txt` installé) et avant de considérer la migration des dépendances terminée :

1. Dans un shell Python isolé (`venv/bin/python`), reproduire exactement le chemin de code de `main.py` :
   ```python
   from passlib.context import CryptContext
   pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
   hashed = pwd_context.hash("motdepasse-test-1234")
   print(hashed)
   print(pwd_context.verify("motdepasse-test-1234", hashed))   # doit être True
   print(pwd_context.verify("mauvais-mdp", hashed))              # doit être False
   ```
2. Test bout-en-bout via l'API réelle contre le Postgres Docker local, pas seulement la lib isolée : `POST /users/` avec un numéro de téléphone de test, puis `POST /login/` avec les mêmes identifiants — confirmer un `200` et un `401` avec un mauvais mot de passe.
3. Vérifier explicitement le coût bcrypt utilisé : `pwd_context.identify(hashed)` et inspection du préfixe du hash (`$2b$12$...` → `12` = coût). Si le coût constaté est inférieur à 12, le signaler avant de continuer (conforme à `10-security-checklist.md`, "bcrypt coût ≥ 12").

Ce protocole est explicitement demandé par la mission ("testé manuellement en local... pas juste dans le code") — je l'exécuterai et vous montrerai la sortie réelle, pas une supposition que "ça doit marcher".

---

## 5. Audit des ports — à noter pour vos futurs projets

### 5.1 Ports Postgres (audit initial)

Résultat de l'audit demandé (`ss -tuln`, `docker ps -a`, et vérification systemd pour les ports non-Docker), effectué avant de fixer le port hôte de SoutraFood :

| Port hôte | Occupé par | Type |
|---|---|---|
| **5432** | `chapevent-db-prod` (image `postgres:15`) | Conteneur Docker |
| **5433** | `avanza-db-1` (image `pgvector/pgvector:pg15`) | Conteneur Docker — confirme votre indication (port interne 5432, exposé en 5433 côté hôte) |
| **5434** | Service `postgresql.service` (cluster PostgreSQL 16 "main") | **Service natif systemd, pas Docker** — invisible dans `docker ps`, à vérifier avec `pg_lsclusters` ou `systemctl status postgresql` si un port Docker candidat semble libre mais ne l'est pas |
| **5435** | `smartstream_core-postgres-1` (image `postgres:15-alpine`) | Conteneur Docker |
| 5436 | *(libre au moment de l'audit)* | — retenu pour SoutraFood |
| 5437, 5440, 5445 | *(libres au moment de l'audit)* | — autres options disponibles si besoin |

**Point à retenir pour la suite** : `docker ps -a` seul ne suffit pas pour un audit de ports fiable — le port 5434 était occupé par un PostgreSQL natif (service systemd), invisible dans la liste des conteneurs. La commande utile est `ss -tuln` (ou `sudo ss -tulpn` pour identifier le processus exact) en complément de `docker ps -a`, plus `pg_lsclusters`/`systemctl status postgresql` si un doute subsiste sur un service Postgres natif.

### 5.2 Ports applicatifs (API et frontend) — audit découvert nécessaire à l'étape 10

L'audit initial (5.1) n'avait couvert que les ports Postgres, pas les ports applicatifs par défaut du plan (8000 pour l'API uvicorn, 8080 pour `python -m http.server`). Le conflit a été découvert en testant l'étape 10 : les deux étaient déjà occupés sur cette machine par un projet sans rapport. Audit complémentaire mené avec la même rigueur (`docker ps -a` + `ss -tuln` sur la plage 8000-9000 ; aucun service natif à vérifier séparément ici, `ss -tuln` ne montrant que ces deux ports occupés sur toute la plage, contrairement au cas 5434) :

| Port hôte | Occupé par | Type |
|---|---|---|
| **8000** | `chapevent-backend-prod` (image `chapevent-backend`) | Conteneur Docker (gunicorn/`uvicorn.workers.UvicornWorker`, module `main:app` — coïncidence de nommage avec SoutraFood, projet distinct) |
| **8080** | `chapevent-evolution-api` (image `evoapicloud/evolution-api`) | Conteneur Docker |
| **8010** | *(libre au moment de l'audit)* | — retenu pour l'API SoutraFood (`static/config.js` → `API_BASE_URL`) |
| **8090** | *(libre au moment de l'audit)* | — retenu pour le frontend SoutraFood (`CORS_ORIGINS` dans `.env`/`.env.example`) |

Ports 8010 et 8090 choisis volontairement non consécutifs (écart de 80), pour réduire le risque qu'un futur projet testant "le port juste après" un des deux ne retombe sur l'autre.

---

## 6. Hors périmètre confirmé (rappel, pas oublié — juste pas traité ici)

- **Déploiement cloud** (Postgres managé Neon, config Render, domaine Netlify) : mis en stand-by explicitement à votre demande du 2026-09-08 — priorité au "tout tourne en local" avant toute bascule cloud. Sera repris dans une mission dédiée une fois cette phase locale validée.
- Authentification JWT (mission séparée à venir).
- Refonte frontend / choix de stack (décision en cours).
- PWA.
- CI/tests automatisés, rate limiting, MFA, en-têtes de sécurité HTTP (dette signalée en section 0, à traiter dans une mission dédiée).

---

## Prochaine étape

Le point bloquant sur l'origine locale (section 0, point 7) et le choix du port Docker (section 5) sont désormais réglés. J'attends votre feu vert explicite avant de toucher le moindre fichier de code listé en section 1.
