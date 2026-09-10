# Dette — index consolidé

Un seul endroit pour savoir "qu'est-ce qui reste", sans ouvrir chaque
plan séparément. Chaque ligne pointe vers sa source — le détail vit là-bas,
pas ici. Rien n'est dupliqué ni supprimé des fichiers sources. Liste des
seuls points **encore ouverts** au moment de la rédaction (2026-09-09) —
un point résolu depuis disparaît d'ici, même si le fichier source qui l'a
introduit ne le dit pas encore explicitement (ex. `PLAN_AUTH.md` §6 liste
encore "rate limiting"/"en-têtes de sécurité" comme dette : les deux sont
résolus depuis, voir commit `2800db0`).

Mis à jour au fil de l'eau, à chaque chantier qui ferme ou ouvre un point —
pas seulement en fin de projet.

---

## Sécurité

- **MFA absent.** → `PLAN_AUTH.md` §6
- **`POST /stores/` sans vérification de légitimité** — n'importe qui peut créer un faux commerce partenaire. → `PLAN_AUTH.md` §6, section 3 (table de classification des routes)
- **Pas de refresh token** — sessions 7j (user) / 24h (store) sans rotation, décision assumée tant que le volume reste faible. → `ARCHITECTURE_FRONTEND.md` §3, `PLAN_MIGRATION_FRONTEND.md` §6
- **Reset de mot de passe toujours manuel** (Option C, script admin) — pas de self-service SMS OTP. → `DECISIONS.md`
- **Pas de migrations DB versionnées** (`Base.metadata.create_all()` seul, pas d'Alembic). → `PLAN_AUTH.md` §2.2bis
- **Aucune CI configurée** — tests/scan de secrets/audit de dépendances non exécutés automatiquement avant merge (existent et passent en local, juste pas branchés). → pas de doc dédié, trouvé lors de l'audit `.agents/rules/` de cette session
- **Pas de suivi d'erreurs centralisé** (Sentry ou équivalent) — erreurs applicatives non gérées ne remontent qu'aux logs locaux. → pas de doc dédié, même audit
- **Dependabot/Renovate non configuré.** → pas de doc dédié, même audit

## Légal

- **Documents légaux (CGU, confidentialité, mentions légales) sont des brouillons factices** — structure cohérente avec les données réellement collectées, mais explicitement PAS conformes RGPD/ARTCI, pas de déclaration ARTCI, pas de Correspondant à la protection des données, pas de mécanisme de consentement. → commit `397216d`, bandeau visible dans l'UI de chaque document
- **Liens Footer "Notre mission"/"Devenir partenaire" toujours morts** (`href="#"`) — seuls CGU/Confidentialité/Mentions légales ont été raccordés. → `frontend-mockup/src/components/Footer.jsx`

## Produit

- **Paiement Mobile Money réel non branché** — reste simulé, décision explicite. → `PLAN_MIGRATION_FRONTEND.md` §6
- **Pas de route publique pour résoudre un nom d'affichage sur le Coin des Voisins** — libellé générique "Un voisin du quartier" en attendant. → `PLAN_MIGRATION_FRONTEND.md` §0bis et §6
- **Action "dupliquer un panier"** (dashboard partenaire, persona Kouassi). → `ARCHITECTURE_FRONTEND.md` §6 (dette `/impeccable critique`)
- **Explication du concept "panier surprise" avant engagement** (persona Jordan). → `ARCHITECTURE_FRONTEND.md` §6
- **Différenciation visuelle B2B (dashboard) vs B2C (app consommateur).** → `ARCHITECTURE_FRONTEND.md` §6
- **Hiérarchie typographique plate sur l'écran Profil.** → `ARCHITECTURE_FRONTEND.md` §6
- **PWA non construite.** → `PLAN_AUTH.md` §6
- **2 placeholders SVG sur le Coin des Voisins** (Riz sauce graine maison, Attiéké poisson braisé) en attendant 2 vraies photos à fournir par l'utilisateur — ne pas les remplacer par des images trouvées en ligne sans licence vérifiée. → `scripts/seed_demo_data.py`

## Technique

- **Formulaires : `autoComplete` absent, erreurs de validation non associées au champ fautif.** → `ARCHITECTURE_FRONTEND.md` §2 "Manque encore"
- **Accessibilité modales/toasts : `role`/`aria-modal`/focus trap/`aria-live` absents** (l'Échap, elle, est déjà gérée) — **confirmé empiriquement** par un parcours clavier complet sur le flux de réservation (PaymentModal) le 2026-09-10 : à l'ouverture, le focus reste sur le bouton "Réserver" sous-jacent, et Tab traverse encore 4 boutons de la page derrière la modale avant d'atteindre "Fermer" puis les moyens de paiement — pas seulement suspecté, mesuré. → `ARCHITECTURE_FRONTEND.md` §5
- **Audit de contraste non exhaustif** — seules 3 instances nommées par le rapport `/impeccable critique` ont été corrigées. → `ARCHITECTURE_FRONTEND.md` §5
- **`sitemap.xml` et schema.org par panier/plat individuel** — bloqués par l'absence de routeur, pas construits avant. → `ARCHITECTURE_FRONTEND.md` §6 "Dette SEO/GEO"
- **Isolation des vérifications Playwright contre le Postgres local** — pas de base de test séparée pour l'instant (jugé disproportionné vu le volume actuel de vérifications manuelles) ; process retenu : relancer `scripts/seed_demo_data.py` après toute session de vérification manuelle pour repartir d'un état propre. → `scripts/seed_demo_data.py`
