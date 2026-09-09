import os

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

load_dotenv()

# Pas de valeur par défaut volontairement : un démarrage sans DATABASE_URL doit échouer
# immédiatement plutôt que d'écrire en silence dans une base locale non prévue.
SQLALCHEMY_DATABASE_URL = os.environ["DATABASE_URL"]

# check_same_thread est propre à SQLite : FastAPI peut faire transiter une session entre
# plusieurs threads, ce que le driver SQLite refuse par défaut. L'argument n'existe pas
# côté psycopg2, d'où la condition sur le dialecte.
connect_args = (
    {"check_same_thread": False}
    if SQLALCHEMY_DATABASE_URL.startswith("sqlite")
    else {}
)

engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args=connect_args)

# Création de la classe SessionLocal qui servira d'usine pour générer nos sessions de base de données
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Fonction génératrice permettant de gérer de manière sécurisée le cycle de vie de la session
# Elle servira de dépendance (Dependency Injection) dans nos routes FastAPI
def get_db():
    db = SessionLocal()
    try:
        # Transmet (yield) la session à la requête en cours
        yield db
    finally:
        # Assure la fermeture de la session à la fin de la requête, qu'elle ait réussi ou échoué
        db.close()
