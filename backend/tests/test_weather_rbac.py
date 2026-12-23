import os, time
import pytest
from fastapi.testclient import TestClient
import jwt
from main import app

client = TestClient(app)

def token(role="user", key=None):
    payload = {"sub": "1", "email": "u@test.pl", "role": role, "exp": int(time.time()) + 600}
    return jwt.encode(payload, key or os.environ["SECRET_KEY"], algorithm="HS256")

def auth(t): return {"Authorization": f"Bearer {t}"}

@pytest.fixture(autouse=True)
def fake_open_meteo(monkeypatch):
    def fake_get(url, params=None, **kw):
        n = params["forecast_days"]
        class R:
            ok = True
            status_code = 200
            def json(self):
                return {"daily": {"time": [f"2026-12-0{i+1}" for i in range(n)], "weathercode": [0] * n},
                        "generationtime_ms": 1.0}
        return R()
    monkeypatch.setattr("requests.get", fake_get)

def test_weather_requires_token():
    assert client.get("/weather?lat=52&lon=21").status_code in (401, 403)

def test_forged_token_rejected():
    r = client.get("/weather?lat=52&lon=21", headers=auth(token(key="zly-klucz-zly-klucz-zly-klucz-12")))
    assert r.status_code == 401

def test_user_gets_3_days_not_premium():
    meta = client.get("/weather?lat=52&lon=21", headers=auth(token("user"))).json()["_meta"]
    assert meta["forecast_days"] == 3 and meta["premium"] is False

def test_premium_gets_7_days():
    meta = client.get("/weather?lat=52&lon=21", headers=auth(token("premium"))).json()["_meta"]
    assert meta["forecast_days"] == 7 and meta["premium"] is True

def test_invalid_coordinates_rejected():
    assert client.get("/weather?lat=123&lon=21", headers=auth(token())).status_code == 400

def test_internal_endpoint_requires_service_token():
    assert client.get("/internal/notifications/active").status_code == 403

def test_internal_disabled_returns_404(monkeypatch):
    import main as m
    monkeypatch.setattr(m, "INTERNAL_ENABLED", False)
    path = "/internal/notifications/active"
    r = TestClient(m.app).get(path, headers={"X-Service-Token": os.environ["INTERNAL_SERVICE_TOKEN"]})
    assert r.status_code == 404