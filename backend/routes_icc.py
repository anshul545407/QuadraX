"""ICC investigator API. The server never sees investigator passwords or private keys in usable form."""
import time
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt
import jwt
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field

from core import db, STATE, JWT_SECRET, HEX64, EXTERNAL_STATUSES, PAD_SIZES, rate_limit, now
from routes_relay import Blob, MAX_MESSAGE_CT
import batch

router = APIRouter(prefix="/icc")
bearer = HTTPBearer(auto_error=False)
_DUMMY_HASH = bcrypt.hashpw(b"timing-equaliser", bcrypt.gensalt()).decode()
USER_PROJECTION = {"_id": 0, "auth_hash": 0, "kw_salt": 0, "wrapped_private_key": 0}


class LoginIn(BaseModel):
    username: str = Field(min_length=3, max_length=64)
    auth_key: str = Field(pattern=HEX64)


class MetaIn(BaseModel):
    meta: Blob


class StatusIn(BaseModel):
    status: str


class MessageIn(BaseModel):
    message: Blob


class SettingsIn(BaseModel):
    pad_size: Optional[int] = None
    jitter_min: Optional[int] = Field(default=None, ge=1, le=300)
    jitter_max: Optional[int] = Field(default=None, ge=1, le=600)


async def current_user(cred: HTTPAuthorizationCredentials = Depends(bearer)):
    if not cred:
        raise HTTPException(401, "Not authenticated")
    try:
        payload = jwt.decode(cred.credentials, JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "Session expired. Please sign in again.")
    user = await db.users.find_one({"username": payload.get("sub")}, USER_PROJECTION)
    if not user:
        raise HTTPException(401, "Unknown user")
    return user


async def require_admin(user=Depends(current_user)):
    if user["role"] != "Admin":
        raise HTTPException(403, "Admin role required")
    return user


@router.post("/login")
async def login(data: LoginIn, request: Request):
    username = data.username.strip().lower()
    rate_limit(request, "login", 8, 300, username)
    user = await db.users.find_one({"username": username}, {"_id": 0})
    valid = bcrypt.checkpw(data.auth_key.encode(), (user["auth_hash"] if user else _DUMMY_HASH).encode())
    if not user or not valid:
        raise HTTPException(401, "Invalid username or password")
    token = jwt.encode({"sub": username, "role": user["role"], "exp": now() + timedelta(hours=8)}, JWT_SECRET, algorithm="HS256")
    return {
        "token": token,
        "user": {k: user[k] for k in ("username", "display_name", "role")},
        "key_bundle": {"kw_salt": user["kw_salt"], "wrapped_private_key": user["wrapped_private_key"]},
    }


@router.get("/me")
async def me(user=Depends(current_user)):
    return user


@router.get("/users")
async def users(user=Depends(current_user)):
    return await db.users.find({}, USER_PROJECTION).to_list(50)


async def pending_counts():
    rows = await db.batch_queue.aggregate([
        {"$match": {"released": {"$ne": True}}}, {"$group": {"_id": "$case_id", "n": {"$sum": 1}}}]).to_list(1000)
    return {r["_id"]: r["n"] for r in rows}


@router.get("/cases")
async def list_cases(user=Depends(current_user)):
    pend = await pending_counts()
    cases = await db.cases.find({}, {"_id": 0, "report": 0, "wrapped_key_pass": 0, "auth_verifier": 0, "kdf_salt": 0}) \
        .sort("created_at", -1).to_list(500)
    for c in cases:
        c["pending"] = pend.get(c["case_id"], 0)
    return cases


@router.get("/cases/{case_id}")
async def get_case(case_id: str, user=Depends(current_user)):
    case = await db.cases.find_one({"case_id": case_id}, {"_id": 0, "wrapped_key_pass": 0, "auth_verifier": 0, "kdf_salt": 0})
    if not case:
        raise HTTPException(404, "Case not found")
    case["messages"] = await db.messages.find({"case_id": case_id}, {"_id": 0}).sort("seq", 1).to_list(500)
    case["queued"] = await db.batch_queue.find({"case_id": case_id, "released": {"$ne": True}}, {"_id": 0}) \
        .sort("enqueued_order", 1).to_list(100)
    case["attachments"] = await db.attachments.find({"case_id": case_id}, {"_id": 0, "ct": 0}).to_list(50)
    return case


@router.get("/attachments/{att_id}")
async def get_attachment(att_id: str, user=Depends(current_user)):
    att = await db.attachments.find_one({"id": att_id}, {"_id": 0})
    if not att:
        raise HTTPException(404, "Attachment not found")
    return att


async def ensure_case(case_id: str):
    if not await db.cases.find_one({"case_id": case_id}, {"_id": 1}):
        raise HTTPException(404, "Case not found")


@router.put("/cases/{case_id}/meta")
async def update_meta(case_id: str, data: MetaIn, user=Depends(current_user)):
    await ensure_case(case_id)
    if len(data.meta.ct) > 4000:
        raise HTTPException(413, "Meta too large")
    await db.cases.update_one({"case_id": case_id}, {"$set": {"meta": data.meta.model_dump()}})
    return {"ok": True}


async def enqueue(case_id: str, kind: str, payload: dict):
    item = {"id": secrets.token_hex(16), "case_id": case_id, "kind": kind, "payload": payload,
            "enqueued_order": time.time_ns(), "released": False}
    await db.batch_queue.insert_one(item)
    item.pop("_id", None)
    return item


@router.post("/cases/{case_id}/status")
async def queue_status(case_id: str, data: StatusIn, user=Depends(current_user)):
    if data.status not in EXTERNAL_STATUSES:
        raise HTTPException(400, "Status must be one of the four external labels")
    await ensure_case(case_id)
    await enqueue(case_id, "status", {"status": data.status})
    return {"queued": True, "next_release_in": max(0, STATE["next_release_at"] - time.time())}


@router.post("/cases/{case_id}/messages")
async def queue_message(case_id: str, data: MessageIn, user=Depends(current_user)):
    await ensure_case(case_id)
    if len(data.message.ct) > MAX_MESSAGE_CT:
        raise HTTPException(413, "Message too long for the fixed-size relay envelope")
    await enqueue(case_id, "message", data.message.model_dump())
    return {"queued": True, "next_release_in": max(0, STATE["next_release_at"] - time.time())}


@router.get("/stats")
async def stats(user=Depends(current_user)):
    total = await db.cases.count_documents({})
    closed_cases = await db.cases.find({"external_status": "Closed", "closed_at": {"$ne": None}},
                                       {"_id": 0, "created_at": 1, "closed_at": 1}).to_list(1000)
    durations = [(datetime.fromisoformat(c["closed_at"]) - datetime.fromisoformat(c["created_at"])).total_seconds() / 3600
                 for c in closed_cases]
    closed = await db.cases.count_documents({"external_status": "Closed"})
    return {
        "total": total, "open": total - closed, "closed": closed,
        "avg_resolution_hours": round(sum(durations) / len(durations), 1) if durations else None,
        "pending_batch": await db.batch_queue.count_documents({"released": {"$ne": True}}),
        "next_release_in": max(0, STATE["next_release_at"] - time.time()),
    }


@router.post("/batch/flush")
async def force_flush(user=Depends(current_user)):
    released = await batch.flush("manual")
    batch.schedule_next()
    return {"released": released}


@router.put("/settings")
async def update_settings(data: SettingsIn, user=Depends(require_admin)):
    s = dict(STATE["settings"])
    if data.pad_size is not None:
        if data.pad_size not in PAD_SIZES:
            raise HTTPException(400, "pad_size must be 4096 or 65536")
        s["pad_size"] = data.pad_size
    if data.jitter_min is not None:
        s["jitter_min"] = data.jitter_min
    if data.jitter_max is not None:
        s["jitter_max"] = data.jitter_max
    if s["jitter_min"] > s["jitter_max"]:
        raise HTTPException(400, "jitter_min must be <= jitter_max")
    await db.settings.update_one({"_id": "relay"}, {"$set": s}, upsert=True)
    STATE["settings"] = s
    batch.schedule_next()
    return s


_ = timezone
