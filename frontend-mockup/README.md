# Maquette visuelle React - SoutraFood (Phase 4a)

Exploration de direction visuelle pour la future migration du frontend vers React.
**Dossier isolé, aucune donnée réelle, aucun appel API** - tout est branché sur des
données factices (`src/data/mockData.js`) reprenant la forme des modèles backend
(`User`, `Store`, `Box`, `Order`, `CommunityMeal`).

## Lancer la maquette

```bash
cd frontend-mockup
npm install
npm run dev
```

Ouvrir **http://localhost:5173**

Le port 5173 a été choisi après vérification (`~/dev/PORTS.md` + `ss -tuln` +
`docker ps`) : il ne rentre pas en conflit avec l'API (8010) ni le frontend
actuel (8090) de SoutraFood.

## Navigation dans la maquette

Une barre fine en haut de l'écran ("Vue client" / "Vue partenaire") permet de
basculer entre les 4 écrans - elle ne fait pas partie de l'app réelle, c'est
un outil de démo pour cette exploration :

- **Vue client** → onglets en bas : Paniers (accueil), Voisins (Coin des
  Voisins), Profil (mes commandes).
- **Vue partenaire** → Dashboard commerçant (paniers actifs, réservations,
  revenu estimé).

## Direction visuelle

- **Orange `#f97316` inchangé** - couleur de marque déjà utilisée dans
  `index.html`/`business.html`/`profile.html`, cohérente avec les photos
  réelles de `assets/hero/`.
- **`stone` à la place de `slate`** pour les neutres - un gris chaud plutôt
  que le gris-bleu froid par défaut des dashboards SaaS.
- **Vert olive personnalisé** (`olive-*`, défini dans `src/index.css`) à la
  place du vert "succès" générique, pour les badges économies/statut.
- **Aucune webfont** - stack système uniquement, pour rester léger sur les
  connexions data du marché ivoirien.

## Périmètre

Maquette exploratoire : pas de tests automatisés, pas de routing (un simple
`useState` suffit pour 4 écrans), pas d'appel réseau. La vraie migration
(branchement sur l'API JWT existante) se fera dans une session dédiée.
