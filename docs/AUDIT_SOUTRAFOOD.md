# Audit technique - SoutraFood

Date de l'audit : 2026-09-08
Méthode : lecture seule du dépôt local `/home/sycy0911/dev/SoutraFood` (branche `main`), inspection du code source, de l'historique git, et de l'environnement Python local (venv).

---

## 1. Git & versioning

- Dépôt git initialisé, une seule branche : `main` (aucune autre branche locale ou distante listée par `git branch -a`).
- 18 commits au total, du `2026-04-08` (initialisation) au `2026-06-07` (dernier commit `a898db2 "Version Beta : API et Frontend"`).
- Tous les commits sont signés par le même auteur : `darkson0911`.
- `git status` au moment de l'audit : 3 fichiers modifiés et **non commités** :
  - `business.html`
  - `index.html`
  - `profile.html`
- Contenu de ces modifications non commitées (`git diff --stat` : 162 insertions / 94 suppressions) : il s'agit essentiellement du remplacement de toutes les URLs d'API codées en dur `http://127.0.0.1:8000/...` par `https://soutrafood-api.onrender.com/...`, plus quelques changements mineurs d'indentation/formatage HTML. Aucun changement fonctionnel de fond détecté dans ce diff.
- Aucun fichier non tracké (`untracked`) présent.
- `.gitignore` présent à la racine, contenu exact :
  ```
  venv/
  *.db
  __pycache__/
  ```
  Il exclut le venv, les bases SQLite et les caches Python. Il n'exclut pas de fichier `.env` (aucun `.env` n'existe de toute façon, voir section 4).

---

## 2. Inventaire réel du code

Arborescence complète (hors `.git`, `venv`, `__pycache__`) :

```
.
├── assets/hero/           (1.webp → 6.webp - images du slider hero de la landing page)
├── business.html          (569 lignes) - Dashboard "Espace Partenaire" (gestion des paniers d'un magasin)
├── database.py            (26 lignes)  - Connexion SQLAlchemy à la base SQLite
├── DESIGN.md               (32 lignes)  - Charte graphique / règles Tailwind CSS à respecter
├── index.html              (1332 lignes) - Landing page + app cliente (catalogue, auth, commandes, "Coin des Voisins")
├── main.py                 (337 lignes) - Point d'entrée FastAPI, toutes les routes de l'API
├── models.py                (109 lignes) - Modèles SQLAlchemy (ORM)
├── profile.html              (674 lignes) - Page "Mon Profil" (historique commandes, mes plats communautaires, QR code)
├── schemas.py                (152 lignes) - Schémas Pydantic (validation entrée/sortie API)
├── soutrafood.db              (fichier SQLite, 122 880 octets - ancienne base, non ignorée par erreur ? voir note)
├── soutrafood_v2.db            (fichier SQLite, 348 160 octets - base active référencée par database.py)
├── .vscode/settings.json         - configure l'interpréteur Python du workspace vers venv/bin/python
└── .gitignore
```

Note : les fichiers `.db` sont présents physiquement sur le disque mais le pattern `*.db` du `.gitignore` les exclut du suivi git - ils ne sont donc pas versionnés (confirmé par `git status`, aucun fichier `.db` n'apparaît).

Rôle en une phrase de chaque fichier significatif :

| Fichier | Rôle |
|---|---|
| `main.py` | Déclare l'application FastAPI, le middleware CORS, le hashing de mot de passe, et toutes les routes REST (stores, boxes, users, login, orders, community-meals, community-orders) ainsi qu'une tâche de fond asynchrone de nettoyage. |
| `models.py` | Définit les 5 tables SQLAlchemy (`User`, `Store`, `Box`, `Order`, `CommunityMeal`, `CommunityOrder` - 6 classes) et leurs relations ORM. |
| `database.py` | Crée le moteur SQLAlchemy pointant vers `sqlite:///./soutrafood_v2.db` et expose la dépendance `get_db()`. |
| `schemas.py` | Définit les schémas Pydantic `*Create`/`*Update`/`*Response` utilisés pour valider les requêtes et sérialiser les réponses de l'API. |
| `index.html` | Page principale grand public : landing page, modale login/register, catalogue de paniers, section "Coin des Voisins", flux de commande et de paiement Mobile Money simulé. |
| `business.html` | Dashboard partenaire : liste/ajout/édition/suppression des paniers pour un magasin (identifié par une constante `STORE_ID` codée en dur, voir section 8). |
| `profile.html` | Page profil utilisateur connecté : historique des commandes, notation, mes plats "Coin des Voisins", QR code de retrait, déconnexion. |
| `DESIGN.md` | Document de charte graphique (règles Tailwind) - pas du code exécutable. |

Aucun fichier JavaScript séparé : tout le JS est inline dans des balises `<script>` à l'intérieur des fichiers HTML.

---

## 3. Dépendances

### Contenu de `requirements.txt`
Le fichier fait **328 lignes** et correspond à un export brut d'un environnement **conda "anaconda-navigator"** complet (`pip freeze` ou équivalent conda), pas à une liste de dépendances du projet. Il contient des centaines de paquets sans rapport avec SoutraFood (`jupyter`, `spyder`, `torch==1.12.1`, `scikit-learn`, `discord.py==2.3.2`, `Scrapy`, etc.), et de nombreuses lignes au format `paquet @ file:///chemin/local/...` qui référencent des chemins de build conda locaux à la machine d'origine - **ce fichier est inutilisable tel quel pour réinstaller l'environnement sur une autre machine** (les URLs `file://` ne sont pas résolvables ailleurs).

Les seules lignes en rapport direct avec le projet parmi les 328 :
```
bcrypt @ file:///tmp/abs_6fpe92qzzo/croots/recipe/bcrypt_1659554336150/work
SQLAlchemy @ file:///tmp/abs_18b3238f-9c23-4182-a392-63af30a93c1er8j_yw60/croots/recipe/sqlalchemy_1657867856580/work
```
**`fastapi`, `uvicorn`, `pydantic` et `passlib` ne figurent nulle part dans `requirements.txt`**, alors qu'ils sont importés et utilisés dans `main.py`, `database.py` et `schemas.py`.

### Écart déclaré vs réellement utilisé
Imports réels trouvés dans le code Python (`main.py`, `models.py`, `database.py`, `schemas.py`) :
- `fastapi` (FastAPI, Depends, HTTPException, status, Query, CORSMiddleware) - **absent de requirements.txt**
- `sqlalchemy` (create_engine, sessionmaker, Session, types ORM) - présent (via export conda, version différente de celle installée localement)
- `passlib` (CryptContext) - **absent de requirements.txt**
- `pydantic` (BaseModel, ConfigDict, Field) - **absent de requirements.txt**
- `uvicorn` (nécessaire pour lancer le serveur, pas importé dans le code mais requis en pratique) - **absent de requirements.txt**
- Modules standard : `random`, `string`, `asyncio`, `datetime`, `typing` - inutile de les déclarer.

### Versions réellement installées dans le venv local
Vérifiées via `importlib.metadata` sur `venv/bin/python` :
| Paquet | Version installée |
|---|---|
| fastapi | 0.135.3 |
| uvicorn | 0.44.0 |
| sqlalchemy | 2.0.49 |
| pydantic | 2.12.5 |
| passlib | 1.7.4 |
| **bcrypt** | **4.0.1** |
| python-multipart | **non installé** |

### Version de Python et environnement
- `python3 --version` (système) : **Python 3.10.9**
- `venv/pyvenv.cfg` : `home = /home/sycy0911/anaconda3/bin`, `version = 3.10.9`, `include-system-site-packages = false` - le venv du projet a été créé à partir de l'interpréteur **Anaconda base**, pas d'un Python système autonome.
- `venv/bin/pip` est absent (seuls `bin/` et `include/` existent dans le venv, pas de `pip` fonctionnel constaté lors du test `venv/bin/pip check`), donc `pip check` n'a pas pu être exécuté pour détecter des conflits de dépendances.
- Un environnement conda `base` est actif par défaut sur la machine (`conda` disponible, `$CONDA_DEFAULT_ENV=base`).

---

## 4. Configuration & secrets

- **Aucun fichier `.env` ni `.env.example`** trouvé dans le projet.
- **Aucune variable d'environnement** n'est lue nulle part dans le code Python (aucun `os.environ` / `os.getenv` trouvé dans `main.py`, `database.py`, `models.py`, `schemas.py`).
- **URL de base de données codée en dur** dans `database.py:5` : `SQLALCHEMY_DATABASE_URL = "sqlite:///./soutrafood_v2.db"` - identique en local et en production, aucun mécanisme de bascule.
- **URL de l'API backend codée en dur, répétée dans chaque appel `fetch()`** des trois pages HTML (`index.html`, `business.html`, `profile.html`), sans variable de configuration centralisée ni fichier de config JS. Au total 16 occurrences de l'URL en dur relevées dans les 3 fichiers HTML (état actuel, après les modifications non commitées) :
  - `https://soutrafood-api.onrender.com/...` partout dans `business.html` (3 occurrences) et `profile.html` (7 occurrences), ainsi que dans `index.html` (6 occurrences).
- **Mécanisme de bascule local/prod actuel** : confirmé par le diff non commité (section 1) - il s'agit d'un **remplacement manuel de texte** (`http://127.0.0.1:8000` → `https://soutrafood-api.onrender.com`) directement dans le code source HTML avant chaque déploiement, répété dans chaque fichier et chaque appel `fetch`. Aucun fichier de configuration, aucune variable JS globale, aucun `.env` ne pilote ce choix.
- **Constante métier codée en dur** : `business.html:279` - `const STORE_ID = 1;` - le dashboard partenaire est câblé en dur sur le magasin d'id `1`, sans mécanisme de sélection ou d'authentification du magasin.
- Aucune clé API, secret, token ou mot de passe en clair détecté dans le code source (recherche `TODO|FIXME|hardcod` et recherche des URLs n'a rien remonté de ce type).
- QR code généré côté client via un appel à un service tiers public non authentifié : `https://api.qrserver.com/v1/create-qr-code/...` (dans `index.html` et `profile.html`), avec des données statiques (`data=SoutraFood`, `data=SoutraFoodCommunity`) - pas de génération dynamique liée à la commande réelle constatée sur ces lignes précises.

---

## 5. Architecture backend réelle

### Framework et fichiers
FastAPI (`app = FastAPI(title="SoutraFood API")`), un seul fichier de routes `main.py`, pas de routers séparés (`APIRouter`), pas de dossier `routes/` ou `api/`.

### Configuration CORS exacte (main.py, lignes 26-32)
```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],       # En developpement, on autorise tout
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```
Constat factuel : `allow_origins=["*"]` **et** `allow_credentials=True` sont actifs simultanément dans le code actuel.

### Version de bcrypt réellement installée
`bcrypt==4.0.1` dans le venv local (voir section 3), utilisé via `passlib.context.CryptContext(schemes=["bcrypt"], deprecated="auto")` dans `main.py:34`.

### Liste exhaustive des routes exposées (toutes dans `main.py`)

| Méthode | Path | Ligne | Description (docstring/rôle) |
|---|---|---|---|
| GET | `/` | 48 | Message de bienvenue / healthcheck |
| POST | `/stores/` | 57 | Crée un magasin |
| GET | `/stores/` | 68 | Liste tous les magasins |
| POST | `/boxes/` | 79 | Crée un panier (avec validation `prix_reduit < prix_original`) |
| GET | `/boxes/` | 92 | Liste tous les paniers |
| PUT | `/boxes/{box_id}` | 99 | Modifie un panier existant |
| DELETE | `/boxes/{box_id}` | 123 | Supprime un panier |
| POST | `/users/` | 139 | Crée un utilisateur (vérifie unicité du téléphone, hash le mot de passe) |
| GET | `/users/` | 161 | Liste tous les utilisateurs |
| POST | `/login/` | 167 | Authentifie un utilisateur (téléphone + mot de passe) |
| POST | `/orders/` | 181 | Crée une commande (vérifie stock, génère un code de retrait à 6 caractères, décrémente le stock) |
| GET | `/orders/` | 221 | Liste toutes les commandes |
| POST | `/orders/{order_id}/rate` | 227 | Note une commande |
| POST | `/community-meals/` | 244 | Crée un plat "Coin des Voisins" |
| GET | `/community-meals/` | 257 | Liste les plats disponibles (`quantite_dispo > 0`) |
| POST | `/community-orders/` | 261 | Réserve un plat communautaire (empêche l'auto-réservation, génère un code) |
| DELETE | `/community-meals/{meal_id}` | 304 | Supprime un plat (vérifie que `user_id` == propriétaire) |

Aucune route n'utilise de dépendance d'authentification par token/session (`Depends(get_current_user)` ou équivalent) - toutes les routes sont accessibles sans jeton, la seule "protection" observée est une vérification manuelle d'égalité d'ID (`user_id`) passée en paramètre de requête ou de corps, par exemple `DELETE /community-meals/{meal_id}?user_id=...` (ligne 305-311) ou `DELETE /community-meals/{meal_id}` : le `user_id` autorisant la suppression est fourni par le client lui-même, sans vérification cryptographique de session.

### Tâche de fond
`main.py:317-336` : une coroutine `cleanup_community_meals()` tourne en boucle infinie (`asyncio.sleep(900)`, soit 15 minutes) et purge le champ `photo_base64` des plats communautaires fermés depuis plus de 3 heures. Lancée au démarrage via l'event `startup` (API `@app.on_event("startup")`, syntaxe FastAPI dépréciée en faveur de `lifespan`).

### Modèles SQLAlchemy (`models.py`)
6 classes déclarées avec `DeclarativeBase` (syntaxe SQLAlchemy 2.0 `Mapped`/`mapped_column`) :

- **User** (`users`) : `id`, `nom_complet`, `telephone` (unique, indexé), `mot_de_passe_hash`. Relations : `orders`, `community_meals`, `community_orders`.
- **Store** (`stores`) : `id`, `nom`, `adresse`, `telephone_gerant`, `latitude`/`longitude` (optionnels). Relation : `boxes`.
- **Box** (`boxes`) : `id`, `store_id` (FK), `titre`, `photo_base64` (optionnel), `prix_original`, `prix_reduit`, `quantite_dispo`, `heure_recuperation`. Relations : `store`, `orders`.
- **Order** (`orders`) : `id`, `user_id` (FK), `box_id` (FK), `date_commande` (défaut `datetime.utcnow`), `statut` (défaut `"en_attente"`), `code_validation` (String(6)), `note` (optionnel). Relations : `user`, `box`.
- **CommunityMeal** (`community_meals`) : `id`, `user_id` (FK), `titre`, `photo_base64` (optionnel), `quantite_dispo`, `zone`, `adresse_exacte`, `description`, `date_creation`, `date_fermeture` (optionnel). Relations : `user`, `orders`.
- **CommunityOrder** (`community_orders`) : `id`, `user_id` (FK), `meal_id` (FK), `code_validation` (String(6)). Relations : `user`, `meal`.

### Schémas Pydantic (`schemas.py`)
13 classes, organisées par entité (`User`, `Store`, `Box`, `Order`, `CommunityMeal`/`CommunityOrder`), pattern `*Create` / `*Update` / `*Response` cohérent. Points notables :
- `UserResponse` exclut volontairement `mot_de_passe_hash`.
- `CommunityMealResponse` exclut volontairement `adresse_exacte` et `date_fermeture` (commentaire dans le code : "par sécurité").
- `BoxCreate.quantite_dispo` et `BoxUpdate.quantite_dispo` sont bornés à `le=200` (validation Pydantic `Field`).
- Tous les schémas de réponse utilisent `model_config = ConfigDict(from_attributes=True)` (Pydantic v2, mapping direct depuis les objets ORM).

---

## 6. Architecture frontend réelle

### Pages HTML et rôle

| Page | Rôle |
|---|---|
| `index.html` | Landing page publique + application cliente complète : slider hero, modale login/register, catalogue de paniers (`/boxes/`), section "Coin des Voisins" (liste + réservation), simulateur de paiement Mobile Money, gestion de session via `localStorage`. |
| `business.html` | Dashboard "Espace Partenaire" pour la gestion des paniers d'un magasin unique (id codé en dur, voir section 4). CRUD complet sur `/boxes/`. |
| `profile.html` | Profil utilisateur connecté : historique de commandes avec notation, gestion des plats "Coin des Voisins" créés par l'utilisateur, affichage d'un QR code, déconnexion. |

### Appels API
Chaque page appelle l'API via `fetch()` natif (pas de bibliothèque HTTP externe type Axios). L'URL de base est **codée en dur et répétée à chaque appel** (pas de constante centralisée `API_BASE_URL` ni de fichier de config partagé entre les 3 pages) :
- `index.html` : 6 appels `fetch()` vers `https://soutrafood-api.onrender.com/...` (login/register, boxes, community-meals, orders, community-orders).
- `business.html` : 3 appels `fetch()` (boxes GET/PUT/POST/DELETE).
- `profile.html` : 7 appels `fetch()` (community-meals, users, orders, rate, delete).

Aucune fonction JS partagée entre les 3 pages (pas de fichier `.js` externe) : toute logique (fetch, rendu DOM, gestion de session) est dupliquée dans chaque fichier HTML.

### Gestion de session
Basée sur `localStorage`, clé `soutrafood_user_id` :
- Écrite dans `index.html` après login/register réussi (`localStorage.setItem('soutrafood_user_id', data.id)`).
- Lue dans `index.html` (4 endroits) et `profile.html` (3 endroits) pour identifier l'utilisateur courant.
- Supprimée dans `profile.html` lors de la déconnexion (`localStorage.removeItem('soutrafood_user_id')`).
- **`business.html` ne lit ni n'écrit jamais `localStorage`** et ne contient aucune vérification de session, mot de passe ou jeton - le dashboard partenaire est accessible en ouvrant simplement l'URL, sans authentification d'aucune sorte.

### Dépendances JS/CSS externes
- **Tailwind CSS via CDN "play"** (`<script src="https://cdn.tailwindcss.com"></script>`) dans les 3 pages - pas de build Tailwind, pas de `tailwind.config.js`, pas de purge CSS (usage non recommandé par Tailwind en production, mais c'est l'état actuel constaté).
- **Google Fonts** (police "Poppins") via `<link href="https://fonts.googleapis.com/...">` dans `index.html` et `profile.html`.
- **api.qrserver.com** (génération de QR code côté image, service tiers public) dans `index.html` et `profile.html`.
- Aucun framework JS (pas de React/Vue/Angular), pas de bundler (pas de `package.json` trouvé à la racine), tout le JS est vanilla et inline.

---

## 7. Tests

**Aucun test automatisé n'existe dans le projet.** Recherche exhaustive (`find . -iname "*test*"`, hors `venv` et `.git`) : aucun fichier, aucun dossier `tests/`, aucune configuration `pytest.ini`/`pyproject.toml` avec section test. `pytest` est présent dans le dump `requirements.txt` (`pytest==7.1.2`) mais provient de l'export conda global, aucune trace de son utilisation réelle sur ce projet (pas de fichier de test à exécuter). Confirmation explicite : **il n'existe aucune suite de tests, unitaire ou d'intégration, pour ce projet à ce jour.**

---

## 8. Dette technique

### TODO / FIXME / commentaires signalant un problème connu
Recherche `TODO|FIXME|HACK|XXX` sur tout le code source : **aucune occurrence réelle trouvée.** Les seuls résultats remontés par la recherche automatique (`XXXXXX`) sont des placeholders visuels de QR code/code secret dans le HTML (`<p id="qr-secret-code">XXXXXX</p>`), sans rapport avec un TODO de développement.

### Absence de mécanisme d'authentification pour `business.html`
Le dashboard partenaire (`business.html`) n'a **aucune barrière d'accès** : ni login, ni mot de passe, ni vérification de session. Il expose en lecture/écriture/suppression tous les paniers d'un `store_id` codé en dur (`STORE_ID = 1`), accessible à quiconque connaît/ouvre l'URL de la page.

### Autorisation applicative faible côté API
Les routes de suppression (`DELETE /community-meals/{meal_id}`) et d'accès aux ressources d'un utilisateur ne s'appuient pas sur un jeton de session vérifié côté serveur, mais sur un `user_id` transmis par le client lui-même dans les paramètres de requête - un client peut passer n'importe quel `user_id` sans preuve d'identité (pas de JWT, pas de cookie de session signé, pas de middleware d'authentification FastAPI de type `OAuth2PasswordBearer`).

### CORS potentiellement incohérent
`allow_origins=["*"]` combiné à `allow_credentials=True` (voir section 5) - configuration jugée sensible par les standards CORS (le spec W3C interdit normalement la combinaison wildcard + credentials côté navigateur ; le comportement réel dépend de l'implémentation Starlette/FastAPI). Point factuel à vérifier lors de la refonte.

### Bascule de configuration manuelle et source de bugs
Le mécanisme observé de bascule dev/prod (remplacement manuel de chaînes `http://127.0.0.1:8000` par `https://soutrafood-api.onrender.com` dans 3 fichiers HTML à la fois, 16 occurrences au total) est fragile : le diff non commité au moment de l'audit montre que cette bascule est faite à la main avant chaque déploiement, ce qui est source d'erreurs (oubli d'une occurrence, incohérence entre pages).

### `requirements.txt` non fonctionnel
Fichier de 328 lignes issu d'un export d'environnement conda global (voir section 3), contenant des centaines de paquets sans rapport avec le projet et des chemins `file://` locaux à la machine de développement. **Il ne peut pas être utilisé tel quel pour provisionner un environnement de déploiement** (ex. Render) de façon fiable - d'ailleurs il omet `fastapi`, `uvicorn`, `pydantic` et `passlib`, qui sont pourtant strictement nécessaires au fonctionnement de `main.py`.

### Duplication de code frontend
Les 3 fichiers HTML dupliquent chacun leur propre logique de fetch, de gestion d'erreurs, et de constante d'URL d'API - aucune mutualisation (pas de fichier `.js` partagé, pas de module commun).

### Événement de démarrage FastAPI en syntaxe dépréciée
`@app.on_event("startup")` (main.py:334) utilise l'API évènementielle dépréciée de FastAPI au profit du pattern `lifespan` recommandé dans les versions récentes (FastAPI 0.135.3 est installée, qui supporte `lifespan`).

### Bases de données locales multiples
Deux fichiers `.db` coexistent sur le disque (`soutrafood.db` et `soutrafood_v2.db`), mais seul `soutrafood_v2.db` est référencé par `database.py`. `soutrafood.db` semble être un résidu d'une version antérieure du schéma (nom de fichier cohérent avec la présence historique d'un `soutrafood.db` dans les tout premiers commits).

### Écarts entre le "contexte connu" fourni et l'état réel du code
| Point du contexte fourni | Constat réel |
|---|---|
| "bcrypt figé à 3.2.2 pour un bug de compatibilité connu" | Version **réellement installée dans le venv local : bcrypt 4.0.1**. Aucune référence à `bcrypt==3.2.2` trouvée nulle part (ni dans `requirements.txt`, qui ne pin aucune version exploitable pour bcrypt, ni dans le venv). |
| "CORS en `allow_origins=["*"]` + `allow_credentials=False`" | Le code actuel a `allow_origins=["*"]` **et `allow_credentials=True`** (main.py:29), pas `False`. |
| "DB SQLite locale (soutrafood_v2.db), non persistante en prod (Render free tier)" | Confirmé pour le nom de fichier et l'usage local ; le caractère non-persistant en prod n'a pas pu être vérifié depuis ce dépôt local (aucune configuration Render trouvée dans le repo - pas de `render.yaml`, pas de `Procfile`). |
| "Session via localStorage" | Confirmé pour `index.html` et `profile.html`, mais **`business.html` n'utilise aucun mécanisme de session** (ni localStorage ni autre). |
| "Aucun test automatisé identifié" | Confirmé. |
| "Pas de dossier `.agents/rules/`" | Confirmé, aucun dossier de ce nom trouvé. |
| Non mentionné dans le contexte connu | `requirements.txt` est un export conda global inutilisable, omettant les dépendances réelles du projet (fastapi, uvicorn, pydantic, passlib). |
| Non mentionné dans le contexte connu | Absence totale de fichier `.env`/variables d'environnement : toute la configuration (DB, URL API) est codée en dur dans le source. |
| Non mentionné dans le contexte connu | `business.html` n'a aucune authentification et expose un `STORE_ID` codé en dur. |

---

## 9. Environnement d'exécution

### Commande pour lancer le projet en local aujourd'hui
Aucun script de lancement (`run.sh`, `Makefile`, `Procfile`) ni bloc `if __name__ == "__main__": uvicorn.run(...)` n'existe dans `main.py`. Le lancement local implique donc, d'après la structure du code (`app = FastAPI(...)` exposé au niveau module dans `main.py`) :
```bash
uvicorn main:app --reload
```
exécuté depuis la racine du projet avec l'environnement virtuel `venv` activé (celui-ci contient `fastapi`, `uvicorn`, `sqlalchemy`, `pydantic`, `passlib`, `bcrypt` - versions listées en section 3). Le frontend, lui, n'a pas de serveur dédié : les fichiers `.html` sont ouverts directement (double-clic / `file://`) ou servis statiquement (Netlify en prod) ; en dev local, les appels `fetch()` pointaient vers `http://127.0.0.1:8000` avant la bascule manuelle observée dans le diff non commité (section 1 et 4).

### OS / environnement
- OS de la machine d'audit : **Ubuntu 24.04.4 LTS** (noyau `6.8.0-139-generic`, x86_64).
- Python système : 3.10.9.
- Le `venv/` du projet est construit à partir de l'interpréteur **Anaconda base** (`home = /home/sycy0911/anaconda3/bin` dans `venv/pyvenv.cfg`), avec `include-system-site-packages = false`.
- Un environnement conda `base` est actif en parallèle sur la machine (`$CONDA_DEFAULT_ENV=base`), source probable de la contamination du `requirements.txt` par des centaines de paquets non liés au projet (export réalisé depuis l'environnement conda global plutôt que depuis le venv dédié).
- `venv/bin/pip` n'a pas pu être localisé/exécuté lors de l'audit (le venv ne semble contenir qu'un sous-ensemble minimal de `bin/`), empêchant la vérification `pip check` de cohérence des dépendances installées.

---

## Résumé des écarts constatés vs contexte connu

1. **bcrypt** : contexte annonçait figé à `3.2.2` → réellement installé en `4.0.1`, et `requirements.txt` ne pin aucune version utilisable de bcrypt.
2. **CORS** : contexte annonçait `allow_credentials=False` → code réel : `allow_credentials=True` combiné à `allow_origins=["*"]`.
3. **Session frontend** : contexte annonçait "session via localStorage" de façon générale → vrai pour `index.html`/`profile.html`, faux pour `business.html` qui n'a aucune session ni authentification.
4. **`requirements.txt`** : non mentionné comme problématique dans le contexte connu, mais s'avère être un export conda global de 328 paquets, inutilisable pour reproduire l'environnement, et omettant `fastapi`, `uvicorn`, `pydantic`, `passlib`.
5. **Configuration/secrets** : non mentionné dans le contexte connu - absence totale de `.env`, toute la configuration (URL DB, URL API) est en dur dans le code source, avec bascule dev/prod faite manuellement par édition de texte dans 3 fichiers HTML.
6. **Authentification `business.html`** : non mentionné dans le contexte connu - le dashboard partenaire n'a aucune protection d'accès et utilise un `STORE_ID` codé en dur.
7. **Tests** : confirmé conforme au contexte connu (aucun test automatisé).
8. **`.agents/rules/`** : confirmé conforme au contexte connu (dossier absent).
