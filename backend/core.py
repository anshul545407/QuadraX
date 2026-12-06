import os
import re
import json
import hmac
import time
import hashlib
import secrets
import logging
from collections import deque
from pathlib import Path
from datetime import datetime, timezone, timedelta

from dotenv import load_dotenv
from fastapi import HTTPException, Request, Response
from motor.motor_asyncio import AsyncIOMotorClient

load_dotenv(Path(__file__).parent / ".env")

# Never log client IPs / user agents: silence uvicorn's access log entirely.
logging.getLogger("uvicorn.access").disabled = True
logging.getLogger("uvicorn.access").handlers = []

client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]
JWT_SECRET = os.environ["JWT_SECRET"]
RELAY_SECRET = os.environ["RELAY_SECRET"].encode()

CASE_ID_RE = re.compile(r"^(QX|SR)(-[0-9A-HJKMNP-TV-Z]{4}){7}$")
B64 = r"^[A-Za-z0-9+/=]*$"
HEX64 = r"^[0-9a-f]{64}$"
HEX32 = r"^[0-9a-f]{32}$"
EXTERNAL_STATUSES = ["Received", "In Review", "Update Available", "Closed"]
PAD_SIZES = [4096, 65536]
PBKDF2_ITERATIONS = 310000

DEFAULT_SETTINGS = {"pad_size": 4096, "jitter_min": 5, "jitter_max": 15, "heartbeat_seconds": 5}

STATE = {
    "settings": dict(DEFAULT_SETTINGS),
    "next_release_at": time.time() + 10,
    "last_release": None,
    "release_history": deque(maxlen=12),
    "releases_total": 0,
    "wire_log": deque(maxlen=40),
    "poll_times": deque(maxlen=2000),
    "public_key": None,
}


def now():
    return datetime.now(timezone.utc)


def iso(dt):
    return dt.isoformat() if dt else None


def round_down(dt, minutes):
    """Coarsen timestamps so stored times cannot be correlated to the second."""
    discard = timedelta(minutes=dt.minute % minutes, seconds=dt.second, microseconds=dt.microsecond)
    return dt - discard


def b64(data: bytes) -> str:
    import base64
    return base64.b64encode(data).decode()


def short(value, n=28):
    if value is None:
        return None
    s = str(value)
    return s if len(s) <= n else f"{s[:n]}… ({len(s)} chars)"


def padded_response(body: dict, size: int) -> Response:
    """Serialise body and pad it with random filler to exactly `size` bytes."""
    base = json.dumps(body, separators=(",", ":"))
    prefix = base[:-1] + ',"pad":"'
    n = size - len(prefix) - 2
    if n < 0:
        raise HTTPException(500, "Padding overflow")
    filler = secrets.token_urlsafe(n)[:n]
    out = (prefix + filler + '"}').encode()
    return Response(
        content=out,
        media_type="application/json",
        headers={"Cache-Control": "no-store, no-transform", "Content-Encoding": "identity", "X-Pad-Size": str(size)},
    )


def body_size(body: dict) -> int:
    return len(json.dumps(body, separators=(",", ":"))) + len(',"pad":""')


# ---------- Rate limiting (in-memory, keyed by an ephemeral HMAC of the client address; never persisted) ----------
_EPHEMERAL = secrets.token_bytes(32)
_BUCKETS: dict = {}


def client_key(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for", "")
    addr = fwd.split(",")[0].strip() if fwd else (request.client.host if request.client else "")
    return hmac.new(_EPHEMERAL, addr.encode(), hashlib.sha256).hexdigest()[:16]


def rate_limit(request: Request, scope: str, limit: int, window: int, extra: str = ""):
    key = f"{scope}:{client_key(request)}:{extra}"
    t = time.time()
    hits = [h for h in _BUCKETS.get(key, []) if t - h < window]
    if len(hits) >= limit:
        _BUCKETS[key] = hits
        raise HTTPException(429, "Too many requests. Please wait a moment and try again.")
    hits.append(t)
    _BUCKETS[key] = hits
    if len(_BUCKETS) > 50000:
        _BUCKETS.clear()


async def load_settings():
    doc = await db.settings.find_one({"_id": "relay"})
    if not doc:
        await db.settings.insert_one({"_id": "relay", **DEFAULT_SETTINGS})
        doc = {**DEFAULT_SETTINGS}
    STATE["settings"] = {k: doc.get(k, v) for k, v in DEFAULT_SETTINGS.items()}
    keys = await db.settings.find_one({"_id": "org_keys"})
    STATE["public_key"] = keys["public_spki"] if keys else None
