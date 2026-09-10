# Décisions produit/technique — SoutraFood

Journal des décisions qui ne rentrent pas dans un plan de phase (`PLAN_*.md`)
mais doivent rester traçables. Une entrée par sujet, pas un historique de
conversation.

---

## Mot de passe oublié

**Contexte** : l'authentification est 100 % téléphone (pas d'email sur
`User`/`Store`), donc pas de "email de réinitialisation" classique possible
tel quel.

**Décision (actuelle)** : **Option C — reset manuel via script admin interne.**
`scripts/admin_reset_password.py`, jamais exposé en HTTP, jamais accessible
depuis le frontend. Un opérateur avec accès serveur vérifie l'identité
(nom + téléphone affichés avant confirmation), réutilise le hachage bcrypt
déjà en place (`get_password_hash` de `main.py`), met à jour la ligne
correspondante. Aucun self-service pour l'instant.

**Limite assumée** : ne scale pas, charge opérationnelle par reset, et
nécessite un protocole de vérification d'identité sérieux en dehors du code
(qui appelle qui, comment on confirme que c'est vraiment le titulaire du
compte) — le script lui-même ne fait que ce qu'on lui demande, il ne
remplace pas ce protocole humain.

### Option A — SMS OTP (cible future, une fois un vrai volume le justifie)
Code à 6 chiffres envoyé par SMS au numéro déjà enregistré, saisi avec le
nouveau mot de passe. Cohérent avec le modèle d'identité 100 % téléphone,
pas de nouveau champ requis.

**Point de vigilance déjà signalé, à re-vérifier avant de construire** :
CinetPay et PayDunya (cités initialement) sont des **agrégateurs de
paiement**, pas des passerelles SMS — ne pas supposer qu'ils couvrent
l'envoi de SMS sans l'avoir vérifié dans leur documentation. Fournisseurs
SMS réellement dédiés à considérer : Africa's Talking, Orange SMS API CI,
Twilio (couverture CI à confirmer). Nécessite aussi du rate limiting dédié
sur l'endpoint de demande d'OTP (sinon un tiers peut faire spammer le SMS
d'un numéro qui n'est pas le sien).

### Option B — Champ email optionnel + lien de réinitialisation
**Écartée définitivement.** Ne résout pas le problème pour un utilisateur
qui n'a jamais renseigné d'email (reste bloqué), et le modèle d'identité du
produit est délibérément téléphone-first — ajouter un canal de
réinitialisation par email créerait deux parcours d'identité parallèles
pour un problème qu'Option A résout proprement dans le modèle existant.

---

## JWT vs session serveur classique

**Contexte** : `10-security-checklist.md` recommande une session serveur
classique plutôt qu'un JWT pour une application mono-service comme
celle-ci (révocation instantanée, pas de secret de signature à protéger).
L'architecture actuelle (Phase 2, `PLAN_AUTH.md`) utilise un JWT stocké en
`localStorage`, avec risque documenté : un token volé (XSS) ou simplement
partagé restait valide jusqu'à expiration (7j/24h), sans aucun moyen de le
révoquer avant.

**Décision (actuelle)** : **JWT conservé, révocation ajoutée au logout**
(`PLAN_DURCISSEMENT_LOCAL.md` Checkpoint 13). Pas de migration vers des
sessions serveur — réécriture disproportionnée pour une démo locale, sans
gain proportionné au risque réel à ce stade. À la place : chaque token
porte un `jti` unique, une table `revoked_tokens` (jti, expire_at) est
vérifiée à chaque requête authentifiée, et `POST /logout/` révoque le
jeton présenté (user ou store, une seule route). Un clic sur
"Déconnexion" invalide donc réellement le token côté serveur, pas
seulement côté navigateur — vérifié en conditions réelles : le même token
renvoie 401 "Token révoqué" une fois utilisé après déconnexion.

**Limite assumée** : ceci ferme la révocation *au logout explicite*, pas
la fenêtre d'exploitation d'un token volé qui n'est jamais déconnecté
(reste valide jusqu'à expiration naturelle). Pas de rotation de refresh
token, pas de détection de vol — hors périmètre, déjà tracké dans
`DETTE.md`.

---

## Seuils de fiabilité Coin des Voisins (PLAN_FIABILITE_VOISINS.md)

**Contexte** : le mécanisme de restriction progressive (réservataires qui ne
récupèrent pas leurs dons réservés) a besoin de deux valeurs numériques pour
fonctionner — un seuil de déclenchement et une durée de restriction.

**Décision (actuelle, V1)** : seuil **3 `non_recuperee` sur les 5 dernières
réservations résolues**, durée de restriction **14 jours**.

**Statut explicite : hypothèses de démarrage, pas un choix définitif.**
Ces deux valeurs n'ont été calibrées sur aucune donnée d'usage réelle — le
produit n'a pas encore de volume de réservations de dons pour savoir si
3/5 est trop strict (décourage des usages occasionnels légitimes : un
réservataire empêché deux fois de suite pour de bonnes raisons ne devrait
pas basculer en restriction) ou trop laxiste (ne protège pas vraiment les
donneurs contre les no-show répétés). **À recalibrer explicitement une fois
qu'un vrai volume de réservations existe** — ne pas traiter ces chiffres
comme validés par un choix produit définitif tant que ce recalibrage n'a
pas eu lieu.
