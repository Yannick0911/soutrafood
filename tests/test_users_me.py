from helpers import register_user, register_store, auth_headers


def test_users_me_requires_token(client):
    response = client.get("/users/me")
    assert response.status_code == 401


def test_users_me_rejects_store_token(client):
    store_token, _ = register_store(client, telephone_gerant="0700000901")
    response = client.get("/users/me", headers=auth_headers(store_token))
    assert response.status_code == 403


def test_users_me_isolation_between_users(client):
    token_a, id_a = register_user(client, telephone="0700000902", nom="Alice")
    token_b, id_b = register_user(client, telephone="0700000903", nom="Bob")

    response_a = client.get("/users/me", headers=auth_headers(token_a))
    response_b = client.get("/users/me", headers=auth_headers(token_b))

    assert response_a.json()["id"] == id_a
    assert response_a.json()["nom_complet"] == "Alice"
    assert response_b.json()["id"] == id_b
    assert response_b.json()["nom_complet"] == "Bob"


def test_users_list_route_removed(client):
    # 405, pas 404 : POST /users/ existe toujours à ce chemin, seul le verbe GET a été retiré.
    assert client.get("/users/").status_code == 405
