"""ShadowReport blind relay + ICC API regression tests."""
import os
import hashlib
import secrets

import pytest
import requests
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv("/app/frontend/.env")
load_dotenv("/app/backend/.env")
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"

CASE_A = "SR-8M4K-2P9Q-7XRT-H3VN-5WJD-QC6B-T7ZA"
CASE_B = "SR-3JFD-6QAW-9MZC-2KTP-8YHE-4RNV-K5MX"
FAKE = "SR-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ"


def icc_auth_key(username, password):
    salt = f"shadowreport-icc-auth:{username.strip().lower()}".encode()
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 310000, 32).hex()


@pytest.fixture(scope="module")
def admin_token():
    r = requests.post(f"{API}/icc/login", json={"username": "icc.admin",
                                                "auth_key": icc_auth_key("icc.admin", "Admin@QuadraX2026")})
    if r.status_code != 200:
        pytest.skip(f"admin login failed {r.status_code}")
    return r.json()["token"]


@pytest.fixture(scope="module")
def inv_token():
    r = requests.post(f"{API}/icc/login", json={"username": "icc.investigator",
                                                "auth_key": icc_auth_key("icc.investigator", "Investigate@QuadraX2026")})
    if r.status_code != 200:
        pytest.skip(f"investigator login failed {r.status_code}")
    return r.json()["token"]


# --- health + security headers
def test_root_and_security_headers():
    r = requests.get(f"{API}/")
    assert r.status_code == 200
    assert r.json()["team"] == "QuadraX"
    for h in ["x-content-type-options", "x-frame-options", "referrer-policy", "strict-transport-security",
              "content-security-policy"]:
        assert h in r.headers, h


def test_relay_config():
    r = requests.get(f"{API}/relay/config")
    assert r.status_code == 200
    d = r.json()
    assert d["pad_size"] == 4096 and d["heartbeat_seconds"] == 5
    assert d["icc_public_key"]


# --- constant-size polling
@pytest.mark.parametrize("cid", [CASE_A, CASE_B, FAKE, "garbage-id"])
def test_poll_constant_size(cid):
    r = requests.get(f"{API}/relay/poll/{cid}?after=000000")
    assert r.status_code == 200
    assert len(r.content) == 4096
    assert r.headers.get("content-length") == "4096"
    d = r.json()
    assert "kdf_salt" in d and "wk" in d and "pad" in d


def test_poll_case_a_has_messages_and_decoy_is_stable():
    a = requests.get(f"{API}/relay/poll/{CASE_A}?after=0").json()
    assert a["total"] >= 3
    f1 = requests.get(f"{API}/relay/poll/{FAKE}").json()
    f2 = requests.get(f"{API}/relay/poll/{FAKE}").json()
    assert f1["kdf_salt"] == f2["kdf_salt"] and f1["wk"] == f2["wk"]


# --- followup auth
def test_followup_wrong_token_403():
    body = {"id": secrets.token_hex(16), "auth_token": "ab" * 32,
            "message": {"iv": "AAAAAAAAAAAAAAAA", "ct": "AAAAAAAA"}}
    r = requests.post(f"{API}/relay/followup/{CASE_B}", json=body)
    assert r.status_code == 403
    r2 = requests.post(f"{API}/relay/followup/{FAKE}", json=body)
    assert r2.status_code == 403


def test_submit_invalid_case_id_400():
    body = {"case_id": "SR-BAD", "kdf_salt": "A" * 24, "wrapped_key_pass": {"iv": "A" * 16, "ct": "AAAA"},
            "wrapped_key_icc": "A" * 120, "report": {"iv": "A" * 16, "ct": "AAAA"},
            "meta": {"iv": "A" * 16, "ct": "AAAA"}, "auth_verifier": "0" * 64}
    r = requests.post(f"{API}/relay/submit", json=body)
    assert r.status_code == 400


# --- ICC auth
def test_icc_login_wrong_key_401():
    r = requests.post(f"{API}/icc/login", json={"username": "icc.member", "auth_key": "0" * 64})
    assert r.status_code == 401


def test_icc_cases_requires_auth():
    assert requests.get(f"{API}/icc/cases").status_code == 401


def test_icc_cases_list(admin_token):
    r = requests.get(f"{API}/icc/cases", headers={"Authorization": f"Bearer {admin_token}"})
    assert r.status_code == 200
    cases = r.json()
    ids = [c["case_id"] for c in cases]
    assert CASE_A in ids and CASE_B in ids
    for c in cases:
        assert "report" not in c and "auth_verifier" not in c and "_id" not in c
        assert set(c["meta"].keys()) == {"iv", "ct"}


def test_icc_case_detail(admin_token):
    r = requests.get(f"{API}/icc/cases/{CASE_A}", headers={"Authorization": f"Bearer {admin_token}"})
    assert r.status_code == 200
    d = r.json()
    assert len(d["messages"]) >= 3 and "ct" in d["report"]


def test_icc_stats(admin_token):
    r = requests.get(f"{API}/icc/stats", headers={"Authorization": f"Bearer {admin_token}"})
    assert r.status_code == 200
    d = r.json()
    assert d["open"] + d["closed"] == d["total"]
    assert isinstance(d["pending_batch"], int)


def test_investigator_cannot_change_settings(inv_token):
    r = requests.put(f"{API}/icc/settings", json={"pad_size": 65536}, headers={"Authorization": f"Bearer {inv_token}"})
    assert r.status_code == 403


def test_admin_settings_invalid_pad(admin_token):
    r = requests.put(f"{API}/icc/settings", json={"pad_size": 1234}, headers={"Authorization": f"Bearer {admin_token}"})
    assert r.status_code == 400


def test_status_invalid_label_400(admin_token):
    r = requests.post(f"{API}/icc/cases/{CASE_B}/status", json={"status": "Witness Interviews"},
                      headers={"Authorization": f"Bearer {admin_token}"})
    assert r.status_code == 400


# --- rate limiting (uses a throwaway username)
def test_login_rate_limit():
    codes = [requests.post(f"{API}/icc/login", json={"username": "test_ratelimit_user", "auth_key": "0" * 64}).status_code
             for _ in range(10)]
    assert 429 in codes


# --- blind storage: no plaintext in Mongo
def test_mongo_has_no_plaintext():
    db = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
    case = db.cases.find_one({"case_id": CASE_A})
    assert set(case["report"].keys()) == {"iv", "ct"}
    assert set(case["meta"].keys()) == {"iv", "ct"}
    dump = str(list(db.cases.find({}, {"_id": 0}))) + str(list(db.messages.find({}, {"_id": 0})))
    for word in ["DEMO DATA", "Harassment", "Fraud", "sprint", "invoice", "Witness"]:
        assert word not in dump, word
    for m in db.messages.find({"case_id": CASE_A}):
        assert "text" not in m


def test_inspector_state():
    r = requests.get(f"{API}/inspector/state")
    assert r.status_code == 200
    d = r.json()
    assert "cases" in d["db"] and "batch" in d
