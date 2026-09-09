from helpers import register_store, register_user, auth_headers

BOX_PAYLOAD = {
    "titre": "Panier surprise",
    "prix_original": 5000,
    "prix_reduit": 2000,
    "heure_recuperation": "18h-19h",
    "quantite_dispo": 5,
}


def _make_box(client, telephone_gerant="0700000701"):
    token, _ = register_store(client, telephone_gerant=telephone_gerant)
    return client.post("/boxes/", json=BOX_PAYLOAD, headers=auth_headers(token)).json()["id"]


def test_create_order_requires_token(client):
    box_id = _make_box(client)
    response = client.post("/orders/", json={"box_id": box_id})
    assert response.status_code == 401


def test_create_order_rejects_store_token(client):
    box_id = _make_box(client, telephone_gerant="0700000702")
    store_token, _ = register_store(client, telephone_gerant="0700000703")
    response = client.post("/orders/", json={"box_id": box_id}, headers=auth_headers(store_token))
    assert response.status_code == 403


def test_create_order_uses_user_id_from_token(client):
    box_id = _make_box(client, telephone_gerant="0700000704")
    user_token, user_id = register_user(client, telephone="0700000801")

    response = client.post("/orders/", json={"box_id": box_id}, headers=auth_headers(user_token))

    assert response.status_code == 200
    assert response.json()["user_id"] == user_id


def test_create_order_ignores_injected_user_id(client):
    box_id = _make_box(client, telephone_gerant="0700000705")
    user_token, user_id = register_user(client, telephone="0700000802")
    _, other_user_id = register_user(client, telephone="0700000803")

    response = client.post(
        "/orders/",
        json={"box_id": box_id, "user_id": other_user_id},
        headers=auth_headers(user_token),
    )

    assert response.status_code == 200
    assert response.json()["user_id"] == user_id


def test_rate_order_requires_token(client):
    box_id = _make_box(client, telephone_gerant="0700000706")
    user_token, _ = register_user(client, telephone="0700000804")
    order_id = client.post("/orders/", json={"box_id": box_id}, headers=auth_headers(user_token)).json()["id"]

    response = client.post(f"/orders/{order_id}/rate", json={"note": 5})
    assert response.status_code == 401


def test_rate_order_rejects_non_owner_user(client):
    box_id = _make_box(client, telephone_gerant="0700000707")
    user_token, _ = register_user(client, telephone="0700000805")
    order_id = client.post("/orders/", json={"box_id": box_id}, headers=auth_headers(user_token)).json()["id"]

    other_token, _ = register_user(client, telephone="0700000806")
    response = client.post(f"/orders/{order_id}/rate", json={"note": 5}, headers=auth_headers(other_token))
    assert response.status_code == 403


def test_rate_order_allows_owner_user(client):
    box_id = _make_box(client, telephone_gerant="0700000708")
    user_token, _ = register_user(client, telephone="0700000807")
    order_id = client.post("/orders/", json={"box_id": box_id}, headers=auth_headers(user_token)).json()["id"]

    response = client.post(f"/orders/{order_id}/rate", json={"note": 5}, headers=auth_headers(user_token))
    assert response.status_code == 200
    assert response.json()["note"] == 5


def test_orders_me_requires_token(client):
    response = client.get("/orders/me")
    assert response.status_code == 401


def test_orders_me_isolation_between_users(client):
    box_id = _make_box(client, telephone_gerant="0700000709")
    token_a, _ = register_user(client, telephone="0700000808")
    token_b, _ = register_user(client, telephone="0700000809")

    client.post("/orders/", json={"box_id": box_id}, headers=auth_headers(token_a))

    response_a = client.get("/orders/me", headers=auth_headers(token_a))
    response_b = client.get("/orders/me", headers=auth_headers(token_b))

    assert len(response_a.json()) == 1
    assert response_b.json() == []


def test_orders_list_route_removed(client):
    # 405, pas 404 : POST /orders/ existe toujours à ce chemin, seul le verbe GET a été retiré.
    assert client.get("/orders/").status_code == 405
