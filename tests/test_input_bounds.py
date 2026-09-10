from helpers import register_store, register_user, auth_headers

BOX_PAYLOAD = {
    "titre": "Panier surprise",
    "prix_original": 5000,
    "prix_reduit": 2000,
    "heure_recuperation": "18h-19h",
    "quantite_dispo": 5,
}

MEAL_PAYLOAD = {
    "titre": "Riz gras",
    "quantite_dispo": 3,
    "zone": "Cocody",
    "adresse_exacte": "Rue des Jardins",
    "description": "Fait maison, encore chaud",
}


def test_register_rejects_nom_complet_too_long(client):
    response = client.post(
        "/users/",
        json={"nom_complet": "A" * 81, "telephone": "0700000700", "mot_de_passe": "password123"},
    )
    assert response.status_code == 422


def test_register_accepts_unicode_and_emoji_in_nom_complet(client):
    response = client.post(
        "/users/",
        json={"nom_complet": "Amnévi 🍲 Koudjo", "telephone": "0700000701", "mot_de_passe": "password123"},
    )
    assert response.status_code == 200


def test_create_box_rejects_negative_quantite_dispo(client):
    token, _ = register_store(client, telephone_gerant="0700000702")
    payload = {**BOX_PAYLOAD, "quantite_dispo": -5}
    response = client.post("/boxes/", json=payload, headers=auth_headers(token))
    assert response.status_code == 422


def test_create_box_rejects_negative_prix(client):
    token, _ = register_store(client, telephone_gerant="0700000703")
    payload = {**BOX_PAYLOAD, "prix_original": -1000}
    response = client.post("/boxes/", json=payload, headers=auth_headers(token))
    assert response.status_code == 422


def test_create_box_rejects_titre_too_long(client):
    token, _ = register_store(client, telephone_gerant="0700000704")
    payload = {**BOX_PAYLOAD, "titre": "A" * 81}
    response = client.post("/boxes/", json=payload, headers=auth_headers(token))
    assert response.status_code == 422


def test_update_box_rejects_negative_quantite_dispo(client):
    token, _ = register_store(client, telephone_gerant="0700000705")
    box_id = client.post("/boxes/", json=BOX_PAYLOAD, headers=auth_headers(token)).json()["id"]
    response = client.put(f"/boxes/{box_id}", json={"quantite_dispo": -1}, headers=auth_headers(token))
    assert response.status_code == 422


def test_create_community_meal_rejects_negative_quantite_dispo(client):
    token, _ = register_user(client, telephone="0700000706")
    payload = {**MEAL_PAYLOAD, "quantite_dispo": -2}
    response = client.post("/community-meals/", json=payload, headers=auth_headers(token))
    assert response.status_code == 422


def test_create_community_meal_rejects_quantite_dispo_above_30(client):
    token, _ = register_user(client, telephone="0700000707")
    payload = {**MEAL_PAYLOAD, "quantite_dispo": 31}
    response = client.post("/community-meals/", json=payload, headers=auth_headers(token))
    assert response.status_code == 422


def test_create_community_meal_rejects_zone_too_long(client):
    token, _ = register_user(client, telephone="0700000708")
    payload = {**MEAL_PAYLOAD, "zone": "Z" * 61}
    response = client.post("/community-meals/", json=payload, headers=auth_headers(token))
    assert response.status_code == 422


def test_create_community_meal_rejects_description_too_long(client):
    token, _ = register_user(client, telephone="0700000709")
    payload = {**MEAL_PAYLOAD, "description": "D" * 501}
    response = client.post("/community-meals/", json=payload, headers=auth_headers(token))
    assert response.status_code == 422


def test_create_community_meal_accepts_unicode_and_emoji_in_titre(client):
    token, _ = register_user(client, telephone="0700000710")
    payload = {**MEAL_PAYLOAD, "titre": "Attiéké poisson 🐟"}
    response = client.post("/community-meals/", json=payload, headers=auth_headers(token))
    assert response.status_code == 200


def test_create_box_rejects_photo_base64_without_data_image_prefix(client):
    token, _ = register_store(client, telephone_gerant="0700000711")
    payload = {**BOX_PAYLOAD, "photo_base64": "juste-du-texte-pas-une-image"}
    response = client.post("/boxes/", json=payload, headers=auth_headers(token))
    assert response.status_code == 422


def test_create_box_accepts_valid_data_image_prefix(client):
    token, _ = register_store(client, telephone_gerant="0700000712")
    payload = {**BOX_PAYLOAD, "photo_base64": "data:image/jpeg;base64,AAAA"}
    response = client.post("/boxes/", json=payload, headers=auth_headers(token))
    assert response.status_code == 200


def test_create_community_meal_rejects_photo_base64_without_data_image_prefix(client):
    token, _ = register_user(client, telephone="0700000713")
    payload = {**MEAL_PAYLOAD, "photo_base64": "juste-du-texte-pas-une-image"}
    response = client.post("/community-meals/", json=payload, headers=auth_headers(token))
    assert response.status_code == 422
