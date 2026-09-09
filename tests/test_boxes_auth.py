from helpers import register_store, register_user, auth_headers

BOX_PAYLOAD = {
    "titre": "Panier surprise",
    "prix_original": 5000,
    "prix_reduit": 2000,
    "heure_recuperation": "18h-19h",
    "quantite_dispo": 5,
}


def test_create_box_requires_token(client):
    response = client.post("/boxes/", json=BOX_PAYLOAD)
    assert response.status_code == 401


def test_create_box_rejects_user_token(client):
    token, _ = register_user(client, telephone="0700000601")
    response = client.post("/boxes/", json=BOX_PAYLOAD, headers=auth_headers(token))
    assert response.status_code == 403


def test_create_box_uses_store_id_from_token(client):
    token, store_id = register_store(client, telephone_gerant="0700000501")
    response = client.post("/boxes/", json=BOX_PAYLOAD, headers=auth_headers(token))
    assert response.status_code == 200
    assert response.json()["store_id"] == store_id


def test_create_box_ignores_injected_store_id(client):
    token, store_id = register_store(client, telephone_gerant="0700000502")
    _, other_store_id = register_store(client, telephone_gerant="0700000503")

    payload = {**BOX_PAYLOAD, "store_id": other_store_id}
    response = client.post("/boxes/", json=payload, headers=auth_headers(token))

    assert response.status_code == 200
    assert response.json()["store_id"] == store_id


def test_update_box_requires_token(client):
    token, _ = register_store(client, telephone_gerant="0700000504")
    box_id = client.post("/boxes/", json=BOX_PAYLOAD, headers=auth_headers(token)).json()["id"]

    response = client.put(f"/boxes/{box_id}", json={"titre": "Modifié"})
    assert response.status_code == 401


def test_update_box_rejects_non_owner_store(client):
    token, _ = register_store(client, telephone_gerant="0700000505")
    box_id = client.post("/boxes/", json=BOX_PAYLOAD, headers=auth_headers(token)).json()["id"]

    other_token, _ = register_store(client, telephone_gerant="0700000506")
    response = client.put(f"/boxes/{box_id}", json={"titre": "Modifié"}, headers=auth_headers(other_token))
    assert response.status_code == 403


def test_update_box_allows_owner_store(client):
    token, _ = register_store(client, telephone_gerant="0700000507")
    box_id = client.post("/boxes/", json=BOX_PAYLOAD, headers=auth_headers(token)).json()["id"]

    response = client.put(f"/boxes/{box_id}", json={"titre": "Modifié"}, headers=auth_headers(token))
    assert response.status_code == 200
    assert response.json()["titre"] == "Modifié"


def test_delete_box_requires_token(client):
    token, _ = register_store(client, telephone_gerant="0700000508")
    box_id = client.post("/boxes/", json=BOX_PAYLOAD, headers=auth_headers(token)).json()["id"]

    response = client.delete(f"/boxes/{box_id}")
    assert response.status_code == 401


def test_delete_box_rejects_non_owner_store(client):
    token, _ = register_store(client, telephone_gerant="0700000509")
    box_id = client.post("/boxes/", json=BOX_PAYLOAD, headers=auth_headers(token)).json()["id"]

    other_token, _ = register_store(client, telephone_gerant="0700000510")
    response = client.delete(f"/boxes/{box_id}", headers=auth_headers(other_token))
    assert response.status_code == 403


def test_delete_box_allows_owner_store(client):
    token, _ = register_store(client, telephone_gerant="0700000511")
    box_id = client.post("/boxes/", json=BOX_PAYLOAD, headers=auth_headers(token)).json()["id"]

    response = client.delete(f"/boxes/{box_id}", headers=auth_headers(token))
    assert response.status_code == 200
