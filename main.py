from fastapi import FastAPI, Depends
from sqlalchemy.orm import Session

# Importation du moteur de base de données et de la classe de base des modèles
from database import engine, get_db
from models import Base, Store, Box
from schemas import StoreCreate, StoreResponse, BoxCreate, BoxResponse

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


# ==========================================
# Routes pour la gestion des magasins (Store)
# ==========================================

@app.post("/stores/", response_model=StoreResponse)
def create_store(store: StoreCreate, db: Session = Depends(get_db)):
    """Crée un nouveau magasin dans la base de données."""
    # Création de l'objet SQLAlchemy (modèle ORM) à partir des données de la requête
    db_store = Store(**store.model_dump())
    db.add(db_store)
    db.commit()
    db.refresh(db_store)  # Récupère le Store avec son nouvel 'id' généré par la DB
    return db_store


@app.get("/stores/", response_model=list[StoreResponse])
def get_stores(db: Session = Depends(get_db)):
    """Retourne la liste de tous les magasins de la plateforme."""
    stores = db.query(Store).all()
    return stores


# ==========================================
# Routes pour la gestion des paniers (Box)
# ==========================================

@app.post("/boxes/", response_model=BoxResponse)
def create_box(box: BoxCreate, db: Session = Depends(get_db)):
    """Crée un nouveau panier (Box) lié à un magasin."""
    # Création de l'objet SQLAlchemy (modèle ORM) à partir des données de la requête
    db_box = Box(**box.model_dump())
    db.add(db_box)
    db.commit()
    db.refresh(db_box)  # Récupère le Box avec son nouvel 'id' généré par la DB
    return db_box


@app.get("/boxes/", response_model=list[BoxResponse])
def get_boxes(db: Session = Depends(get_db)):
    """Retourne la liste de tous les paniers disponibles sur la plateforme."""
    boxes = db.query(Box).all()
    return boxes
