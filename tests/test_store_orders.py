def _register_store(client, telephone_gerant, password="storepass123"):
    client.post("/stores/", json={
        "nom": "Store " + telephone_gerant,
        "adresse": "Adresse",
        "telephone_gerant": telephone_gerant,
        "mot_de_passe": password,
    })
    return client.post("/stores/login/", json={"telephone_gerant": telephone_gerant, "mot_de_passe": password}).json()["token"]


def _register_user(client, telephone, password="secret123"):
    client.post("/users/", json={"nom_complet": "User", "telephone": telephone, "mot_de_passe": password})
    return client.post("/login/", json={"telephone": telephone, "mot_de_passe": password}).json()["token"]


def _create_box(client, store_token, titre="Panier"):
    response = client.post(
        "/boxes/",
        json={
            "titre": titre,
            "prix_original": 2000,
            "prix_reduit": 800,
            "quantite_dispo": 5,
            "heure_recuperation": "18h-19h",
        },
        headers={"Authorization": f"Bearer {store_token}"},
    )
    return response.json()["id"]


def test_store_orders_requires_token(client):
    response = client.get("/stores/me/orders/")

    assert response.status_code == 401


def test_store_orders_rejects_user_token(client):
    user_token = _register_user(client, "0700000901")

    response = client.get("/stores/me/orders/", headers={"Authorization": f"Bearer {user_token}"})

    assert response.status_code == 403


def test_store_orders_returns_only_own_boxes_orders(client):
    store_a_token = _register_store(client, "0700000902")
    store_b_token = _register_store(client, "0700000903")
    box_a = _create_box(client, store_a_token, "Panier A")
    box_b = _create_box(client, store_b_token, "Panier B")

    user_token = _register_user(client, "0700000904")
    client.post("/orders/", json={"box_id": box_a}, headers={"Authorization": f"Bearer {user_token}"})
    client.post("/orders/", json={"box_id": box_b}, headers={"Authorization": f"Bearer {user_token}"})

    response = client.get("/stores/me/orders/", headers={"Authorization": f"Bearer {store_a_token}"})

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["box_id"] == box_a
