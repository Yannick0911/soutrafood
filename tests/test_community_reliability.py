from datetime import datetime, timedelta

from database import get_db
from main import app
from models import CommunityOrder
from helpers import register_user, register_store, auth_headers

MEAL_PAYLOAD = {
    "titre": "Riz sauce graine maison",
    "quantite_dispo": 10,
    "zone": "Cocody",
    "adresse_exacte": "Rue des Jardins",
    "description": "Fait maison, grande quantité",
}

BOX_PAYLOAD = {
    "titre": "Panier surprise",
    "prix_original": 5000,
    "prix_reduit": 2000,
    "heure_recuperation": "18h-19h",
    "quantite_dispo": 5,
}


def _make_box(client, telephone_gerant="0700003000"):
    token, _ = register_store(client, telephone_gerant=telephone_gerant)
    return client.post("/boxes/", json=BOX_PAYLOAD, headers=auth_headers(token)).json()["id"]


def _get_test_db_session():
    """Accède à la session de test utilisée par le client (même moteur SQLite
    StaticPool que les routes), pour antidater une réservation dans le test
    d'expiration de la restriction — sans toucher conftest.py partagé par
    tous les autres fichiers de tests."""
    gen = app.dependency_overrides[get_db]()
    return gen, next(gen)


def _create_meal(client, quantite_dispo=10):
    cook_token, cook_id = register_user(client, telephone="0700002000", nom="Cuisinier")
    payload = {**MEAL_PAYLOAD, "quantite_dispo": quantite_dispo}
    meal = client.post("/community-meals/", json=payload, headers=auth_headers(cook_token)).json()
    return cook_token, cook_id, meal["id"]


def _reserve(client, buyer_token, meal_id):
    resp = client.post("/community-orders/", json={"meal_id": meal_id}, headers=auth_headers(buyer_token))
    assert resp.status_code == 200, resp.text
    return resp


def _build_history(client, cook_token, meal_id, buyer_token, statuts):
    """Crée une réservation par statut demandé (ex. ["recuperee", "non_recuperee", ...])
    et la marque via l'endpoint, dans l'ordre — la dernière de la liste est la plus récente."""
    order_ids = []
    for statut in statuts:
        _reserve(client, buyer_token, meal_id)
        order_id = _latest_order_id(client, cook_token, meal_id)
        if statut != "en_attente":
            resp = client.post(
                f"/community-orders/{order_id}/statut",
                json={"statut": statut},
                headers=auth_headers(cook_token),
            )
            assert resp.status_code == 200, resp.text
        order_ids.append(order_id)
    return order_ids


def _latest_order_id(client, cook_token, meal_id):
    recus = client.get("/community-orders/recus", headers=auth_headers(cook_token)).json()
    candidates = [o for o in recus if o["meal_id"] == meal_id]
    return max(candidates, key=lambda o: o["id"])["id"]


# ---------------------------------------------------------------------------
# POST /community-orders/{id}/statut
# ---------------------------------------------------------------------------

def test_mark_community_order_recuperee_updates_statut(client):
    cook_token, _, meal_id = _create_meal(client)
    buyer_token, _ = register_user(client, telephone="0700002001")
    _reserve(client, buyer_token, meal_id)
    order_id = _latest_order_id(client, cook_token, meal_id)

    resp = client.post(
        f"/community-orders/{order_id}/statut",
        json={"statut": "recuperee"},
        headers=auth_headers(cook_token),
    )

    assert resp.status_code == 200
    recus = client.get("/community-orders/recus", headers=auth_headers(cook_token)).json()
    assert next(o for o in recus if o["id"] == order_id)["statut"] == "recuperee"


def test_mark_community_order_non_recuperee_updates_statut(client):
    cook_token, _, meal_id = _create_meal(client)
    buyer_token, _ = register_user(client, telephone="0700002002")
    _reserve(client, buyer_token, meal_id)
    order_id = _latest_order_id(client, cook_token, meal_id)

    resp = client.post(
        f"/community-orders/{order_id}/statut",
        json={"statut": "non_recuperee"},
        headers=auth_headers(cook_token),
    )

    assert resp.status_code == 200
    recus = client.get("/community-orders/recus", headers=auth_headers(cook_token)).json()
    assert next(o for o in recus if o["id"] == order_id)["statut"] == "non_recuperee"


def test_mark_community_order_statut_requires_token(client):
    cook_token, _, meal_id = _create_meal(client)
    buyer_token, _ = register_user(client, telephone="0700002003")
    _reserve(client, buyer_token, meal_id)
    order_id = _latest_order_id(client, cook_token, meal_id)

    resp = client.post(f"/community-orders/{order_id}/statut", json={"statut": "recuperee"})
    assert resp.status_code == 401


def test_mark_community_order_statut_rejects_non_owner(client):
    cook_token, _, meal_id = _create_meal(client)
    buyer_token, _ = register_user(client, telephone="0700002004")
    _reserve(client, buyer_token, meal_id)
    order_id = _latest_order_id(client, cook_token, meal_id)

    other_token, _ = register_user(client, telephone="0700002005")
    resp = client.post(
        f"/community-orders/{order_id}/statut",
        json={"statut": "recuperee"},
        headers=auth_headers(other_token),
    )
    assert resp.status_code == 403


def test_mark_community_order_statut_returns_404_for_unknown_order(client):
    cook_token, _, _ = _create_meal(client)
    resp = client.post(
        "/community-orders/999999/statut",
        json={"statut": "recuperee"},
        headers=auth_headers(cook_token),
    )
    assert resp.status_code == 404


# ---------------------------------------------------------------------------
# GET /community-orders/recus
# ---------------------------------------------------------------------------

def test_get_received_reservations_requires_token(client):
    resp = client.get("/community-orders/recus")
    assert resp.status_code == 401


def test_get_received_reservations_returns_donneur_orders_with_reservataire_name(client):
    cook_token, _, meal_id = _create_meal(client)
    buyer_token, _ = register_user(client, telephone="0700002006", nom="Awa Koffi")
    _reserve(client, buyer_token, meal_id)

    recus = client.get("/community-orders/recus", headers=auth_headers(cook_token)).json()

    assert len(recus) == 1
    assert recus[0]["meal_id"] == meal_id
    assert recus[0]["reservataire_nom"] == "Awa Koffi"
    assert recus[0]["statut"] == "en_attente"


def test_get_received_reservations_isolated_between_donneurs(client):
    cook_token, _, meal_id = _create_meal(client)
    buyer_token, _ = register_user(client, telephone="0700002007")
    _reserve(client, buyer_token, meal_id)

    other_cook_token, _ = register_user(client, telephone="0700002008", nom="Autre cuisinier")

    recus = client.get("/community-orders/recus", headers=auth_headers(other_cook_token)).json()
    assert recus == []


# ---------------------------------------------------------------------------
# Restriction — déclenchement, non-déclenchement, exclusion des en_attente
# ---------------------------------------------------------------------------

def test_reservation_restricted_after_three_non_recuperees_of_last_five(client):
    cook_token, _, meal_id = _create_meal(client)
    buyer_token, _ = register_user(client, telephone="0700002009")
    _build_history(
        client, cook_token, meal_id, buyer_token,
        ["recuperee", "non_recuperee", "non_recuperee", "recuperee", "non_recuperee"],
    )

    resp = client.post("/community-orders/", json={"meal_id": meal_id}, headers=auth_headers(buyer_token))

    assert resp.status_code == 403
    assert "restreint_jusqu_au" in resp.json()["detail"]


def test_reservation_allowed_with_two_non_recuperees_of_last_five(client):
    cook_token, _, meal_id = _create_meal(client)
    buyer_token, _ = register_user(client, telephone="0700002010")
    _build_history(
        client, cook_token, meal_id, buyer_token,
        ["recuperee", "non_recuperee", "recuperee", "recuperee", "non_recuperee"],
    )

    resp = client.post("/community-orders/", json={"meal_id": meal_id}, headers=auth_headers(buyer_token))
    assert resp.status_code == 200


def test_reservation_ignores_en_attente_reservations_in_restriction_window(client):
    # 3 non_recuperee existent bien dans l'historique, mais diluées par des
    # en_attente qui ne doivent jamais compter comme "résolues" — sur les 5
    # dernières RÉSOLUES, seules 2 non_recuperee doivent être vues ici.
    cook_token, _, meal_id = _create_meal(client)
    buyer_token, _ = register_user(client, telephone="0700002011")
    _build_history(
        client, cook_token, meal_id, buyer_token,
        ["non_recuperee", "en_attente", "non_recuperee", "en_attente", "recuperee", "recuperee"],
    )

    resp = client.post("/community-orders/", json={"meal_id": meal_id}, headers=auth_headers(buyer_token))
    assert resp.status_code == 200


def test_reservation_restriction_expires_after_14_days(client):
    cook_token, _, meal_id = _create_meal(client)
    buyer_token, _ = register_user(client, telephone="0700002012")
    _build_history(
        client, cook_token, meal_id, buyer_token,
        ["non_recuperee", "non_recuperee", "non_recuperee"],
    )

    gen, db = _get_test_db_session()
    old_date = datetime.utcnow() - timedelta(days=15)
    db.query(CommunityOrder).filter(CommunityOrder.meal_id == meal_id).update({"date_reservation": old_date})
    db.commit()
    next(gen, None)

    resp = client.post("/community-orders/", json={"meal_id": meal_id}, headers=auth_headers(buyer_token))
    assert resp.status_code == 200


def test_reservation_allowed_with_no_history(client):
    _, _, meal_id = _create_meal(client)
    buyer_token, _ = register_user(client, telephone="0700002013")

    resp = client.post("/community-orders/", json={"meal_id": meal_id}, headers=auth_headers(buyer_token))
    assert resp.status_code == 200


# ---------------------------------------------------------------------------
# Étanchéité avec les paniers payants + ordre des vérifications
# ---------------------------------------------------------------------------

def test_restriction_does_not_affect_paid_box_orders(client):
    cook_token, _, meal_id = _create_meal(client)
    buyer_token, _ = register_user(client, telephone="0700002014")
    _build_history(
        client, cook_token, meal_id, buyer_token,
        ["non_recuperee", "non_recuperee", "non_recuperee"],
    )
    assert client.post(
        "/community-orders/", json={"meal_id": meal_id}, headers=auth_headers(buyer_token)
    ).status_code == 403

    box_id = _make_box(client)
    resp = client.post("/orders/", json={"box_id": box_id}, headers=auth_headers(buyer_token))
    assert resp.status_code == 200


def test_restriction_checked_before_meal_lookup(client):
    cook_token, _, meal_id = _create_meal(client)
    buyer_token, _ = register_user(client, telephone="0700002015")
    _build_history(
        client, cook_token, meal_id, buyer_token,
        ["non_recuperee", "non_recuperee", "non_recuperee"],
    )

    resp = client.post(
        "/community-orders/", json={"meal_id": 999999}, headers=auth_headers(buyer_token)
    )
    assert resp.status_code == 403
