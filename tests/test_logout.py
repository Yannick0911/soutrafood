from helpers import register_store, register_user, auth_headers


def test_logout_revokes_user_token(client):
    token, _ = register_user(client, telephone="0700000950")
    assert client.get("/users/me", headers=auth_headers(token)).status_code == 200

    response = client.post("/logout/", headers=auth_headers(token))
    assert response.status_code == 204

    after = client.get("/users/me", headers=auth_headers(token))
    assert after.status_code == 401
    assert after.json()["detail"] == "Token révoqué"


def test_logout_revokes_store_token(client):
    token, _ = register_store(client, telephone_gerant="0700000951")
    assert client.get("/stores/me/orders/", headers=auth_headers(token)).status_code == 200

    response = client.post("/logout/", headers=auth_headers(token))
    assert response.status_code == 204

    after = client.get("/stores/me/orders/", headers=auth_headers(token))
    assert after.status_code == 401
    assert after.json()["detail"] == "Token révoqué"


def test_logout_does_not_revoke_other_tokens(client):
    token_a, _ = register_user(client, telephone="0700000952")
    token_b, _ = register_user(client, telephone="0700000953")

    client.post("/logout/", headers=auth_headers(token_a))

    assert client.get("/users/me", headers=auth_headers(token_a)).status_code == 401
    assert client.get("/users/me", headers=auth_headers(token_b)).status_code == 200


def test_logout_requires_a_token(client):
    response = client.post("/logout/")
    assert response.status_code == 401


def test_non_revoked_token_still_works(client):
    token, _ = register_user(client, telephone="0700000954")
    assert client.get("/users/me", headers=auth_headers(token)).status_code == 200
    assert client.get("/users/me", headers=auth_headers(token)).status_code == 200
