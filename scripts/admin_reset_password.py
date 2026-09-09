"""Réinitialisation manuelle d'un mot de passe (User ou Store).

Outil interne, jamais exposé via une route HTTP ni accessible depuis le
frontend — s'exécute uniquement en ligne de commande, par un opérateur ayant
un accès direct au serveur/à la base. C'est le filet de sécurité "mot de
passe oublié" MVP (Option C), en attendant qu'un vrai volume d'utilisateurs
justifie un vrai flux self-service (SMS OTP — voir DECISIONS.md).

Usage :
    python scripts/admin_reset_password.py user  0701020304 nouveaumotdepasse123
    python scripts/admin_reset_password.py store 0708112233 nouveaumotdepasse123
"""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from database import SessionLocal
from models import User, Store
from main import get_password_hash

MIN_PASSWORD_LENGTH = 6


def reset_password(account_type: str, telephone: str, new_password: str) -> None:
    if len(new_password) < MIN_PASSWORD_LENGTH:
        print(f"Refusé : le mot de passe doit faire au moins {MIN_PASSWORD_LENGTH} caractères.")
        sys.exit(1)

    model = User if account_type == "user" else Store
    phone_field = model.telephone if account_type == "user" else model.telephone_gerant

    db = SessionLocal()
    try:
        account = db.query(model).filter(phone_field == telephone).first()
        if not account:
            print(f"Refusé : aucun {account_type} trouvé avec le numéro {telephone}.")
            sys.exit(1)

        nom = account.nom_complet if account_type == "user" else account.nom
        confirmation = input(f"Confirmer la réinitialisation du mot de passe de \"{nom}\" ({telephone}) ? [y/N] ")
        if confirmation.strip().lower() != "y":
            print("Annulé.")
            sys.exit(0)

        account.mot_de_passe_hash = get_password_hash(new_password)
        db.commit()
        print(f"Mot de passe réinitialisé pour {account_type} \"{nom}\" ({telephone}).")
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("type", choices=["user", "store"], help="Type de compte")
    parser.add_argument("telephone", help="Numéro de téléphone du compte")
    parser.add_argument("new_password", help="Nouveau mot de passe en clair")
    args = parser.parse_args()

    reset_password(args.type, args.telephone, args.new_password)
