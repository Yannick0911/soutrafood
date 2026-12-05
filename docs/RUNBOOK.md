# Runbook - sauvegarde/restauration Postgres local

Procédure reproductible, testée en conditions réelles le 2026-09-10
(voir `PLAN_DURCISSEMENT_LOCAL.md` Checkpoint 6) : sauvegarde du conteneur
Postgres local, destruction volontaire des données (`TRUNCATE ... CASCADE`
sur toutes les tables), restauration, vérification que les données
(compteurs par table + un enregistrement précis) sont revenues à
l'identique.

## Sauvegarde

```bash
./scripts/backup_db.sh
```

Produit `backups/soutrafood_<horodatage>.dump` (format custom `pg_dump
-Fc`, compressé). `backups/` est dans `.gitignore` - ces fichiers ne sont
jamais commités.

## Restauration

```bash
./scripts/restore_db.sh backups/soutrafood_<horodatage>.dump
```

`pg_restore --clean --if-exists` : repart d'un état propre sans échouer si
les tables n'existent pas encore.

## Portée

Un seul niveau de sauvegarde (copie locale sur disque), pas la règle
3-2-1-1-0 complète de `10-security-checklist.md` (pas de copie hors-site,
pas de copie immuable) - hors de portée pour une démo locale sur une
seule machine. Suffisant pour se prémunir d'une erreur manuelle (ex.
`TRUNCATE` accidentel) pendant le développement ou la démo.
