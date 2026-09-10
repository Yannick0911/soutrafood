from helpers import register_store, register_user, auth_headers

BOX_PAYLOAD = {
    "titre": "Panier surprise",
    "prix_original": 5000,
    "prix_reduit": 2000,
    "heure_recuperation": "18h-19h",
    "quantite_dispo": 5,
}

MEAL_PAYLOAD = {
    "titre": "Riz gras",
    "quantite_dispo": 3,
    "zone": "Cocody",
    "adresse_exacte": "Rue des Jardins",
    "description": "Fait maison",
}


def test_list_boxes_respects_limit(client):
    token, _ = register_store(client, telephone_gerant="0700000800")
    for _ in range(3):
        client.post("/boxes/", json=BOX_PAYLOAD, headers=auth_headers(token))

    response = client.get("/boxes/?limit=2")
    assert response.status_code == 200
    assert len(response.json()) == 2


def test_list_stores_respects_limit(client):
    register_store(client, telephone_gerant="0700000801")
    register_store(client, telephone_gerant="0700000802")
    register_store(client, telephone_gerant="0700000803")

    response = client.get("/stores/?limit=2")
    assert response.status_code == 200
    assert len(response.json()) == 2


def test_list_my_orders_respects_limit(client):
    store_token, _ = register_store(client, telephone_gerant="0700000804")
    box_id = client.post("/boxes/", json=BOX_PAYLOAD, headers=auth_headers(store_token)).json()["id"]

    user_token, _ = register_user(client, telephone="0700000805")
    for _ in range(3):
        client.post("/orders/", json={"box_id": box_id}, headers=auth_headers(user_token))

    response = client.get("/orders/me?limit=2", headers=auth_headers(user_token))
    assert response.status_code == 200
    assert len(response.json()) == 2


def test_list_my_store_orders_respects_limit(client):
    store_token, _ = register_store(client, telephone_gerant="0700000806")
    box_id = client.post("/boxes/", json=BOX_PAYLOAD, headers=auth_headers(store_token)).json()["id"]

    for i in range(3):
        user_token, _ = register_user(client, telephone=f"070000081{i}")
        client.post("/orders/", json={"box_id": box_id}, headers=auth_headers(user_token))

    response = client.get("/stores/me/orders/?limit=2", headers=auth_headers(store_token))
    assert response.status_code == 200
    assert len(response.json()) == 2


def test_list_community_meals_respects_limit(client):
    user_token, _ = register_user(client, telephone="0700000820")
    for _ in range(3):
        client.post("/community-meals/", json=MEAL_PAYLOAD, headers=auth_headers(user_token))

    response = client.get("/community-meals/?limit=2")
    assert response.status_code == 200
    assert len(response.json()) == 2


def test_list_boxes_default_limit_is_50(client):
    response = client.get("/boxes/")
    assert response.status_code == 200


def test_list_boxes_rejects_limit_above_200(client):
    response = client.get("/boxes/?limit=500")
    assert response.status_code == 422
