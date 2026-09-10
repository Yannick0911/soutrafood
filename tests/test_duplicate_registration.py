USER_PAYLOAD = {
    "nom_complet": "Test Doublon",
    "telephone": "0700000960",
    "mot_de_passe": "password123",
}

STORE_PAYLOAD = {
    "nom": "Boutique Test",
    "adresse": "Adresse test",
    "telephone_gerant": "0700000961",
    "mot_de_passe": "password123",
}


def test_create_user_rejects_duplicate_telephone(client):
    first = client.post("/users/", json=USER_PAYLOAD)
    assert first.status_code == 200

    second = client.post("/users/", json=USER_PAYLOAD)
    assert second.status_code == 400
    assert second.json()["detail"] == "Ce numéro de téléphone est déjà utilisé."


def test_create_store_rejects_duplicate_telephone_gerant(client):
    first = client.post("/stores/", json=STORE_PAYLOAD)
    assert first.status_code == 200

    second = client.post("/stores/", json={**STORE_PAYLOAD, "nom": "Autre Boutique"})
    assert second.status_code == 400
    assert second.json()["detail"] == "Ce numéro de téléphone est déjà utilisé."
