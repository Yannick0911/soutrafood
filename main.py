from fastapi import FastAPI

# Importation du moteur de base de données et de la classe de base des modèles
from database import engine
from models import Base

# Création de toutes les tables dans la base de données au démarrage
# Si les tables existent déjà, SQLAlchemy s'assure de ne pas les écraser
Base.metadata.create_all(bind=engine)

# Initialisation de l'application FastAPI avec un titre personnalisé
app = FastAPI(title="SoutraFood API")

# Route racine (Root endpoint)
# Permet de vérifier rapidement que le serveur est bien démarré et fonctionnel
@app.get("/")
def root():
    return {"message": "Bienvenue sur l'API de SoutraFood, le Too Good To Go Ivoirien !"}
