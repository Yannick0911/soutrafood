def register_user(client, telephone="0700000900", password="password123", nom="Test User"):
    client.post("/users/", json={"nom_complet": nom, "telephone": telephone, "mot_de_passe": password})
    resp = client.post("/login/", json={"telephone": telephone, "mot_de_passe": password})
    data = resp.json()
    return data["token"], data["id"]


def register_store(client, telephone_gerant="0700001000", password="password123", nom="Test Store"):
    client.post("/stores/", json={
        "nom": nom,
        "adresse": "Adresse",
        "telephone_gerant": telephone_gerant,
        "mot_de_passe": password,
    })
    resp = client.post("/stores/login/", json={"telephone_gerant": telephone_gerant, "mot_de_passe": password})
    data = resp.json()
    return data["token"], data["id"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}
