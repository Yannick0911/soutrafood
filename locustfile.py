"""Test de charge léger (Checkpoint 8, PLAN_DURCISSEMENT_LOCAL.md) : attrape
un problème évident (endpoint anormalement lent, pool DB mal configuré),
pas une campagne à l'échelle production. Usage :

    locust -f locustfile.py --host http://127.0.0.1:8010 --headless \
        -u 30 -r 5 -t 30s --csv=/tmp/locust_report

`locust` n'est pas dans requirements.txt : outil de diagnostic ponctuel,
pas une dépendance du projet en exécution. Un seul compte est créé au
démarrage et partagé entre tous les utilisateurs simulés (les routes
d'inscription/connexion sont déjà couvertes par test_rate_limiting.py —
inutile de les re-solliciter ici, et ça déclencherait leur limite de
5/minute pour rien).
"""
import random

from locust import HttpUser, task, between, events

SHARED_TOKEN = {"value": None}


@events.test_start.add_listener
def _create_shared_account(environment, **kwargs):
    import requests

    telephone = f"09{random.randint(10_000_000, 99_999_999)}"
    base = environment.host
    requests.post(
        f"{base}/users/",
        json={"nom_complet": "Charge Test", "telephone": telephone, "mot_de_passe": "password123"},
    )
    r = requests.post(f"{base}/login/", json={"telephone": telephone, "mot_de_passe": "password123"})
    SHARED_TOKEN["value"] = r.json().get("token")


class SoutraFoodUser(HttpUser):
    wait_time = between(0.5, 2)

    @task(5)
    def list_boxes(self):
        self.client.get("/boxes/")

    @task(2)
    def list_community_meals(self):
        self.client.get("/community-meals/")

    @task(1)
    def my_orders(self):
        token = SHARED_TOKEN["value"]
        if token:
            self.client.get("/orders/me", headers={"Authorization": f"Bearer {token}"})
