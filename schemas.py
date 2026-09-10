from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


# ==========================================
# Schémas pour l'entité User
# ==========================================

class UserCreate(BaseModel):
    """Schéma utilisé pour la création d'un utilisateur (données attendues en entrée)."""
    # max_length aligné sur le maxLength=80 du formulaire d'inscription
    # (AuthScreen.jsx) — un appel direct à l'API contournerait sinon toute
    # limite, la validation HTML5 ne protégeant que le frontend.
    nom_complet: str = Field(..., max_length=80)
    telephone: str
    mot_de_passe: str


class UserResponse(BaseModel):
    """Schéma utilisé pour renvoyer les informations de l'utilisateur (on exclut le mot de passe)."""
    id: int
    nom_complet: str
    telephone: str

    # Permet à Pydantic de lire les données issues des modèles SQLAlchemy (ex orm_mode=True)
    model_config = ConfigDict(from_attributes=True)


# ==========================================
# Schémas pour l'entité Store
# ==========================================

class StoreCreate(BaseModel):
    """Schéma pour l'ajout d'un nouveau magasin."""
    nom: str
    adresse: str
    telephone_gerant: str
    mot_de_passe: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class StoreLogin(BaseModel):
    """Schéma pour la connexion d'un magasin (identifiant = telephone_gerant)."""
    telephone_gerant: str
    mot_de_passe: str


class StoreResponse(BaseModel):
    """Schéma de réponse pour un magasin."""
    id: int
    nom: str
    adresse: str
    telephone_gerant: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None

    model_config = ConfigDict(from_attributes=True)


# ==========================================
# Schémas pour l'entité Box
# ==========================================

# Base64 ≈ 4/3 de la taille décodée ; 2 000 000 caractères ≈ 1,5 Mo décodé,
# large marge au-dessus de la sortie réelle de compressImage.js (800px/JPEG
# 0.6, quelques centaines de Ko), tout en bloquant un payload abusif.
PHOTO_BASE64_MAX_LENGTH = 2_000_000


def _validate_photo_base64_prefix(value: Optional[str]) -> Optional[str]:
    """Vérifie que le champ est bien un data URI image, pas un texte
    arbitraire détourné dans ce champ (coût quasi nul, en plus de la limite
    de taille déjà en place)."""
    if value is not None and not value.startswith("data:image/"):
        raise ValueError("photo_base64 doit être un data URI image (préfixe 'data:image/')")
    return value


# Bornes alignées sur les min/max/maxLength déjà posés côté formulaire
# (StoreDashboard.jsx) — sans elles, un appel direct à l'API contourne
# entièrement la validation HTML5 (quantité/prix négatifs, titre géant).
PRIX_MAX = 500_000
QUANTITE_BOX_MAX = 200
TITRE_MAX_LENGTH = 80
HEURE_RECUPERATION_MAX_LENGTH = 20


class BoxCreate(BaseModel):
    """Schéma pour la création d'un panier Too Good To Go."""
    titre: str = Field(..., max_length=TITRE_MAX_LENGTH)
    prix_original: int = Field(..., ge=1, le=PRIX_MAX)
    prix_reduit: int = Field(..., ge=1, le=PRIX_MAX)
    heure_recuperation: str = Field(..., max_length=HEURE_RECUPERATION_MAX_LENGTH)
    quantite_dispo: int = Field(..., ge=0, le=QUANTITE_BOX_MAX)
    photo_base64: Optional[str] = Field(None, max_length=PHOTO_BASE64_MAX_LENGTH)

    _check_photo_base64 = field_validator("photo_base64")(_validate_photo_base64_prefix)


class BoxUpdate(BaseModel):
    """Schéma pour la mise à jour partielle d'un panier."""
    titre: Optional[str] = Field(None, max_length=TITRE_MAX_LENGTH)
    photo_base64: Optional[str] = Field(None, max_length=PHOTO_BASE64_MAX_LENGTH)
    prix_original: Optional[int] = Field(None, ge=1, le=PRIX_MAX)
    prix_reduit: Optional[int] = Field(None, ge=1, le=PRIX_MAX)
    quantite_dispo: Optional[int] = Field(None, ge=0, le=QUANTITE_BOX_MAX)
    heure_recuperation: Optional[str] = Field(None, max_length=HEURE_RECUPERATION_MAX_LENGTH)

    _check_photo_base64 = field_validator("photo_base64")(_validate_photo_base64_prefix)


class BoxResponse(BaseModel):
    """Schéma de réponse complet pour un panier."""
    id: int
    store_id: int
    titre: str
    prix_original: int
    prix_reduit: int
    quantite_dispo: int
    heure_recuperation: str
    photo_base64: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


# ==========================================
# Schémas pour l'entité Order
# ==========================================

class OrderCreate(BaseModel):
    """Schéma de création basique pour passer une commande."""
    box_id: int


class OrderRate(BaseModel):
    """Schéma pour la notation d'une commande."""
    note: int


class OrderResponse(BaseModel):
    """Schéma de réponse renvoyant tous les détails générés (date, statut, code secret...)."""
    id: int
    user_id: int
    box_id: int
    date_commande: datetime
    statut: str
    code_validation: str
    note: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)


# ==========================================
# Routes pour le Coin des Voisins
# ==========================================

# Bornes alignées sur les min/max/maxLength posés côté formulaire
# (CommunityScreen.jsx) — plafond volontairement différent de QUANTITE_BOX_MAX
# (30 parts pour un repas partagé entre voisins, contre 200 pour un panier
# commerçant).
QUANTITE_MEAL_MAX = 30
ZONE_MAX_LENGTH = 60
ADRESSE_EXACTE_MAX_LENGTH = 200
DESCRIPTION_MAX_LENGTH = 500


class CommunityMealCreate(BaseModel):
    titre: str = Field(..., max_length=TITRE_MAX_LENGTH)
    quantite_dispo: int = Field(..., ge=0, le=QUANTITE_MEAL_MAX)
    zone: str = Field(..., max_length=ZONE_MAX_LENGTH)
    adresse_exacte: str = Field(..., max_length=ADRESSE_EXACTE_MAX_LENGTH)
    description: str = Field(..., max_length=DESCRIPTION_MAX_LENGTH)
    photo_base64: Optional[str] = Field(None, max_length=PHOTO_BASE64_MAX_LENGTH)

    _check_photo_base64 = field_validator("photo_base64")(_validate_photo_base64_prefix)

class CommunityMealResponse(BaseModel):
    id: int
    user_id: int
    titre: str
    quantite_dispo: int
    zone: str
    description: str
    date_creation: datetime
    photo_base64: Optional[str] = None
    # On n'inclut délibérément PAS adresse_exacte ni date_fermeture ici par sécurité.

    model_config = ConfigDict(from_attributes=True)

class CommunityOrderCreate(BaseModel):
    meal_id: int

class CommunityOrderSuccess(BaseModel):
    code_validation: str
    adresse_exacte: str
    telephone_cuisinier: str


class CommunityOrderStatutUpdate(BaseModel):
    """Le donneur marque une réservation reçue — jamais "en_attente" en entrée,
    seul le système pose ce statut par défaut à la création."""
    statut: Literal["recuperee", "non_recuperee"]


class CommunityOrderRecu(BaseModel):
    """Une réservation reçue par le donneur sur l'un de ses dons — construite
    manuellement dans la route (jointure meal + user), pas via from_attributes."""
    id: int
    meal_id: int
    meal_titre: str
    reservataire_nom: str
    statut: str
    date_reservation: datetime
