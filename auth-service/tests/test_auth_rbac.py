import uuid
from fastapi.testclient import TestClient
import jwt
from main import app, limiter
import models
from database import SessionLocal
import os
import main as m


limiter.enabled = False     
PW = "Haslo12345"

def make_user(role=None):
    c = TestClient(app)
    email = f"{uuid.uuid4().hex[:8]}@test.pl"
    assert c.post("/auth/register", json={"email": email, "password": PW}).status_code == 201
    if role:
        db = SessionLocal()
        db.query(models.User).filter_by(email=email).update({"role": role})
        db.commit(); db.close()
    r = c.post("/auth/login", json={"email": email, "password": PW})
    assert r.status_code == 200
    token = r.json()["access_token"]
    return c, email, token, int(jwt.decode(token, options={"verify_signature": False})["sub"])

def auth(token): return {"Authorization": f"Bearer {token}"}

def test_duplicate_email_rejected():
    c, email, _, _ = make_user()
    assert c.post("/auth/register", json={"email": email, "password": PW}).status_code == 400

def test_short_password_rejected():
    c = TestClient(app)
    assert c.post("/auth/register", json={"email": "a@test.pl", "password": "krotkie"}).status_code == 422

def test_login_does_not_reveal_whether_email_exists():
    c, email, _, _ = make_user()
    a = c.post("/auth/login", json={"email": "nie-ma@test.pl", "password": PW})
    b = c.post("/auth/login", json={"email": email, "password": "ZleHaslo123"})
    assert a.status_code == b.status_code == 401 and a.json() == b.json()

def test_refresh_cookie_is_httponly():
    c = TestClient(app)
    email = f"{uuid.uuid4().hex[:8]}@test.pl"
    c.post("/auth/register", json={"email": email, "password": PW})
    r = c.post("/auth/login", json={"email": email, "password": PW})
    assert "httponly" in r.headers["set-cookie"].lower()

def test_refresh_rotation_invalidates_old_token():
    c, *_ = make_user()
    old = c.cookies.get("refresh_token")
    assert c.post("/auth/refresh").status_code == 200      

    attacker = TestClient(app)                             
    attacker.cookies.set("refresh_token", old)
    assert attacker.post("/auth/refresh").status_code == 401

def test_user_cannot_list_users():
    c, _, token, _ = make_user()
    assert c.get("/users").status_code in (401, 403)
    assert c.get("/users", headers=auth(token)).status_code == 403

def test_admin_list_never_contains_password_hash():
    c, _, token, _ = make_user(role="admin")
    r = c.get("/users", headers=auth(token))
    assert r.status_code == 200 and all("password" not in u for u in r.json())

def test_user_cannot_read_other_users_profile():
    c, _, token, _ = make_user()
    _, _, _, other_id = make_user()
    assert c.get(f"/users/{other_id}", headers=auth(token)).status_code == 403

def test_admin_cannot_change_own_role():
    c, _, token, my_id = make_user(role="admin")
    r = c.patch(f"/users/{my_id}/role", json={"role": "user"}, headers=auth(token))
    assert r.status_code == 400

def test_internal_endpoint_requires_service_token():
    c = TestClient(app)
    assert c.get("/internal/users/sms-targets").status_code == 403

def test_internal_disabled_returns_404(monkeypatch):
    monkeypatch.setattr(m, "INTERNAL_ENABLED", False)
    path = "/internal/users/sms-targets"
    r = TestClient(m.app).get(path, headers={"X-Service-Token": os.environ["INTERNAL_SERVICE_TOKEN"]})
    assert r.status_code == 404

def test_client_key_ignores_spoofed_xff(monkeypatch):
    class R:
        client = type("C", (), {"host": "10.0.0.1"})()
        headers = {"x-forwarded-for": "6.6.6.6, 203.0.113.7, 130.211.0.1"}
    monkeypatch.setattr(m, "TRUSTED_PROXY_HOPS", 2)
    assert m.client_key(R()) == "203.0.113.7"        # podrobiony wpis z lewej jest ignorowany
    monkeypatch.setattr(m, "TRUSTED_PROXY_HOPS", 0)
    assert m.client_key(R()) == "10.0.0.1"