// Contenu FACTICE — brouillon de structure, pas un texte validé
// juridiquement. Reflète uniquement ce que le code collecte réellement
// aujourd'hui (voir main.py/models.py/schemas.py) : pas de pratique
// inventée. Le bandeau d'avertissement est affiché par LegalModal.jsx,
// pas seulement documenté ici.

export const mentionsLegales = {
  title: 'Mentions légales',
  sections: [
    {
      heading: 'Éditeur',
      body: 'SoutraFood CI ([raison sociale et forme juridique à compléter]). Adresse du siège : [à compléter]. Numéro RCCM : [à compléter].',
    },
    {
      heading: 'Directeur de publication',
      body: '[Nom à compléter]',
    },
    {
      heading: 'Contact',
      body: '[Adresse email ou numéro de contact à compléter]',
    },
    {
      heading: 'Hébergement',
      body: "[Nom et adresse de l'hébergeur à compléter selon l'infrastructure de déploiement retenue]",
    },
  ],
}

export const cgu = {
  title: "Conditions Générales d'Utilisation",
  sections: [
    {
      heading: 'Objet',
      body: 'SoutraFood met en relation des commerçants disposant d\'invendus alimentaires avec des consommateurs, sous forme de paniers vendus à prix réduit ("paniers surprise"), et permet à des particuliers de partager gratuitement des repas en trop avec leur quartier ("Le Coin des Voisins").',
    },
    {
      heading: 'Création de compte',
      body: "L'inscription consommateur requiert un nom complet, un numéro de téléphone et un mot de passe. L'inscription partenaire requiert le nom du commerce, une adresse, le téléphone du gérant et un mot de passe. Un compte est réservé à un usage personnel ou professionnel légitime.",
    },
    {
      heading: 'Réservation de panier',
      body: "La réservation d'un panier donne lieu à un paiement (simulé dans la version actuelle de l'application) et génère un code de retrait à présenter au commerçant. Le contenu exact d'un panier surprise dépend des invendus du jour du commerçant.",
    },
    {
      heading: 'Partage de repas entre voisins',
      body: "Le partage d'un plat via le Coin des Voisins est gratuit. L'adresse exacte de retrait n'est communiquée au réservataire qu'après confirmation de la réservation.",
    },
    {
      heading: 'Responsabilité',
      body: "SoutraFood agit comme intermédiaire technique. La qualité, la fraîcheur et la conformité sanitaire des produits proposés relèvent de la responsabilité du commerçant ou du particulier qui les propose.",
    },
    {
      heading: 'Résiliation',
      body: '[Mécanisme de suppression de compte à la demande de l\'utilisateur non encore implémenté dans l\'application, reste à construire.]',
    },
  ],
}

export const politiqueConfidentialite = {
  title: 'Politique de confidentialité',
  sections: [
    {
      heading: 'Données collectées',
      body: 'Compte consommateur : nom complet, numéro de téléphone, mot de passe (stocké haché avec bcrypt, jamais en clair). Compte partenaire : nom du commerce, adresse, téléphone du gérant, mot de passe haché. Données de réservation : panier ou plat concerné, code de retrait généré, date, note laissée après retrait. Données d\'un plat partagé : titre, zone, adresse exacte de retrait (visible uniquement par le réservataire après confirmation), description, photo (optionnelle).',
    },
    {
      heading: 'Finalité',
      body: 'Gestion du compte, authentification, mise en relation entre commerçants/particuliers et consommateurs, traitement des réservations.',
    },
    {
      heading: 'Durée de conservation',
      body: "[Durée de rétention non encore définie, à trancher avant mise en production.]",
    },
    {
      heading: 'Partage avec des tiers',
      body: "Aucune donnée n'est partagée avec un tiers commercial à ce jour. Le paiement est actuellement simulé, aucune donnée de paiement réelle n'est collectée ni transmise.",
    },
    {
      heading: 'Sécurité',
      body: "Mot de passe haché (bcrypt), authentification par jeton signé (JWT) transmis en en-tête de requête. [Chiffrement du transport (HTTPS) à garantir en production.]",
    },
    {
      heading: 'Droits (accès, rectification, suppression)',
      body: "[Mécanisme self-service non encore implémenté. En attendant, un reset de mot de passe ou une suppression de compte peut être demandé via le support (voir DECISIONS.md).]",
    },
  ],
}
