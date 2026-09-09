import os
import threading
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from main import app, get_password_hash
from database import get_db
from models import Store, Box, Order, User, CommunityMeal, CommunityOrder

# Test volontairement contre le vrai Postgres local (voir PLAN_DURCISSEMENT_LOCAL.md
# Checkpoint 1) : SELECT ... FOR UPDATE n'a pas de verrouillage ligne fiable sous
# SQLite, la base utilisée par le reste de la suite (tests/conftest.py).
POSTGRES_URL = os.environ["DATABASE_URL"]


@pytest.fixture()
def postgres_client():
    # pool_size=5 (défaut) suffit, mais le pool démarre vide : sans
    # pré-chauffage, la toute première connexion de chaque thread paie un
    # coût d'établissement variable qui masque la fenêtre de course (vérifié
    # empiriquement — écart de plusieurs dizaines de ms entre les deux
    # threads sans pré-chauffage, contre <5 ms avec).
    engine = create_engine(POSTGRES_URL)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    warm_a, warm_b = engine.connect(), engine.connect()
    warm_a.close()
    warm_b.close()

    def plain_get_db():
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = plain_get_db
    app.state.limiter.reset()

    setup_db = SessionLocal()
    store = Store(
        nom="TEST-CONCURRENCE-NE-PAS-UTILISER",
        adresse="x",
        telephone_gerant="0799999901",
        mot_de_passe_hash=get_password_hash("pw"),
    )
    setup_db.add(store)
    setup_db.commit()
    setup_db.refresh(store)

    box = Box(
        store_id=store.id,
        titre="TEST-CONCURRENCE-NE-PAS-UTILISER",
        prix_original=1000,
        prix_reduit=500,
        quantite_dispo=1,
        heure_recuperation="18h",
    )
    setup_db.add(box)
    setup_db.commit()
    setup_db.refresh(box)
    box_id = box.id
    store_id = store.id
    setup_db.close()

    with TestClient(app) as client:
        yield client, box_id, SessionLocal

    cleanup_db = SessionLocal()
    cleanup_db.query(Order).filter(Order.box_id == box_id).delete()
    cleanup_db.query(Box).filter(Box.id == box_id).delete()
    cleanup_db.query(User).filter(User.telephone.in_(["0799999902", "0799999903"])).delete(synchronize_session=False)
    cleanup_db.query(Store).filter(Store.id == store_id).delete()
    cleanup_db.commit()
    cleanup_db.close()
    app.dependency_overrides.clear()


@pytest.fixture()
def postgres_meal_client():
    engine = create_engine(POSTGRES_URL)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    warm_a, warm_b = engine.connect(), engine.connect()
    warm_a.close()
    warm_b.close()

    def plain_get_db():
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = plain_get_db
    app.state.limiter.reset()

    setup_db = SessionLocal()
    owner = User(
        nom_complet="Owner Concurrence",
        telephone="0799999904",
        mot_de_passe_hash=get_password_hash("pw"),
    )
    setup_db.add(owner)
    setup_db.commit()
    setup_db.refresh(owner)

    meal = CommunityMeal(
        user_id=owner.id,
        titre="TEST-CONCURRENCE-NE-PAS-UTILISER",
        quantite_dispo=1,
        zone="Cocody",
        adresse_exacte="x",
        description="x",
    )
    setup_db.add(meal)
    setup_db.commit()
    setup_db.refresh(meal)
    meal_id = meal.id
    owner_id = owner.id
    setup_db.close()

    with TestClient(app) as client:
        yield client, meal_id, SessionLocal

    cleanup_db = SessionLocal()
    cleanup_db.query(CommunityOrder).filter(CommunityOrder.meal_id == meal_id).delete()
    cleanup_db.query(CommunityMeal).filter(CommunityMeal.id == meal_id).delete()
    cleanup_db.query(User).filter(
        User.telephone.in_(["0799999904", "0799999905", "0799999906"])
    ).delete(synchronize_session=False)
    cleanup_db.commit()
    cleanup_db.close()
    app.dependency_overrides.clear()


def _create_user_and_token(client, telephone):
    client.post(
        "/users/",
        json={"nom_complet": "Test Concurrence", "telephone": telephone, "mot_de_passe": "pw123456"},
    )
    r = client.post("/login/", json={"telephone": telephone, "mot_de_passe": "pw123456"})
    return r.json()["token"]


def test_concurrent_reservation_on_last_box_only_one_succeeds(postgres_client):
    client, box_id, SessionLocal = postgres_client
    token_a = _create_user_and_token(client, "0799999902")
    token_b = _create_user_and_token(client, "0799999903")

    # Les deux requêtes concurrentes doivent démarrer leur session DB au même
    # instant, sinon l'une termine (select+insert+commit, quelques ms sur
    # Postgres local) avant même que l'autre ait émis son SELECT — la course
    # ne se manifesterait alors presque jamais. La barrière force les deux
    # requêtes à entrer dans leur session au même moment, sans jamais bloquer
    # après l'acquisition d'un verrou (donc pas de deadlock une fois le
    # correctif `with_for_update()` en place : la barrière se libère avant
    # toute tentative de verrouillage de ligne).
    barrier = threading.Barrier(2, timeout=5)

    def synced_get_db():
        barrier.wait()
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = synced_get_db

    def reserve(token):
        return client.post(
            "/orders/",
            json={"box_id": box_id},
            headers={"Authorization": f"Bearer {token}"},
        )

    with ThreadPoolExecutor(max_workers=2) as executor:
        future_a = executor.submit(reserve, token_a)
        future_b = executor.submit(reserve, token_b)
        response_a = future_a.result()
        response_b = future_b.result()

    statuses = sorted([response_a.status_code, response_b.status_code])
    # POST /orders/ ne fixe pas status_code=201 explicitement dans main.py,
    # FastAPI renvoie donc 200 par défaut sur un succès — pas 201.
    assert statuses == [200, 400], f"attendu une réussite et un échec, obtenu {statuses}"

    # Ne pas se fier uniquement à quantite_dispo : sans verrou, les deux
    # threads lisent la même valeur de départ puis écrivent chacun une
    # valeur absolue calculée côté Python ("lost update") — le champ peut
    # accidentellement retomber sur la bonne valeur finale (0) même quand
    # DEUX commandes ont été créées pour un seul exemplaire disponible.
    # Le vrai signal de survente est le nombre de commandes effectivement
    # créées pour ce panier.
    with SessionLocal() as check_db:
        order_count = check_db.query(Order).filter(Order.box_id == box_id).count()
        remaining = check_db.query(Box).filter(Box.id == box_id).first().quantite_dispo
    assert order_count == 1, f"une seule commande doit exister pour ce panier, {order_count} créées"
    assert remaining == 0, f"quantite_dispo doit être 0, jamais négatif (obtenu {remaining})"


def test_concurrent_reservation_on_last_community_meal_only_one_succeeds(postgres_meal_client):
    client, meal_id, SessionLocal = postgres_meal_client
    token_a = _create_user_and_token(client, "0799999905")
    token_b = _create_user_and_token(client, "0799999906")

    barrier = threading.Barrier(2, timeout=5)

    def synced_get_db():
        barrier.wait()
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = synced_get_db

    def reserve(token):
        return client.post(
            "/community-orders/",
            json={"meal_id": meal_id},
            headers={"Authorization": f"Bearer {token}"},
        )

    with ThreadPoolExecutor(max_workers=2) as executor:
        future_a = executor.submit(reserve, token_a)
        future_b = executor.submit(reserve, token_b)
        response_a = future_a.result()
        response_b = future_b.result()

    statuses = sorted([response_a.status_code, response_b.status_code])
    assert statuses == [200, 400], f"attendu une réussite et un échec, obtenu {statuses}"

    with SessionLocal() as check_db:
        reservation_count = check_db.query(CommunityOrder).filter(CommunityOrder.meal_id == meal_id).count()
        remaining = check_db.query(CommunityMeal).filter(CommunityMeal.id == meal_id).first().quantite_dispo
    assert reservation_count == 1, f"une seule réservation doit exister pour ce plat, {reservation_count} créées"
    assert remaining == 0, f"quantite_dispo doit être 0, jamais négatif (obtenu {remaining})"
