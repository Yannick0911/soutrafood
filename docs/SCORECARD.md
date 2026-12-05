# Scorecard - état actuel (2026-09-10)

Chiffres recompilés pour cette date, pas repris d'une session précédente.
Contexte : `PLAN_DURCISSEMENT_LOCAL.md` (13/13 checkpoints clos),
`PLAN_FIABILITE_VOISINS.md` (clos), correctif de la nav du bas
(`3848a36`, trouvé en préparant la démo distante du jour même).

---

## Performance - Lighthouse (build de production, mesuré aujourd'hui)

Mesuré contre le build servant l'API **locale** (`127.0.0.1:8010`), pas via
le tunnel de démo - la latence réseau du tunnel aurait faussé les chiffres
de performance de l'app elle-même.

| Catégorie | Score |
|---|---|
| Performance | **99/100** |
| Accessibilité | **93/100** |
| Bonnes pratiques | **100/100** |
| SEO | **100/100** |

| Métrique | Valeur |
|---|---|
| LCP (Largest Contentful Paint) | 1,6 s |
| CLS (Cumulative Layout Shift) | 0 |
| TBT (Total Blocking Time) | 20 ms |
| Speed Index | 1,4 s |
| Time to Interactive | 1,6 s |

Cohérent avec la mesure du Checkpoint 7 (`PLAN_DURCISSEMENT_LOCAL.md`,
commit `121ed70` : perf 0.99, LCP 1,6s, CLS 0) - pas de régression depuis,
malgré les cartes "photo dominante" ajoutées depuis (images plus grandes,
en base64 directement dans la réponse API).

**Seul point non parfait** : accessibilité 93/100, un seul audit en échec -
`color-contrast`. Cohérent avec la dette déjà connue et non exhaustive
(voir `DETTE.md` § Technique, "Audit de contraste non exhaustif").

Rapport complet : `lighthouse-report.report.html` (scratchpad de session,
non commité - à relancer si besoin, procédure : `vite build` + `vite
preview`, Lighthouse CLI contre le port local).

---

## Design - rapport `/impeccable critique`

**Dernier rapport** : `IMPECCABLE_CRITIQUE.md`, daté du 2026-09-09. Score
**26/40 (Acceptable)**, 0 P0, 2 P1, 3 P2.

**Verdict sur la fraîcheur - à relancer, pas à considérer à jour tel
quel.** Depuis ce rapport, **17 commits** ont touché `frontend-mockup/src/`
(cartes "photo dominante", identité visuelle olive dédiée au Coin des
Voisins, correctif de la carte fantôme, correctif de la nav du bas, accès
QR/code de retrait, interface du mécanisme de fiabilité...). Deux
vérifications ponctuelles faites aujourd'hui plutôt que de se fier au
score global :

- **`impeccable detect --json frontend-mockup/src` relancé** : même résultat qu'au rapport - 2 findings, tous deux les mêmes faux positifs déjà identifiés dans `StoreDashboard.jsx` (paires icône-bouton hover, lignes déplacées 308/315 → 360/368 par la croissance du fichier, mais même nature). **Aucun nouveau défaut mécanique introduit** par les changements récents.
- **P1 "Bottom tab nav has no desktop-adapted variant"** - vérifié contre le code actuel de `BottomNav.jsx` : un vrai variant desktop existe déjà (`md:static`, barre horizontale en haut de page, icône+libellé côte à côte), confirmé par capture réelle à 1440×900 plus tôt dans cette session (`CommunityScreen`, aucun grand vide gris sous une nav collée en bas). **Ce P1 semble déjà résolu dans le code actuel** - impossible de dater précisément si c'est antérieur ou postérieur au rapport (l'historique git de ce dépôt a été compacté en un commit initial le même jour), donc noté ici comme "probablement obsolète", pas confirmé comme faux.
- **P1 "Auth/login screens regress to a generic centered-card desktop pattern"** - non vérifié aujourd'hui, aucun commit récent ne touche `AuthScreen.jsx`/`StoreLoginScreen.jsx` : **probablement toujours d'actualité**.

**Recommandation** : relancer `/impeccable critique` avant de considérer le score 26/40 comme représentatif de l'état actuel - trop de surface visuelle a changé depuis pour lui faire confiance tel quel, dans un sens comme dans l'autre. Non relancé dans cette tâche (audit complet, plus lourd qu'une vérification de scorecard) - à faire dans une tâche dédiée si tu veux un score à jour.

---

## Conformité `.agents/rules/`

**Audit de fond déjà fait** (`PLAN_DURCISSEMENT_LOCAL.md` §0bis) : 6
fichiers relus intégralement contre le code réel - ~30 directives
vérifiées avec preuve, 9 devenues des checkpoints (tous clos depuis),
~8 délibérément hors périmètre (déjà dans `DETTE.md`). Rien depuis ne
change cette structure de verdict à ma connaissance (pas re-audité
directive par directive aujourd'hui - hors périmètre de ce scorecard).

**Trouvé aujourd'hui, à signaler** : la copie locale
`SoutraFood/.agents/rules/` a **divergé** de sa source
`~/dev/saas-starter-kit/.agents/rules/` sur **4 fichiers sur 6** (`00`,
`05`, `10`, `20`) - vérifié par `diff -rq`, pas supposé. Cause : les 7
leçons + la référence croisée CORS/CSP ajoutées à la source pendant
cette session (chantier fiabilité Coin des Voisins) n'ont jamais été
recopiées dans la copie locale de ce projet. Pas une régression de
conformité - juste un désynchronisme entre les deux copies, à résoudre
en recopiant les 4 fichiers si tu veux que ce projet reflète les
dernières leçons apprises.

---

## Tests (recomptés aujourd'hui)

| Suite | Résultat |
|---|---|
| Backend (`pytest`) | 111/111 verts |
| Frontend (`vitest`) | 42/42 verts |

---

## Résumé en une phrase

Performance et sécurité de base solides (99/100 Lighthouse perf, 100/100
bonnes pratiques, tests tous verts) ; le point faible mesuré aujourd'hui
reste le contraste (déjà en dette) ; le score de design (26/40) et une
partie de `.agents/rules/` datent d'avant les 17 derniers commits UI -
tous deux à rafraîchir dans une tâche dédiée avant de s'y fier comme
référence à jour.
