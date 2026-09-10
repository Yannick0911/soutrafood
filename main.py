import logging
import os
import random
import secrets
import string
import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import Optional

import jwt
from fastapi import FastAPI, Depends, HTTPException, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from passlib.context import CryptContext
from pydantic import BaseModel
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

# Importation du moteur de base de données et de la classe de base des modèles
from database import engine, get_db
from models import Base, Store, Box, User, Order, CommunityMeal, CommunityOrder, RevokedToken
from schemas import StoreCreate, StoreResponse, StoreLogin, BoxCreate, BoxUpdate, BoxResponse, UserCreate, UserResponse, OrderCreate, OrderResponse, OrderRate, CommunityMealCreate, CommunityMealResponse, CommunityOrderCreate, CommunityOrderSuccess, CommunityOrderStatutUpdate, CommunityOrderRecu

# Création de toutes les tables dans la base de données au démarrage
# Si les tables existent déjà, SQLAlchemy s'assure de ne pas les écraser
Base.metadata.create_all(bind=engine)

# Logs structurés minimaux (00-code-quality-core.md §10) : rien n'existait
# avant, une erreur applicative disparaissait silencieusement. Pas de
# service centralisé (Sentry) — hors périmètre local, voir DETTE.md.
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("soutrafood")

@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(cleanup_community_meals())
    yield
    task.cancel()

# Initialisation de l'application FastAPI avec un titre personnalisé
app = FastAPI(title="SoutraFood API", lifespan=lifespan)

# Rate limiting basique (10-security-checklist.md) — limite fixe par IP,
# pas de throttling progressif (hors périmètre "basique" demandé).
limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter


@app.exception_handler(RateLimitExceeded)
async def rate_limit_exceeded_handler(request: Request, exc: RateLimitExceeded):
    logger.warning("Rate limit dépassé pour %s sur %s", get_remote_address(request), request.url.path)
    response = JSONResponse({"detail": "Trop de tentatives, réessayez plus tard."}, status_code=429)
    response.headers["Retry-After"] = "60"
    return response

# Configuration CORS pilotée par CORS_ORIGINS (liste blanche explicite, jamais de wildcard)
CORS_ORIGINS = os.environ.get("CORS_ORIGINS", "").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in CORS_ORIGINS if o.strip()],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request, call_next):
    """En-têtes de sécurité HTTP de base (10-security-checklist.md).
    HSTS est envoyé même en HTTP local : les navigateurs l'ignorent hors
    HTTPS par spec, donc pas besoin de le conditionner à l'environnement."""
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    response.headers["Content-Security-Policy"] = "default-src 'self'"
    response.headers["Permissions-Policy"] = "geolocation=(), camera=(), microphone=()"
    return response


# bcrypt__rounds=12 figé explicitement (10-security-checklist.md : coût >= 12)
# plutôt que de compter sur le défaut actuel de passlib, qui pourrait changer.
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto", bcrypt__rounds=12)


def generate_validation_code() -> str:
    """Code de retrait à 6 caractères (lettres majuscules + chiffres), partagé
    entre les commandes de panier et les réservations de plat voisin."""
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))

def get_password_hash(password):
    return pwd_context.hash(password)

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

class UserLogin(BaseModel):
    telephone: str
    mot_de_passe: str


# ==========================================
# JWT — génération et vérification des tokens
# ==========================================

# Pas de valeur par défaut : une clé de signature manquante doit faire échouer le
# démarrage immédiatement plutôt que de signer des tokens avec une valeur devinée.
SECRET_KEY = os.environ["SECRET_KEY"]
JWT_ALGORITHM = "HS256"

# Pas de mécanisme de rafraîchissement prévu (voir PLAN_AUTH.md section 2.4ter) :
# durée différenciée entre un usage occasionnel (User) et un usage professionnel
# quotidien avec des capacités d'écriture plus sensibles (Store).
USER_TOKEN_EXPIRE_DAYS = 7
STORE_TOKEN_EXPIRE_HOURS = 24

# auto_error=False : on gère nous-mêmes le cas "pas de token" pour renvoyer 401
# (le comportement par défaut de HTTPBearer renvoie 403, réservé ici au cas
# "authentifié mais mauvais type de token").
bearer_scheme = HTTPBearer(auto_error=False)


def create_access_token(subject_id: int, token_type: str, expires_delta: timedelta) -> str:
    payload = {
        "sub": str(subject_id),
        "type": token_type,
        "jti": secrets.token_hex(16),
        "exp": datetime.utcnow() + expires_delta,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=JWT_ALGORITHM)


def _decode_token(credentials: HTTPAuthorizationCredentials | None, db: Session) -> dict:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Token manquant")
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError:
        logger.warning("Token JWT invalide ou expiré présenté")
        raise HTTPException(status_code=401, detail="Token invalide ou expiré")
    if db.query(RevokedToken).filter(RevokedToken.jti == payload.get("jti")).first():
        logger.warning("Tentative d'utilisation d'un token révoqué (sub=%s)", payload.get("sub"))
        raise HTTPException(status_code=401, detail="Token révoqué")
    return payload


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    payload = _decode_token(credentials, db)
    if payload.get("type") != "user":
        raise HTTPException(status_code=403, detail="Ce token n'est pas un token utilisateur")
    user = db.query(User).filter(User.id == int(payload["sub"])).first()
    if not user:
        raise HTTPException(status_code=401, detail="Utilisateur introuvable")
    return user


def get_current_store(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Store:
    payload = _decode_token(credentials, db)
    if payload.get("type") != "store":
        raise HTTPException(status_code=403, detail="Ce token n'est pas un token magasin")
    store = db.query(Store).filter(Store.id == int(payload["sub"])).first()
    if not store:
        raise HTTPException(status_code=401, detail="Magasin introuvable")
    return store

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
    # Vérification des doublons sur le numéro de téléphone (même pattern que create_user)
    existing_store = db.query(Store).filter(Store.telephone_gerant == store.telephone_gerant).first()
    if existing_store:
        raise HTTPException(status_code=400, detail="Ce numéro de téléphone est déjà utilisé.")

    # Création de l'objet SQLAlchemy (modèle ORM) à partir des données de la requête
    store_data = store.model_dump()
    store_data["mot_de_passe_hash"] = get_password_hash(store_data.pop("mot_de_passe"))
    db_store = Store(**store_data)
    db.add(db_store)
    try:
        db.commit()
    except IntegrityError:
        # Filet de sécurité contre la fenêtre de course entre la vérification
        # ci-dessus et le commit (deux inscriptions concurrentes sur le même
        # numéro) — la contrainte UNIQUE en base tranche, jamais un 500 brut.
        db.rollback()
        raise HTTPException(status_code=400, detail="Ce numéro de téléphone est déjà utilisé.")
    db.refresh(db_store)  # Récupère le Store avec son nouvel 'id' généré par la DB
    return db_store


@app.get("/stores/", response_model=list[StoreResponse])
def get_stores(skip: int = 0, limit: int = Query(50, le=200), db: Session = Depends(get_db)):
    """Retourne la liste de tous les magasins de la plateforme."""
    stores = db.query(Store).offset(skip).limit(limit).all()
    return stores


# ==========================================
# Routes pour la gestion des paniers (Box)
# ==========================================

@app.post("/boxes/", response_model=BoxResponse)
def create_box(box: BoxCreate, current_store: Store = Depends(get_current_store), db: Session = Depends(get_db)):
    """Crée un nouveau panier (Box) lié au magasin authentifié."""
    if box.prix_reduit >= box.prix_original:
        raise HTTPException(status_code=400, detail="Le prix réduit doit être strictement inférieur au prix original.")
    # Création de l'objet SQLAlchemy (modèle ORM) à partir des données de la requête
    db_box = Box(**box.model_dump(), store_id=current_store.id)
    db.add(db_box)
    db.commit()
    db.refresh(db_box)  # Récupère le Box avec son nouvel 'id' généré par la DB
    return db_box


@app.get("/boxes/", response_model=list[BoxResponse])
def get_boxes(skip: int = 0, limit: int = Query(50, le=200), db: Session = Depends(get_db)):
    """Retourne la liste de tous les paniers disponibles sur la plateforme."""
    boxes = db.query(Box).offset(skip).limit(limit).all()
    return boxes


@app.put("/boxes/{box_id}", response_model=BoxResponse)
def update_box(box_id: int, box_update: BoxUpdate, current_store: Store = Depends(get_current_store), db: Session = Depends(get_db)):
    """Modifie un panier existant, réservé au magasin propriétaire."""
    db_box = db.query(Box).filter(Box.id == box_id).first()
    if not db_box:
        raise HTTPException(status_code=404, detail="Panier introuvable")
    if db_box.store_id != current_store.id:
        raise HTTPException(status_code=403, detail="Ce panier n'appartient pas à ce magasin")

    update_data = box_update.model_dump(exclude_unset=True)
    
    # Validation logique des prix si on les met à jour
    new_prix_reduit = update_data.get("prix_reduit", db_box.prix_reduit)
    new_prix_original = update_data.get("prix_original", db_box.prix_original)
    
    if new_prix_reduit >= new_prix_original:
        raise HTTPException(status_code=400, detail="Le prix réduit doit être strictement inférieur au prix original.")

    for key, value in update_data.items():
        setattr(db_box, key, value)
        
    db.commit()
    db.refresh(db_box)
    return db_box


@app.delete("/boxes/{box_id}")
def delete_box(box_id: int, current_store: Store = Depends(get_current_store), db: Session = Depends(get_db)):
    """Supprime un panier de la plateforme, réservé au magasin propriétaire."""
    db_box = db.query(Box).filter(Box.id == box_id).first()
    if not db_box:
        raise HTTPException(status_code=404, detail="Panier introuvable")
    if db_box.store_id != current_store.id:
        raise HTTPException(status_code=403, detail="Ce panier n'appartient pas à ce magasin")

    db.delete(db_box)
    db.commit()
    return {"message": "Panier supprimé avec succès"}


# ==========================================
# Routes pour la gestion des Utilisateurs (User)
# ==========================================

@app.post("/users/", response_model=UserResponse)
@limiter.limit("5/minute")
def create_user(request: Request, user: UserCreate, db: Session = Depends(get_db)):
    """Crée un nouvel utilisateur."""
    # Vérification des doublons sur le numéro de téléphone
    existing_user = db.query(User).filter(User.telephone == user.telephone).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Ce numéro de téléphone est déjà utilisé.")
        
    # Instanciation de l'objet SQLAlchemy pour l'utilisateur
    user_data = user.model_dump()
    # On mappe manuellement le mot de passe vers le bon nom de colonne
    db_user = User(
        nom_complet=user_data["nom_complet"],
        telephone=user_data["telephone"],
        mot_de_passe_hash=get_password_hash(user_data["mot_de_passe"])
    )
    db.add(db_user)
    try:
        db.commit()
    except IntegrityError:
        # Même filet de sécurité que create_store : contre la fenêtre de
        # course entre la vérification ci-dessus et le commit.
        db.rollback()
        raise HTTPException(status_code=400, detail="Ce numéro de téléphone est déjà utilisé.")
    db.refresh(db_user)
    return db_user


@app.get("/users/me", response_model=UserResponse)
def get_my_user(current_user: User = Depends(get_current_user)):
    """Renvoie les informations de l'utilisateur authentifié."""
    return current_user


@app.post("/login/")
@limiter.limit("5/minute")
def login(request: Request, user: UserLogin, db: Session = Depends(get_db)):
    """Connecte l'utilisateur et vérifie son mot de passe."""
    db_user = db.query(User).filter(User.telephone == user.telephone).first()
    if not db_user or not verify_password(user.mot_de_passe, db_user.mot_de_passe_hash):
        raise HTTPException(status_code=401, detail="Identifiants incorrects")

    token = create_access_token(db_user.id, "user", timedelta(days=USER_TOKEN_EXPIRE_DAYS))
    return {"id": db_user.id, "telephone": db_user.telephone, "nom_complet": db_user.nom_complet, "token": token}


@app.post("/stores/login/")
@limiter.limit("5/minute")
def store_login(request: Request, store: StoreLogin, db: Session = Depends(get_db)):
    """Connecte un magasin partenaire et vérifie son mot de passe."""
    db_store = db.query(Store).filter(Store.telephone_gerant == store.telephone_gerant).first()
    if not db_store or not verify_password(store.mot_de_passe, db_store.mot_de_passe_hash):
        raise HTTPException(status_code=401, detail="Identifiants incorrects")

    token = create_access_token(db_store.id, "store", timedelta(hours=STORE_TOKEN_EXPIRE_HOURS))
    return {"id": db_store.id, "nom": db_store.nom, "token": token}


@app.post("/logout/", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    """Révoque le jeton présenté, qu'il s'agisse d'un token user ou store —
    une seule route pour les deux, le logout n'a pas besoin de connaître le
    type de compte, juste d'invalider ce jeton précis."""
    payload = _decode_token(credentials, db)
    db.add(RevokedToken(jti=payload["jti"], expire_at=datetime.utcfromtimestamp(payload["exp"])))
    db.commit()


# ==========================================
# Routes pour la gestion des Commandes (Order)
# ==========================================

@app.post("/orders/", response_model=OrderResponse)
@limiter.limit("20/minute")
def create_order(
    request: Request,
    order: OrderCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Logique métier d'une commande :
    1. Validation du panier (existe-t-il ? reste-t-il du stock ?).
    2. Génération automatique d'un code de retrait secret.
    3. Enregistrement de la commande en base.
    4. Décrémentation de la quantité disponible du panier.
    """
    # 1. On cherche la boite correspondante, verrouillée pour la durée de la
    # transaction (SELECT ... FOR UPDATE) : sans ce verrou, deux réservations
    # concurrentes sur le dernier exemplaire peuvent toutes les deux lire
    # quantite_dispo=1 avant que l'une des deux ne commite, et survendre.
    box = db.query(Box).filter(Box.id == order.box_id).with_for_update().first()

    # 2. Vérification de la disponibilité
    if not box or box.quantite_dispo < 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Panier non disponible ou épuisé"
        )

    # 3. Génération du code de validation
    code_secret = generate_validation_code()

    # 4. Création de la commande
    db_order = Order(
        user_id=current_user.id,
        box_id=order.box_id,
        code_validation=code_secret
    )
    db.add(db_order)
    
    # 5. Décrémentation du stock disponible pour ce panier
    box.quantite_dispo -= 1
    
    db.commit()
    db.refresh(db_order)
    
    return db_order


@app.get("/orders/me", response_model=list[OrderResponse])
def get_my_orders(
    skip: int = 0,
    limit: int = Query(50, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Liste les commandes de l'utilisateur authentifié."""
    return db.query(Order).filter(Order.user_id == current_user.id).offset(skip).limit(limit).all()


@app.get("/stores/me/orders/", response_model=list[OrderResponse])
def get_my_store_orders(
    skip: int = 0,
    limit: int = Query(50, le=200),
    current_store: Store = Depends(get_current_store),
    db: Session = Depends(get_db),
):
    """Liste les commandes passées sur les paniers du magasin authentifié."""
    return (
        db.query(Order)
        .join(Box, Order.box_id == Box.id)
        .filter(Box.store_id == current_store.id)
        .offset(skip)
        .limit(limit)
        .all()
    )


@app.post("/orders/{order_id}/rate", response_model=OrderResponse)
def rate_order(order_id: int, order_rate: OrderRate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Permet d'ajouter ou mettre à jour la note d'une commande, réservé au propriétaire."""
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Commande introuvable")
    if order.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Cette commande n'appartient pas à cet utilisateur")

    order.note = order_rate.note
    db.commit()
    db.refresh(order)
    return order


# ==========================================
# Routes pour le Coin des Voisins
# ==========================================

@app.post("/community-meals/", response_model=CommunityMealResponse)
def create_community_meal(meal: CommunityMealCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db_meal = CommunityMeal(**meal.model_dump(), user_id=current_user.id)
    db.add(db_meal)
    db.commit()
    db.refresh(db_meal)
    return db_meal

@app.get("/community-meals/", response_model=list[CommunityMealResponse])
def get_community_meals(skip: int = 0, limit: int = Query(50, le=200), db: Session = Depends(get_db)):
    return (
        db.query(CommunityMeal)
        .filter(CommunityMeal.quantite_dispo > 0)
        .order_by(CommunityMeal.id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )

# Mécanisme de fiabilité, Le Coin des Voisins (PLAN_FIABILITE_VOISINS.md) —
# valeurs V1 non calibrées sur un usage réel, voir DECISIONS.md.
RESTRICTION_SEUIL_NON_RECUPEREES = 3
RESTRICTION_FENETRE = 5
RESTRICTION_DUREE_JOURS = 14


def _restriction_active(user_id: int, db: Session, now: datetime) -> tuple[bool, Optional[datetime]]:
    """Calculée à la volée à chaque tentative de réservation (Approche A,
    PLAN_FIABILITE_VOISINS.md §3) : pas de champ de restriction stocké, la
    restriction se lève d'elle-même par simple écoulement du temps."""
    recentes = (
        db.query(CommunityOrder)
        .filter(CommunityOrder.user_id == user_id, CommunityOrder.statut != "en_attente")
        .order_by(CommunityOrder.date_reservation.desc())
        .limit(RESTRICTION_FENETRE)
        .all()
    )
    non_recuperees = [o for o in recentes if o.statut == "non_recuperee"]
    if len(non_recuperees) < RESTRICTION_SEUIL_NON_RECUPEREES:
        return False, None
    restriction_fin = recentes[0].date_reservation + timedelta(days=RESTRICTION_DUREE_JOURS)
    return now < restriction_fin, restriction_fin


@app.post("/community-orders/", response_model=CommunityOrderSuccess)
@limiter.limit("20/minute")
def create_community_order(
    request: Request,
    order: CommunityOrderCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Restriction de fiabilité vérifiée en premier, avant le verrou/contrôle
    # de stock du plat ciblé : "tu ne peux pas réserver de don en ce moment"
    # est l'information la plus utile pour un utilisateur restreint,
    # indépendamment du plat visé (PLAN_FIABILITE_VOISINS.md §3bis).
    restreint, restriction_fin = _restriction_active(current_user.id, db, datetime.utcnow())
    if restreint:
        raise HTTPException(
            status_code=403,
            detail={
                "message": "Vous êtes temporairement restreint sur les réservations de dons suite à plusieurs non-récupérations récentes.",
                "restreint_jusqu_au": restriction_fin.isoformat(),
            },
        )

    # Vérifier si le plat existe, verrouillé pour la durée de la transaction
    # (même risque de survente concurrente que sur les paniers, voir create_order)
    db_meal = db.query(CommunityMeal).filter(CommunityMeal.id == order.meal_id).with_for_update().first()
    if not db_meal:
        raise HTTPException(status_code=404, detail="Plat introuvable")

    # Sécurité: empêcher la réservation de son propre plat
    if db_meal.user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Vous ne pouvez pas réserver votre propre plat.")

    if db_meal.quantite_dispo <= 0:
        raise HTTPException(status_code=400, detail="Ce plat n'est plus disponible.")

    # Décrémenter la quantité
    db_meal.quantite_dispo -= 1

    # Si la quantité tombe à 0, marquer la date_fermeture
    if db_meal.quantite_dispo == 0:
        db_meal.date_fermeture = datetime.utcnow()

    # Créer le code
    code = generate_validation_code()

    # Créer la réservation
    db_order = CommunityOrder(user_id=current_user.id, meal_id=order.meal_id, code_validation=code)
    db.add(db_order)
    db.commit()
    
    # Récupérer le téléphone du créateur
    creator = db.query(User).filter(User.id == db_meal.user_id).first()
    
    return CommunityOrderSuccess(
        code_validation=code,
        adresse_exacte=db_meal.adresse_exacte,
        telephone_cuisinier=creator.telephone if creator else "Inconnu"
    )

@app.get("/community-orders/recus", response_model=list[CommunityOrderRecu])
def get_received_community_orders(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Réservations reçues sur les dons publiés par l'utilisateur authentifié —
    corrige la disparition d'un don entièrement réservé de son propre profil
    (GET /community-meals/ exclut quantite_dispo == 0, voir PLAN_FIABILITE_VOISINS.md §0bis)."""
    rows = (
        db.query(CommunityOrder, CommunityMeal, User)
        .join(CommunityMeal, CommunityOrder.meal_id == CommunityMeal.id)
        .join(User, CommunityOrder.user_id == User.id)
        .filter(CommunityMeal.user_id == current_user.id)
        .order_by(CommunityOrder.date_reservation.desc())
        .all()
    )
    return [
        CommunityOrderRecu(
            id=order.id,
            meal_id=meal.id,
            meal_titre=meal.titre,
            reservataire_nom=reservataire.nom_complet,
            statut=order.statut,
            date_reservation=order.date_reservation,
        )
        for order, meal, reservataire in rows
    ]

@app.post("/community-orders/{order_id}/statut", response_model=CommunityOrderRecu)
def set_community_order_statut(
    order_id: int,
    update: CommunityOrderStatutUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Le donneur marque une réservation reçue "récupérée" ou "non récupérée".
    Pas de verrou anti-correction (assumé, PLAN_FIABILITE_VOISINS.md §2)."""
    db_order = db.query(CommunityOrder).filter(CommunityOrder.id == order_id).first()
    if not db_order:
        raise HTTPException(status_code=404, detail="Réservation introuvable")

    db_meal = db.query(CommunityMeal).filter(CommunityMeal.id == db_order.meal_id).first()
    if not db_meal or db_meal.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Non autorisé à modifier cette réservation")

    db_order.statut = update.statut
    db.commit()

    reservataire = db.query(User).filter(User.id == db_order.user_id).first()
    return CommunityOrderRecu(
        id=db_order.id,
        meal_id=db_meal.id,
        meal_titre=db_meal.titre,
        reservataire_nom=reservataire.nom_complet if reservataire else "Inconnu",
        statut=db_order.statut,
        date_reservation=db_order.date_reservation,
    )

@app.delete("/community-meals/{meal_id}")
def delete_community_meal(meal_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db_meal = db.query(CommunityMeal).filter(CommunityMeal.id == meal_id).first()
    if not db_meal:
        raise HTTPException(status_code=404, detail="Plat introuvable")

    if db_meal.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Non autorisé à supprimer ce plat")

    has_reservations = db.query(CommunityOrder).filter(CommunityOrder.meal_id == meal_id).first() is not None
    if has_reservations:
        raise HTTPException(status_code=409, detail="Impossible de supprimer un repas avec des réservations actives")

    db.delete(db_meal)
    db.commit()
    return {"message": "Plat supprimé avec succès"}

async def cleanup_community_meals():
    """Tâche de fond asynchrone qui tourne toutes les 15 minutes pour purger les photos après 3h de fermeture."""
    while True:
        await asyncio.sleep(900)  # 15 minutes (900 sec)
        with Session(engine) as db:
            three_hours_ago = datetime.utcnow() - timedelta(hours=3)
            meals_to_clean = db.query(CommunityMeal).filter(
                CommunityMeal.date_fermeture.isnot(None),
                CommunityMeal.date_fermeture < three_hours_ago,
                CommunityMeal.photo_base64.isnot(None)
            ).all()
            
            if meals_to_clean:
                for meal in meals_to_clean:
                    meal.photo_base64 = None
                db.commit()

