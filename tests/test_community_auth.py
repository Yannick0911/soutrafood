from helpers import register_user, register_store, auth_headers

MEAL_PAYLOAD = {
    "titre": "Riz sauce arachide",
    "quantite_dispo": 3,
    "zone": "Cocody",
    "adresse_exacte": "Rue des Jardins",
    "description": "Fait maison",
}


def test_create_community_meal_requires_token(client):
    response = client.post("/community-meals/", json=MEAL_PAYLOAD)
    assert response.status_code == 401


def test_create_community_meal_rejects_store_token(client):
    store_token, _ = register_store(client, telephone_gerant="0700001101")
    response = client.post("/community-meals/", json=MEAL_PAYLOAD, headers=auth_headers(store_token))
    assert response.status_code == 403


def test_create_community_meal_uses_user_id_from_token(client):
    token, user_id = register_user(client, telephone="0700001201")

    response = client.post("/community-meals/", json=MEAL_PAYLOAD, headers=auth_headers(token))

    assert response.status_code == 200
    assert response.json()["user_id"] == user_id


def test_create_community_meal_ignores_injected_user_id(client):
    token, user_id = register_user(client, telephone="0700001202")
    _, other_user_id = register_user(client, telephone="0700001203")

    payload = {**MEAL_PAYLOAD, "user_id": other_user_id}
    response = client.post("/community-meals/", json=payload, headers=auth_headers(token))

    assert response.status_code == 200
    assert response.json()["user_id"] == user_id


def test_delete_community_meal_requires_token(client):
    token, _ = register_user(client, telephone="0700001204")
    meal_id = client.post("/community-meals/", json=MEAL_PAYLOAD, headers=auth_headers(token)).json()["id"]

    response = client.delete(f"/community-meals/{meal_id}")
    assert response.status_code == 401


def test_delete_community_meal_rejects_non_owner_user(client):
    token, _ = register_user(client, telephone="0700001205")
    meal_id = client.post("/community-meals/", json=MEAL_PAYLOAD, headers=auth_headers(token)).json()["id"]

    other_token, _ = register_user(client, telephone="0700001206")
    response = client.delete(f"/community-meals/{meal_id}", headers=auth_headers(other_token))
    assert response.status_code == 403


def test_delete_community_meal_allows_owner_user(client):
    # Cas simple sans réservation : pas de régression une fois le contrôle 409 ajouté.
    token, _ = register_user(client, telephone="0700001207")
    meal_id = client.post("/community-meals/", json=MEAL_PAYLOAD, headers=auth_headers(token)).json()["id"]

    response = client.delete(f"/community-meals/{meal_id}", headers=auth_headers(token))
    assert response.status_code == 200


def test_delete_community_meal_with_existing_reservation_returns_409(client):
    # Bug découvert en test manuel (checkpoint D) : supprimer un plat déjà réservé
    # plantait en 500 (IntegrityError, NOT NULL sur community_orders.meal_id).
    # Décision produit : bloquer la suppression (409), pas supprimer la réservation
    # en cascade — une réservation ne doit jamais disparaître silencieusement.
    cook_token, _ = register_user(client, telephone="0700001213")
    meal_id = client.post("/community-meals/", json=MEAL_PAYLOAD, headers=auth_headers(cook_token)).json()["id"]

    buyer_token, _ = register_user(client, telephone="0700001214")
    reservation = client.post("/community-orders/", json={"meal_id": meal_id}, headers=auth_headers(buyer_token))
    assert reservation.status_code == 200

    response = client.delete(f"/community-meals/{meal_id}", headers=auth_headers(cook_token))

    assert response.status_code == 409
    assert response.json()["detail"] == "Impossible de supprimer un repas avec des réservations actives"


def test_create_community_order_requires_token(client):
    cook_token, _ = register_user(client, telephone="0700001208")
    meal_id = client.post("/community-meals/", json=MEAL_PAYLOAD, headers=auth_headers(cook_token)).json()["id"]

    response = client.post("/community-orders/", json={"meal_id": meal_id})
    assert response.status_code == 401


def test_create_community_order_uses_user_id_from_token(client):
    cook_token, _ = register_user(client, telephone="0700001209")
    meal_id = client.post("/community-meals/", json=MEAL_PAYLOAD, headers=auth_headers(cook_token)).json()["id"]

    buyer_token, buyer_id = register_user(client, telephone="0700001210")
    response = client.post("/community-orders/", json={"meal_id": meal_id}, headers=auth_headers(buyer_token))

    assert response.status_code == 200


def test_create_community_order_ignores_injected_user_id_for_self_reservation_check(client):
    # Le cuisinier essaie de réserver son propre plat en falsifiant user_id vers un autre compte :
    # le user_id du token doit prévaloir, donc l'auto-réservation doit rester bloquée (400).
    cook_token, cook_id = register_user(client, telephone="0700001211")
    meal_id = client.post("/community-meals/", json=MEAL_PAYLOAD, headers=auth_headers(cook_token)).json()["id"]
    _, other_id = register_user(client, telephone="0700001212")

    response = client.post(
        "/community-orders/",
        json={"meal_id": meal_id, "user_id": other_id},
        headers=auth_headers(cook_token),
    )

    assert response.status_code == 400
