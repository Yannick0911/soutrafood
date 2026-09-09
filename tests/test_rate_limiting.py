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
