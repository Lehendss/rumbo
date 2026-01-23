from datetime import timedelta

from app.auth import SESSION_COOKIE
from app.clock import utcnow
from app.models import UserSession
from tests.conftest import PASSWORD


def test_login_sets_httponly_session_cookie(client, make_user):
    make_user("ana@rumbo.ec")

    response = client.post("/api/auth/login", json={"email": "ana@rumbo.ec", "password": PASSWORD})

    assert response.status_code == 200
    assert response.json()["email"] == "ana@rumbo.ec"
    cookie = response.headers["set-cookie"]
    assert cookie.startswith(f"{SESSION_COOKIE}=")
    assert "HttpOnly" in cookie


def test_login_is_case_insensitive_on_email(client, make_user):
    make_user("ana@rumbo.ec")

    response = client.post(
        "/api/auth/login", json={"email": " Ana@Rumbo.ec ", "password": PASSWORD}
    )

    assert response.status_code == 200


def test_wrong_password_and_unknown_email_get_the_same_message(client, make_user):
    make_user("ana@rumbo.ec")

    wrong_password = client.post("/api/auth/login", json={"email": "ana@rumbo.ec", "password": "x"})
    unknown_email = client.post(
        "/api/auth/login", json={"email": "nadie@rumbo.ec", "password": "x"}
    )

    assert wrong_password.status_code == unknown_email.status_code == 401
    assert wrong_password.json() == unknown_email.json()
    assert wrong_password.json()["detail"] == "Correo o contraseña incorrectos"


def test_inactive_user_cannot_log_in(client, make_user):
    make_user("ana@rumbo.ec", active=False)

    response = client.post("/api/auth/login", json={"email": "ana@rumbo.ec", "password": PASSWORD})

    assert response.status_code == 401


def test_me_requires_a_session(client):
    assert client.get("/api/auth/me").status_code == 401


def test_me_returns_the_logged_in_user(client, login):
    login("ana@rumbo.ec")

    response = client.get("/api/auth/me")

    assert response.status_code == 200
    assert response.json()["name"] == "Ana Torres"


def test_logout_invalidates_the_session_on_the_server(client, login, db):
    login("ana@rumbo.ec")
    token = client.cookies.get(SESSION_COOKIE)

    assert client.post("/api/auth/logout").status_code == 204

    assert db.get(UserSession, token) is None
    client.cookies.set(SESSION_COOKIE, token)
    assert client.get("/api/auth/me").status_code == 401


def test_password_is_not_stored_in_plain_text(make_user):
    user = make_user("ana@rumbo.ec")

    assert PASSWORD not in user.password_hash
    assert user.password_hash.startswith("$argon2")


def test_expired_session_is_rejected(client, login, db):
    login("ana@rumbo.ec")
    session = db.get(UserSession, client.cookies.get(SESSION_COOKIE))
    session.expires_at = utcnow() - timedelta(minutes=1)
    db.commit()

    assert client.get("/api/auth/me").status_code == 401


def test_activity_extends_the_session(client, login, db):
    login("ana@rumbo.ec")
    token = client.cookies.get(SESSION_COOKIE)
    session = db.get(UserSession, token)
    session.expires_at = utcnow() + timedelta(minutes=5)
    db.commit()

    assert client.get("/api/auth/me").status_code == 200

    db.refresh(session)
    assert session.expires_at > utcnow() + timedelta(hours=7)
