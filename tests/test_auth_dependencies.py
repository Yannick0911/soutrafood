from datetime import datetime, timedelta

import jwt
import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials

from main import create_access_token, get_current_user, get_current_store, JWT_ALGORITHM
from models import User, Store


def _forged_token(subject_id, token_type, wrong_key="une-autre-cle-que-le-secret-key-reel"):
    return jwt.encode(
        {"sub": str(subject_id), "type": token_type, "exp": datetime.utcnow() + timedelta(days=1)},
        wrong_key,
        algorithm=JWT_ALGORITHM,
    )


def _make_user(db_session, telephone="0700000101"):
    user = User(nom_complet="Test User", telephone=telephone, mot_de_passe_hash="hash")
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


def _make_store(db_session, telephone_gerant="0700000201"):
    store = Store(nom="Test Store", adresse="Adresse", telephone_gerant=telephone_gerant, mot_de_passe_hash="hash")
    db_session.add(store)
    db_session.commit()
    db_session.refresh(store)
    return store


def _bearer(token):
    return HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)


def test_get_current_user_returns_user_for_valid_user_token(db_session):
    user = _make_user(db_session)
    token = create_access_token(user.id, "user", timedelta(days=1))

    result = get_current_user(credentials=_bearer(token), db=db_session)

    assert result.id == user.id


def test_get_current_user_rejects_missing_token(db_session):
    with pytest.raises(HTTPException) as exc_info:
        get_current_user(credentials=None, db=db_session)
    assert exc_info.value.status_code == 401


def test_get_current_user_rejects_expired_token(db_session):
    user = _make_user(db_session)
    token = create_access_token(user.id, "user", timedelta(days=-1))

    with pytest.raises(HTTPException) as exc_info:
        get_current_user(credentials=_bearer(token), db=db_session)
    assert exc_info.value.status_code == 401


def test_get_current_user_rejects_store_type_token(db_session):
    store = _make_store(db_session)
    token = create_access_token(store.id, "store", timedelta(days=1))

    with pytest.raises(HTTPException) as exc_info:
        get_current_user(credentials=_bearer(token), db=db_session)
    assert exc_info.value.status_code == 403


def test_get_current_store_returns_store_for_valid_store_token(db_session):
    store = _make_store(db_session)
    token = create_access_token(store.id, "store", timedelta(hours=1))

    result = get_current_store(credentials=_bearer(token), db=db_session)

    assert result.id == store.id


def test_get_current_store_rejects_missing_token(db_session):
    with pytest.raises(HTTPException) as exc_info:
        get_current_store(credentials=None, db=db_session)
    assert exc_info.value.status_code == 401


def test_get_current_store_rejects_expired_token(db_session):
    store = _make_store(db_session)
    token = create_access_token(store.id, "store", timedelta(hours=-1))

    with pytest.raises(HTTPException) as exc_info:
        get_current_store(credentials=_bearer(token), db=db_session)
    assert exc_info.value.status_code == 401


def test_get_current_store_rejects_user_type_token(db_session):
    user = _make_user(db_session)
    token = create_access_token(user.id, "user", timedelta(days=1))

    with pytest.raises(HTTPException) as exc_info:
        get_current_store(credentials=_bearer(token), db=db_session)
    assert exc_info.value.status_code == 403


def test_get_current_user_rejects_malformed_token(db_session):
    with pytest.raises(HTTPException) as exc_info:
        get_current_user(credentials=_bearer("ceci-nest-pas-un-jwt"), db=db_session)
    assert exc_info.value.status_code == 401


def test_get_current_user_rejects_tampered_signature(db_session):
    user = _make_user(db_session)
    forged = _forged_token(user.id, "user")

    with pytest.raises(HTTPException) as exc_info:
        get_current_user(credentials=_bearer(forged), db=db_session)
    assert exc_info.value.status_code == 401


def test_get_current_store_rejects_malformed_token(db_session):
    with pytest.raises(HTTPException) as exc_info:
        get_current_store(credentials=_bearer("ceci-nest-pas-un-jwt"), db=db_session)
    assert exc_info.value.status_code == 401


def test_get_current_store_rejects_tampered_signature(db_session):
    store = _make_store(db_session)
    forged = _forged_token(store.id, "store")

    with pytest.raises(HTTPException) as exc_info:
        get_current_store(credentials=_bearer(forged), db=db_session)
    assert exc_info.value.status_code == 401
