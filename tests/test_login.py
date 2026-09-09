import os

import jwt

SECRET_KEY = os.environ["SECRET_KEY"]


def _register_user(client, telephone="0700000301", password="secret123"):
    client.post("/users/", json={
        "nom_complet": "Test User",
        "telephone": telephone,
        "mot_de_passe": password,
    })


def _register_store(client, telephone_gerant="0700000401", password="storepass123"):
    client.post("/stores/", json={
        "nom": "Test Store",
        "adresse": "Adresse",
        "telephone_gerant": telephone_gerant,
        "mot_de_passe": password,
    })


def test_login_success_returns_token_with_correct_payload(client):
    _register_user(client)

    response = client.post("/login/", json={"telephone": "0700000301", "mot_de_passe": "secret123"})

    assert response.status_code == 200
    data = response.json()
    assert "token" in data
    payload = jwt.decode(data["token"], SECRET_KEY, algorithms=["HS256"])
    assert payload["type"] == "user"
    assert "sub" in payload
    assert "exp" in payload


def test_login_wrong_password_returns_401(client):
    _register_user(client)

    response = client.post("/login/", json={"telephone": "0700000301", "mot_de_passe": "wrong"})

    assert response.status_code == 401


def test_login_unknown_telephone_returns_401(client):
    response = client.post("/login/", json={"telephone": "0000000000", "mot_de_passe": "whatever"})

    assert response.status_code == 401


def test_store_login_success_returns_token_with_correct_payload(client):
    _register_store(client)

    response = client.post("/stores/login/", json={"telephone_gerant": "0700000401", "mot_de_passe": "storepass123"})

    assert response.status_code == 200
    data = response.json()
    assert "token" in data
    payload = jwt.decode(data["token"], SECRET_KEY, algorithms=["HS256"])
    assert payload["type"] == "store"
    assert "sub" in payload
    assert "exp" in payload


def test_store_login_wrong_password_returns_401(client):
    _register_store(client)

    response = client.post("/stores/login/", json={"telephone_gerant": "0700000401", "mot_de_passe": "wrong"})

    assert response.status_code == 401


def test_store_login_unknown_telephone_returns_401(client):
    response = client.post("/stores/login/", json={"telephone_gerant": "0000000000", "mot_de_passe": "whatever"})

    assert response.status_code == 401
