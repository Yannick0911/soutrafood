# Plan - Mécanisme de fiabilité, Le Coin des Voisins

## Statut d'avancement

**Cadrage validé par l'utilisateur (brainstorm architectural, superpowers). En attente du feu vert pour démarrer le TDD.** Aucun code écrit à ce stade.

> Comme pour les plans précédents : pas de TDD ni de code au-delà d'un point de contrôle sans revue explicite de l'utilisateur.

Référence permanente : [PLAN_AUTH.md](PLAN_AUTH.md) (protocole `create_all()` / recréation de base locale, déjà appliqué ici sans le réexpliquer), [DECISIONS.md](DECISIONS.md) (nouvelle entrée ajoutée par cette mission, section "Seuils de fiabilité Coin des Voisins").

---

## 0. Contexte et problème

Le Coin des Voisins (dons gratuits) n'a aucun signal de fiabilité. Contrairement aux paniers payants, où l'argent déjà engagé décourage naturellement le no-show, rien ne retient un réservataire de réserver un don par curiosité puis de ne jamais se présenter - le donneur perd un plat préparé pour rien. Inspiré du modèle OLIO : réputation progressive, **pas de dépôt ni de pénalité financière** (les dons restent gratuits par principe).

## 0bis. Trois découvertes faites en explorant le code réel avant de cadrer (pas supposées)

1. **`CommunityOrder` n'a aujourd'hui aucun champ `statut`** ni `date_commande`, contrairement à `Order` qui a déjà les deux. Ce n'est pas une extension d'un mécanisme existant - c'est un ajout de zéro.
2. **Aucun champ horaire structuré n'existe pour le Coin des Voisins** (ni ailleurs dans l'app d'ailleurs : même `Box.heure_recuperation` n'est que du texte libre, jamais comparé à une horloge). Il n'y a donc aucune "heure de retrait" programmatiquement connue pour déclencher automatiquement quoi que ce soit.
3. **"Mes dons en cours" (ProfileScreen) ne montre pas les réservations reçues.** Cette section liste aujourd'hui les `CommunityMeal` publiés par l'utilisateur, via `GET /community-meals/` - qui exclut côté serveur `quantite_dispo == 0` (`main.py:471`). Conséquence : un don entièrement réservé **disparaît du profil de son propre donneur**, exactement au moment où il aurait besoin de voir qui a réservé. Aucun endpoint ne liste aujourd'hui les `CommunityOrder` reçus par un donneur.

## 0ter. Décisions de cadrage validées par l'utilisateur

| Question | Décision |
|---|---|
| Déclenchement du contrôle récupéré/non récupéré | **Disponible immédiatement** après la réservation, pas de gating sur une heure de retrait (aucun champ horaire ajouté) |
| Surface UI donneur | **Nouvelle section "Réservations reçues"** dans ProfileScreen, distincte de "Mes dons en cours" - corrige au passage la disparition du don complet |
| Visibilité du score au réservataire | **Non affiché.** Purement serveur - détermine seulement si la restriction s'applique, jamais un chiffre ou badge visible |
| Statut jamais renseigné par le donneur | **Reste `en_attente` indéfiniment**, exclu du calcul (ni numérateur ni dénominateur) - aucune relance automatique, aucune tâche de fond |
| Levée de la restriction | **Délai fixe uniquement** (pas de rattrapage par bon comportement sur les paniers payants) |
| Calcul de la restriction | **Approche A - calculé à la volée**, aucun champ de restriction stocké (vs. B, champ dénormalisé sur `User`, écartée : risque de désynchronisation, migration supplémentaire pour un gain marginal) |
| Ordre des vérifications dans `POST /community-orders/` | **Restriction vérifiée en premier**, avant le verrou/contrôle de stock du plat - voir section 3bis |
| Nom du nouveau champ de date | **`date_reservation`** (pas `date_commande` - cohérence avec le vocabulaire "réservation" déjà utilisé partout sur le Coin des Voisins, contrairement aux paniers payants qui sont de vraies commandes) |

---

## 1. Modèle de données

`CommunityOrder` (models.py:113-124) reçoit deux colonnes :

```python
statut: Mapped[str] = mapped_column(String, default="en_attente")
date_reservation: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
```

Valeurs de `statut` : `"en_attente"` (défaut), `"recuperee"`, `"non_recuperee"`. Mêmes libellés que `Order.statut` (main.py, `StatusBadge.jsx`), sans `"annulee"` - pas de concept d'annulation ici, une réservation de don existe ou n'existe pas.

**`create_all()` ne modifiera pas la table `community_orders` existante** (même limite que `Store.mot_de_passe_hash` en Phase 2, PLAN_AUTH.md §2.2bis) - recréation de la base locale nécessaire (`docker compose down -v && up`), vérification empirique après coup (`\d community_orders`) avant de considérer l'étape terminée.

---

## 2. Nouvelles routes / routes modifiées

### `GET /community-orders/recus` (nouvelle, protégée)
Réservations reçues sur les dons de l'utilisateur courant :
```python
class CommunityOrderRecu(BaseModel):
    id: int
    meal_id: int
    meal_titre: str
    reservataire_nom: str
    statut: str
    date_reservation: datetime
```
Jointure `CommunityOrder` → `CommunityMeal` filtrée sur `CommunityMeal.user_id == current_user.id`, triée par `date_reservation desc`. `reservataire_nom` est une donnée nouvelle exposée au donneur (aujourd'hui il n'a aucune visibilité sur qui a réservé) - nécessaire pour que "Réservations reçues" ait un sens : sans nom, impossible de savoir qui marquer.

### `POST /community-orders/{id}/statut` (nouvelle, protégée)
Body : `{"statut": "recuperee" | "non_recuperee"}`. `403` si `current_user.id != order.meal.user_id` (pas le donneur du plat concerné). `404` si la réservation n'existe pas.

**Assumé explicitement, pas de verrou anti-correction** : le donneur peut modifier un statut déjà renseigné (pas de contrôle "seulement si `en_attente`"). Plus simple, cohérent avec YAGNI pour cette V1, mais ouvre en théorie un risque de griefing (marquer `non_recuperee` à tort puis "corriger" - ou l'inverse). Documenté en dette (section 6), pas construit ici.

### `POST /community-orders/` (existante, modifiée)
Gagne une vérification de restriction en amont de la logique actuelle. Réponse en cas de restriction :
```python
raise HTTPException(
    status_code=403,
    detail={
        "message": "Vous êtes temporairement restreint sur les réservations de dons suite à plusieurs non-récupérations récentes.",
        "restreint_jusqu_au": restriction_end.isoformat(),
    },
)
```
**Seule route de `main.py` à structurer `detail` en objet plutôt qu'en chaîne** - nécessaire pour que le frontend affiche la date exacte de réouverture sans parser du texte libre. Écart au pattern existant, signalé explicitement plutôt que fait en silence.

---

## 3. Calcul de la restriction (Approche A - à la volée)

```python
def is_restricted(user_id: int, db: Session, now: datetime) -> tuple[bool, datetime | None]:
    recent = (
        db.query(CommunityOrder)
        .filter(CommunityOrder.user_id == user_id, CommunityOrder.statut != "en_attente")
        .order_by(CommunityOrder.date_reservation.desc())
        .limit(5)
        .all()
    )
    non_recuperees = [o for o in recent if o.statut == "non_recuperee"]
    if len(non_recuperees) < 3:
        return False, None
    restriction_end = recent[0].date_reservation + timedelta(days=14)
    return now < restriction_end, restriction_end
```

- Fenêtre : les **5 dernières réservations résolues** (`en_attente` ignorées, cohérent avec la décision "jamais renseigné = exclu").
- Seuil : **≥3 `non_recuperee`** parmi ces 5.
- Durée : **14 jours**, ancrée sur `date_reservation` de la plus récente des 5 réservations examinées - pas de champ de restriction séparé à maintenir ; le calcul se refait à chaque tentative, la restriction se lève d'elle-même par simple écoulement du temps (le réservataire restreint ne pouvant plus créer de nouvelles réservations de dons pendant la restriction, la fenêtre des 5 dernières reste figée jusqu'à expiration naturelle).
- **Valeurs 3/5 et 14 jours = hypothèses de démarrage, pas calibrées sur un usage réel** - entrée dédiée ajoutée à `DECISIONS.md` (section 7).

### 3bis. Ordre des vérifications dans `create_community_order` (décidé explicitement)

```
1. Vérifier la restriction (is_restricted) → 403 si restreint
2. Verrouiller et charger le plat (with_for_update) → 404 si introuvable
3. Vérifier que ce n'est pas son propre plat → 400
4. Vérifier quantite_dispo > 0 → 400
5. Décrémenter, créer la réservation
```

**Restriction vérifiée en premier**, avant le verrou et le contrôle de stock du plat ciblé. Raison : "tu ne peux pas réserver de don en ce moment" est l'information la plus utile à afficher à un utilisateur restreint, indépendamment de l'état du plat visé - et ça évite de poser un verrou de ligne (`with_for_update`) sur `community_meals` pour une requête qui va de toute façon échouer, sans rapport avec le plat lui-même.

---

## 4. Frontend

- **ProfileScreen** : nouvelle section "Réservations reçues" (sous "Mes dons en cours"), alimentée par `GET /community-orders/recus`. Chaque réservation `en_attente` affiche deux actions ("Récupéré" / "Non récupéré") appelant `POST /community-orders/{id}/statut` ; les réservations déjà résolues affichent leur statut (réutilisation de `StatusBadge` si les libellés s'y prêtent, sinon variante locale - décidé au moment de l'implémentation, pas figé ici).
- **CommunityScreen** : la confirmation de réservation gère explicitement le `403` de restriction (détecté via la forme structurée du `detail`) et affiche un message dédié avec la date de réouverture - pas le toast d'erreur générique déjà utilisé pour les autres erreurs métier de cet écran.

---

## 5. Tests TDD

Nouveau fichier `tests/test_community_reliability.py`, même conventions que `tests/test_community_auth.py` (fixtures `register_user`/`auth_headers` de `helpers.py`).

- **Statut** : `POST /community-orders/{id}/statut` change bien le statut (`recuperee` et `non_recuperee`) · `403` si l'appelant n'est pas le donneur du plat · `404` si réservation inexistante · `401` sans token.
- **`GET /community-orders/recus`** : retourne les réservations des plats du donneur, avec `reservataire_nom` correct · `401` sans token · isolation (les réservations d'un autre donneur n'apparaissent jamais).
- **Restriction - déclenchement** : 3 `non_recuperee` sur les 5 dernières réservations résolues → `403` sur une nouvelle tentative de `POST /community-orders/`.
- **Restriction - non-déclenchement** : 2 `non_recuperee` sur 5 → `200`, réservation acceptée normalement.
- **Restriction - exclusion des `en_attente`** : des réservations jamais renseignées ne comptent ni dans le numérateur ni dans le dénominateur (construire un historique où les inclure déclencherait la restriction à tort, et vérifier qu'elle ne se déclenche pas).
- **Restriction - expiration après 14 jours** : historique restrictif construit avec une `date_reservation` fabriquée dans le passé (même technique que l'expiration JWT en Phase 2, PLAN_AUTH.md §4) → `200`, restriction levée.
- **Cas trivial, prouvé pas supposé** : un utilisateur sans aucun historique de réservation de don (0 `CommunityOrder` résolue) peut réserver normalement (`200`).
- **Étanchéité avec les paniers payants** : un utilisateur restreint sur le circuit gratuit reste capable de `POST /orders/` (paniers payants) avec succès (`200`) - la restriction ne s'applique qu'à `POST /community-orders/`.
- **Ordre des vérifications (3bis)** : un utilisateur restreint tentant de réserver un plat inexistant ou déjà épuisé reçoit bien `403` (restriction), pas `404`/`400` - preuve que la restriction est vérifiée en premier.

---

## 6. Hors périmètre (à consigner en dette après implémentation)

- **Fiabilité du donneur** (un donneur qui ne prépare pas son plat) - problème symétrique mais distinct : le réservataire n'a aujourd'hui aucun moyen de signaler un donneur absent. Hors périmètre de cette mission, qui protège spécifiquement les donneurs contre les réservataires no-show, comme cadré par l'utilisateur.
- Points/récompenses, dépôt de garantie, gamification, modération manuelle des cas litigieux (déjà exclus explicitement par l'utilisateur).
- Escalade progressive de la durée de restriction (2ᵉ infraction = restriction plus longue) - une seule durée fixe pour cette V1, non demandée explicitement.
- Verrou anti-correction sur `POST /community-orders/{id}/statut` (risque de griefing signalé section 2, non traité).
- Recalibrage des seuils 3/5 et 14 jours une fois un vrai volume d'usage disponible - entrée dédiée dans `DECISIONS.md`.

---

## Prochaine étape

Implémentation en TDD, avec points d'arrêt pour revue (résumé compact à chaque arrêt, comme les chantiers précédents) :
1. Modèle de données (`statut`, `date_reservation`) + recréation de la base locale, vérifiée empiriquement.
2. Les 3 routes (`GET /community-orders/recus`, `POST /community-orders/{id}/statut`, restriction dans `POST /community-orders/`) avec leur suite de tests (section 5).
3. Frontend (ProfileScreen + CommunityScreen).
