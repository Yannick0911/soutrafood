def test_root_is_public(client):
    assert client.get("/").status_code == 200


def test_list_stores_is_public(client):
    assert client.get("/stores/").status_code == 200


def test_list_boxes_is_public(client):
    assert client.get("/boxes/").status_code == 200


def test_list_community_meals_is_public(client):
    assert client.get("/community-meals/").status_code == 200
