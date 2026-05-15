from sqlalchemy import select

from app.auth import SESSION_COOKIE
from app.models import UserSession
from tests.conftest import PASSWORD

NEW_USER = {
    "name": "Carla Vintimilla",
    "email": "Carla.Vintimilla@rumbo.ec",
    "role": "mechanic",
    "password": "temporal123",
}


def test_admin_creates_a_user_with_a_temporary_password(client, login):
    login(role="admin")

    response = client.post("/api/users", json=NEW_USER)

    assert response.status_code == 201
    assert response.json()["email"] == "carla.vintimilla@rumbo.ec"
    assert response.json()["role"] == "mechanic"
    login_response = client.post(
        "/api/auth/login", json={"email": "carla.vintimilla@rumbo.ec", "password": "temporal123"}
    )
    assert login_response.status_code == 200


def test_email_must_be_unique(client, login):
    login("admin@rumbo.ec", role="admin")

    response = client.post("/api/users", json={**NEW_USER, "email": "admin@rumbo.ec"})

    assert response.status_code == 409


def test_temporary_password_needs_eight_characters(client, login):
    login(role="admin")

    response = client.post("/api/users", json={**NEW_USER, "password": "corta"})

    assert response.status_code == 422


def test_admin_changes_the_role(client, login, make_user):
    login(role="admin")
    user = make_user("luis@rumbo.ec", role="mechanic")

    response = client.patch(f"/api/users/{user.id}", json={"role": "fleet_manager"})

    assert response.json()["role"] == "fleet_manager"


def test_deactivating_a_user_closes_their_sessions(client, login, make_user, db):
    user = make_user("luis@rumbo.ec", role="mechanic")
    client.post("/api/auth/login", json={"email": "luis@rumbo.ec", "password": PASSWORD})
    luis_token = client.cookies.get(SESSION_COOKIE)
    client.cookies.clear()
    login("admin@rumbo.ec", role="admin")

    response = client.patch(f"/api/users/{user.id}", json={"active": False})

    assert response.json()["active"] is False
    assert db.scalars(select(UserSession).where(UserSession.token == luis_token)).first() is None


def test_admin_cannot_deactivate_themselves(client, login):
    admin = login(role="admin")

    response = client.patch(f"/api/users/{admin.id}", json={"active": False})

    assert response.status_code == 400


def test_only_admins_manage_users(client, login):
    login(role="fleet_manager")

    assert client.get("/api/users").status_code == 403
    assert client.post("/api/users", json=NEW_USER).status_code == 403
