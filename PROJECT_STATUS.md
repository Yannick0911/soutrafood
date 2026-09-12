# PROJECT_STATUS.md

## Stack et décisions clés

**Backend** : Python, FastAPI + Uvicorn, SQLAlchemy 2.0 sur PostgreSQL
(`psycopg2-binary`), Pydantic v2, authentification JWT (`PyJWT`) +
`passlib`/`bcrypt`, `slowapi` (rate limiting). Tests : `pytest`
(111 tests), `locustfile.py` pour la charge.

**Frontend** : `frontend-mockup/` sur Vite (voir `docs/ARCHITECTURE_FRONTEND.md`).

**Décision produit** : plateforme de mise en relation commerces/voisinage
autour de "paniers surprise" (anti-gaspillage), avec un espace partenaire
B2B (dashboard commerce) et un espace consommateur B2C ("Coin des
Voisins"). Paiement Mobile Money prévu mais encore simulé (décision
explicite documentée, voir Bloquant ci-dessous).

**Décision de sécurité notable** : hook pre-commit + pre-push gitleaks
installé (scan automatique à chaque commit et avant chaque push), audit de
dépendances (`pip-audit`) exécuté en pre-push.

## État actuel

- Tests au vert au dernier comptage (`docs/SCORECARD.md`) : backend
  `pytest` 111/111, frontend `vitest` 42/42.
- Performance/qualité mesurées : 99/100 Lighthouse perf, 100/100 bonnes
  pratiques (mesure datée, voir `docs/SCORECARD.md` pour la fraîcheur exacte).
- CGU/confidentialité/mentions légales raccordées dans l'UI avec bandeau
  explicite indiquant qu'il s'agit de brouillons non conformes RGPD/ARTCI.
- Premier dépôt GitHub privé créé pour ce projet sous le compte
  `Yannick0911` (`Yannick0911/soutrafood`) dans cette même session — voir
  Phase 1 de `~/dev/CONSOLIDATION_REPORT.md`. Le remote historique
  `darkson0911/soutrafood-API` reste également configuré (`origin`).

## En cours

Rien d'identifié comme actif au-delà de la consolidation de ce fichier et
de la propagation des règles du starter kit dans cette session.

## Bloquant / en attente d'une décision utilisateur

Liste consolidée depuis `docs/DETTE.md` (points encore ouverts au 2026-09-09) :

**Sécurité**
1. MFA absent.
2. `POST /stores/` sans vérification de légitimité — création de faux
   commerces partenaires possible.
3. Pas de refresh token (sessions 7j/24h sans rotation — décision
   assumée tant que le volume reste faible).
4. Reset de mot de passe toujours manuel (script admin, pas de
   self-service SMS OTP).
5. Pas de migrations DB versionnées (`Base.metadata.create_all()` seul,
   pas d'Alembic).
6. Aucune CI configurée (tests/scan/audit existent et passent en local,
   pas branchés en automatique).
7. Pas de suivi d'erreurs centralisé (Sentry ou équivalent).
8. Dependabot/Renovate non configuré.

**Légal**
9. Documents légaux explicitement non conformes RGPD/ARTCI (brouillons).
10. Liens footer "Notre mission"/"Devenir partenaire" toujours morts.

**Produit**
11. Paiement Mobile Money réel non branché (simulé, décision explicite).
12. Pas de route publique pour résoudre un nom d'affichage sur le Coin
    des Voisins.
13. Action "dupliquer un panier" (dashboard partenaire) manquante.
14. Explication du concept "panier surprise" avant engagement manquante.
15. Différenciation visuelle B2B vs B2C à travailler.
16. Hiérarchie typographique plate sur l'écran Profil.

Détail complet et sources de chaque point : `docs/DETTE.md`
(index consolidé, mis à jour au fil de l'eau).

## Dernière session

Consolidation initiale de ce fichier à partir de `docs/DETTE.md`/`docs/SCORECARD.md`
(aucun fichier `PROJECT_STATUS.md`/`MEMORY.md` n'existait déjà à ce nom
précis). Création du dépôt `Yannick0911/soutrafood` et premier push (Phase
1), et propagation des 3 fichiers de règles du starter kit avec fusion
(pas d'écrasement) sur `25-project-conventions.md` (Phase 3) — voir
`~/dev/CONSOLIDATION_REPORT.md`.
