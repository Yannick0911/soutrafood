# SoutraFood

Plateforme de mise en relation entre commerces et voisinage autour de
"paniers surprise" anti-gaspillage : un espace partenaire B2B (dashboard
commerce) pour écouler les invendus, et un espace consommateur B2C ("Le
Coin des Voisins") pour partager des plats gratuitement entre voisins.
Paiement Mobile Money prévu mais encore simulé.

## Stack technique

**Backend** — Python, [FastAPI](https://fastapi.tiangolo.com/) + Uvicorn,
SQLAlchemy 2.0 sur PostgreSQL (`psycopg2-binary`), Pydantic v2,
authentification JWT (`PyJWT` + `passlib`/`bcrypt`), rate limiting
(`slowapi`). Tests : `pytest` (suite dans `tests/`), `locustfile.py` pour
les tests de charge.

**Frontend** — deux fronts coexistent actuellement :
- `frontend-mockup/` : React 19 + Vite + Tailwind CSS 4, tests `vitest`.
  C'est le frontend actif en développement (voir
  `docs/ARCHITECTURE_FRONTEND.md`).
- `index.html` / `business.html` / `profile.html` (+ `static/`) : ancien
  frontend statique HTML/JS, toujours servi en parallèle pendant la
  migration vers `frontend-mockup/` (voir `docs/PLAN_MIGRATION_FRONTEND.md`).

**CI** — GitHub Actions : suite `pytest` + scan de secrets `gitleaks`
(voir `.github/workflows/ci.yml`). Localement, un hook pre-commit/pre-push
`gitleaks` (+ `pip-audit` en pre-push) est également installé
(`.pre-commit-config.yaml`).

## Installation et lancement local

Prérequis : Python 3.10+, Node.js (pour `frontend-mockup/`), Docker (pour
PostgreSQL).

1. **Base de données PostgreSQL locale** (via Docker) :

   ```bash
   cp .env.example .env
   # éditer .env : définir POSTGRES_PASSWORD et générer SECRET_KEY avec
   # python -c "import secrets; print(secrets.token_hex(32))"
   docker compose up -d
   ```

2. **Backend** (API FastAPI, port 8010 dans cette configuration locale) :

   ```bash
   python -m venv venv && source venv/bin/activate
   pip install -r requirements.txt
   uvicorn main:app --reload --port 8010
   ```

   Les tables sont créées automatiquement au démarrage
   (`Base.metadata.create_all`).

3. **Frontend actif** (`frontend-mockup/`, Vite, port 5173 par défaut) :

   ```bash
   cd frontend-mockup
   npm install
   npm run dev
   ```

   `CORS_ORIGINS` dans `.env` doit inclure l'origine du frontend utilisé
   (`http://localhost:5173` pour `frontend-mockup/`,
   `http://127.0.0.1:8090` pour l'ancien frontend statique servi via
   `python -m http.server 8090`).

4. **Tests** :

   ```bash
   pytest                        # backend
   cd frontend-mockup && npm test  # frontend (vitest)
   ```

## Déploiement

Aucun déploiement cloud actif actuellement — le déploiement (Postgres
managé, Render, Netlify) a été mis en stand-by au profit d'un
fonctionnement 100 % local (voir `docs/PLAN_FONDATIONS.md`). Un dépôt
GitHub privé existe (`Yannick0911/soutrafood`), sans hébergement associé
pour l'instant.

## Captures d'écran

Aucune capture ou GIF de l'interface n'est disponible dans ce dépôt à ce
jour (seules des photos de produits de démo existent, dans
`scripts/demo_photos/`). À ajouter lors d'une prochaine session si
souhaité.

## Documentation

Documentation technique, décisions, dette et plans détaillés dans
[`docs/`](docs/) : état du projet dans [`PROJECT_STATUS.md`](PROJECT_STATUS.md)
(à lire en premier).
