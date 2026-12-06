"""Iteration 3: QX-/SR- Case ID format acceptance + constant-size poll (rename to QuadraX)."""
import os
import pytest
import requests
from dotenv import load_dotenv

load_dotenv("/app/frontend/.env")
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"

QX_FAKE = "QX-KMYJ-Y56F-YSWM-VJ25-4B7F-13VR-R0HH"
SR_USER = "SR-KMYJ-Y56F-YSWM-VJ25-4B7F-13VR-R0HH"


# --- poll constant size for QX and SR ids
@pytest.mark.parametrize("cid", [QX_FAKE, SR_USER, "QX-BAD", "XX-KMYJ-Y56F-YSWM-VJ25-4B7F-13VR-R0HH"])
def test_poll_4096(cid):
    r = requests.get(f"{API}/relay/poll/{cid}?after=0")
    assert r.status_code == 200
    assert len(r.content) == 4096
    d = r.json()
    assert d["kdf_salt"] and d["wk"]


def _body(cid):
    return {"case_id": cid, "kdf_salt": "A" * 24, "wrapped_key_pass": {"iv": "A" * 16, "ct": "AAAA"},
            "wrapped_key_icc": "A" * 120, "report": {"iv": "A" * 16, "ct": "AAAA"},
            "meta": {"iv": "A" * 16, "ct": "AAAA"}, "auth_verifier": "0" * 64}


# --- backend regex: invalid prefixes / alphabet rejected (no insert)
@pytest.mark.parametrize("cid", ["XX-KMYJ-Y56F-YSWM-VJ25-4B7F-13VR-R0HH",
                                 "QX-KMYJ-Y56F-YSWM-VJ25-4B7F-13VR-R0HO",
                                 "QX-BAD"])
def test_submit_invalid_ids_400(cid):
    r = requests.post(f"{API}/relay/submit", json=_body(cid))
    assert r.status_code == 400, r.text
