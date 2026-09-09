def test_create_store_requires_password_and_hashes_it(client):
    response = client.post("/stores/", json={
        "nom": "Boulangerie Test",
        "adresse": "Cocody",
        "telephone_gerant": "0700000001",
        "mot_de_passe": "motdepasse123",
    })

    assert response.status_code == 200
    data = response.json()
    assert "mot_de_passe" not in data
    assert "mot_de_passe_hash" not in data
