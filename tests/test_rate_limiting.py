def _register_user(client, telephone, password="secret123"):
    return client.post("/users/", json={
        "nom_complet": "Test User",
        "telephone": telephone,
        "mot_de_passe": password,
    })


def _register_store(client, telephone_gerant, password="storepass123"):
    return client.post("/stores/", json={
        "nom": "Test Store",
        "adresse": "Adresse",
        "telephone_gerant": telephone_gerant,
        "mot_de_passe": password,
    })


def test_login_returns_429_after_too_many_attempts(client):
    _register_user(client, "0700000601")

    for _ in range(5):
        response = client.post("/login/", json={"telephone": "0700000601", "mot_de_passe": "wrong"})
        assert response.status_code == 401

    response = client.post("/login/", json={"telephone": "0700000601", "mot_de_passe": "wrong"})

    assert response.status_code == 429
    assert "Retry-After" in response.headers


def test_store_login_returns_429_after_too_many_attempts(client):
    _register_store(client, "0700000701")

    for _ in range(5):
        response = client.post("/stores/login/", json={"telephone_gerant": "0700000701", "mot_de_passe": "wrong"})
        assert response.status_code == 401

    response = client.post("/stores/login/", json={"telephone_gerant": "0700000701", "mot_de_passe": "wrong"})

    assert response.status_code == 429
    assert "Retry-After" in response.headers


def test_register_returns_429_after_too_many_attempts(client):
    for i in range(5):
        response = _register_user(client, f"070000080{i}")
        assert response.status_code == 200

    response = _register_user(client, "0700000899")

    assert response.status_code == 429
    assert "Retry-After" in response.headers


def _auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_create_order_returns_429_after_too_many_attempts(client):
    _register_store(client, "0700000900")
    store_token = client.post(
        "/stores/login/", json={"telephone_gerant": "0700000900", "mot_de_passe": "storepass123"}
    ).json()["token"]
    box_id = client.post(
        "/boxes/",
        json={
            "titre": "Panier surprise",
            "prix_original": 5000,
            "prix_reduit": 2000,
            "heure_recuperation": "18h-19h",
            "quantite_dispo": 200,
        },
        headers=_auth_headers(store_token),
    ).json()["id"]

    _register_user(client, "0700000901")
    user_token = client.post(
        "/login/", json={"telephone": "0700000901", "mot_de_passe": "secret123"}
    ).json()["token"]

    for _ in range(20):
        response = client.post("/orders/", json={"box_id": box_id}, headers=_auth_headers(user_token))
        assert response.status_code == 200

    response = client.post("/orders/", json={"box_id": box_id}, headers=_auth_headers(user_token))

    assert response.status_code == 429
    assert "Retry-After" in response.headers


def test_create_community_order_returns_429_after_too_many_attempts(client):
    _register_user(client, "0700000902")
    owner_token = client.post(
        "/login/", json={"telephone": "0700000902", "mot_de_passe": "secret123"}
    ).json()["token"]
    meal_id = client.post(
        "/community-meals/",
        json={
            "titre": "Riz gras",
            "quantite_dispo": 30,
            "zone": "Cocody",
            "adresse_exacte": "Rue des Jardins",
            "description": "Fait maison",
        },
        headers=_auth_headers(owner_token),
    ).json()["id"]

    _register_user(client, "0700000903")
    user_token = client.post(
        "/login/", json={"telephone": "0700000903", "mot_de_passe": "secret123"}
    ).json()["token"]

    for _ in range(20):
        response = client.post(
            "/community-orders/", json={"meal_id": meal_id}, headers=_auth_headers(user_token)
        )
        assert response.status_code == 200

    response = client.post("/community-orders/", json={"meal_id": meal_id}, headers=_auth_headers(user_token))

    assert response.status_code == 429
    assert "Retry-After" in response.headers
