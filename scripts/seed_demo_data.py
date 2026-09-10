"""Vide le Postgres local et le repeuple avec un jeu de données de démo
propre. À usage local/dev uniquement — jamais pointé sur une base de
production. Mot de passe de tous les comptes de démo : "demo1234".

Usage :
    python scripts/seed_demo_data.py
"""
import base64
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import text

from database import SessionLocal, engine
from models import Base, Store, User, Box, CommunityMeal
from main import get_password_hash

DEMO_PASSWORD = "demo1234"

TABLES = ["community_orders", "community_meals", "orders", "boxes", "users", "stores"]


DEMO_PHOTOS_DIR = Path(__file__).resolve().parent / "demo_photos"


def _placeholder_photo(color: str) -> str:
    """Photo de démo générée (SVG en data URI), utilisée seulement là où
    aucune vraie photo plausible n'est disponible (ex : plats faits maison
    des voisins — les seules photos réelles du dépôt sont des photos de
    boulangerie/pâtisserie, cf. _real_photo)."""
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">'
        f'<rect width="400" height="300" fill="{color}"/>'
        '<ellipse cx="200" cy="175" rx="130" ry="75" fill="#fff8ec"/>'
        f'<circle cx="200" cy="150" r="60" fill="{color}" opacity="0.55"/>'
        "</svg>"
    )
    return "data:image/svg+xml;base64," + base64.b64encode(svg.encode()).decode()


def _real_photo(filename: str) -> str:
    """Vraies photos de boulangerie/pâtisserie récupérées de
    frontend-mockup/public/mock-photos/ (ancien frontend vanilla), déjà
    compressées une fois selon le même protocole que compressImage.js
    (largeur max 800px, JPEG ~60%) et stockées dans scripts/demo_photos/."""
    data = (DEMO_PHOTOS_DIR / filename).read_bytes()
    return "data:image/jpeg;base64," + base64.b64encode(data).decode()


def wipe():
    with engine.begin() as conn:
        conn.execute(text(f"TRUNCATE {', '.join(TABLES)} RESTART IDENTITY CASCADE"))
    print(f"Tables vidées : {', '.join(TABLES)}")


def seed():
    db = SessionLocal()
    try:
        stores = [
            Store(
                nom="Boulangerie Le Bon Pain",
                adresse="Boulevard Latrille, Cocody",
                telephone_gerant="0708112233",
                mot_de_passe_hash=get_password_hash(DEMO_PASSWORD),
                latitude=5.3599,
                longitude=-3.9861,
            ),
            Store(
                nom="Pâtisserie Chez Rose",
                adresse="Rue du Canal, Marcory",
                telephone_gerant="0759887766",
                mot_de_passe_hash=get_password_hash(DEMO_PASSWORD),
                latitude=5.2926,
                longitude=-3.9959,
            ),
            Store(
                nom="Snack Le Croustillant",
                adresse="Carrefour Solibra, Treichville",
                telephone_gerant="0102030405",
                mot_de_passe_hash=get_password_hash(DEMO_PASSWORD),
                latitude=5.2913,
                longitude=-4.0034,
            ),
        ]
        db.add_all(stores)
        db.flush()

        users = [
            User(nom_complet="Awa Koffi", telephone="0701020304", mot_de_passe_hash=get_password_hash(DEMO_PASSWORD)),
            User(nom_complet="Mariam Traoré", telephone="0759112200", mot_de_passe_hash=get_password_hash(DEMO_PASSWORD)),
            User(nom_complet="Ibrahim Sanogo", telephone="0102998877", mot_de_passe_hash=get_password_hash(DEMO_PASSWORD)),
        ]
        db.add_all(users)
        db.flush()

        boxes = [
            Box(store_id=stores[0].id, titre="Panier Viennoiseries Surprise", prix_original=4000, prix_reduit=1500, quantite_dispo=3, heure_recuperation="18h30 - 19h30", photo_base64=_real_photo("box1.jpg")),
            Box(store_id=stores[0].id, titre="Panier Pains du Jour", prix_original=2000, prix_reduit=800, quantite_dispo=5, heure_recuperation="19h00 - 20h00", photo_base64=_real_photo("box2.jpg")),
            Box(store_id=stores[1].id, titre="Panier Pâtisseries Fines", prix_original=6000, prix_reduit=2500, quantite_dispo=2, heure_recuperation="17h30 - 18h30", photo_base64=_real_photo("box3.jpg")),
            Box(store_id=stores[2].id, titre="Panier Snacking Croustillant", prix_original=3000, prix_reduit=1200, quantite_dispo=4, heure_recuperation="20h00 - 21h00", photo_base64=_real_photo("box4.jpg")),
        ]
        db.add_all(boxes)

        meals = [
            CommunityMeal(user_id=users[1].id, titre="Riz sauce graine maison", quantite_dispo=4, zone="Yopougon", adresse_exacte="Rue des Jardins, non loin du marché", description="Fait avec amour, portions généreuses. À récupérer avant 20h.", photo_base64=_placeholder_photo("#166534")),
            CommunityMeal(user_id=users[2].id, titre="Attiéké poisson braisé", quantite_dispo=2, zone="Cocody", adresse_exacte="Angré 8e Tranche, près de la pharmacie", description="J'ai trop préparé pour un événement familial, ne laissons rien perdre.", photo_base64=_placeholder_photo("#0e7490")),
        ]
        db.add_all(meals)

        db.commit()
        print(f"Semé : {len(stores)} commerces, {len(users)} utilisateurs, {len(boxes)} paniers, {len(meals)} plats voisins.")
        print(f'Mot de passe de tous les comptes de démo : "{DEMO_PASSWORD}"')
    finally:
        db.close()


if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    wipe()
    seed()
