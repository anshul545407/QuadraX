"""Complainant-facing blind relay: stores and returns only ciphertext; every poll is padded to a constant size."""
import hmac
import time
import hashlib
from typing import List

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from core import (db, STATE, CASE_ID_RE, RELAY_SECRET, B64, HEX64, HEX32, now, round_down, b64,
                  padded_response, body_size, rate_limit, short)

router = APIRouter()


class Blob(BaseModel):
    iv: str = Field(min_length=16, max_length=24, pattern=B64)
    ct: str = Field(min_length=4, max_length=80000, pattern=B64)


class AttachmentIn(BaseModel):
    id: str = Field(pattern=HEX32)
    iv: str = Field(min_length=16, max_length=24, pattern=B64)
    ct: str = Field(min_length=4, max_length=7_200_000, pattern=B64)


class SubmitIn(BaseModel):
    case_id: str = Field(max_length=40)
    kdf_salt: str = Field(min_length=16, max_length=44, pattern=B64)
    wrapped_key_pass: Blob
    wrapped_key_icc: str = Field(min_length=100, max_length=1024, pattern=B64)
    report: Blob
    meta: Blob
    auth_verifier: str = Field(pattern=HEX64)
    attachments: List[AttachmentIn] = Field(default_factory=list, max_length=3)


class FollowupIn(BaseModel):
    id: str = Field(pattern=HEX32)
    auth_token: str = Field(pattern=HEX64)
    message: Blob
    attachments: List[AttachmentIn] = Field(default_factory=list, max_length=3)


MAX_MESSAGE_CT = 2900


@router.get("/relay/config")
async def relay_config():
    s = STATE["settings"]
    return {**s, "icc_public_key": STATE["public_key"], "pbkdf2_iterations": 310000,
            "statuses": ["Received", "In Review", "Update Available", "Closed"]}


async def store_attachments(case_id: str, attachments: List[AttachmentIn]):
    for a in attachments:
        await db.attachments.insert_one({"id": a.id, "case_id": case_id, "iv": a.iv, "ct": a.ct, "bytes": len(a.ct) * 3 // 4})


@router.post("/relay/submit")
async def submit(data: SubmitIn, request: Request):
    rate_limit(request, "submit", 8, 600)
    cid = data.case_id.upper()
    if not CASE_ID_RE.match(cid):
        raise HTTPException(400, "Invalid case identifier format")
    if await db.cases.find_one({"case_id": cid}, {"_id": 1}):
        raise HTTPException(409, "Case identifier collision; regenerate and retry")
    if len(data.meta.ct) > 4000 or len(data.report.ct) > 60000:
        raise HTTPException(413, "Encrypted payload too large")
    await store_attachments(cid, data.attachments)
    await db.cases.insert_one({
        "case_id": cid, "external_status": "Received", "stage_status": "Received",
        "kdf_salt": data.kdf_salt, "wrapped_key_pass": data.wrapped_key_pass.model_dump(),
        "wrapped_key_icc": data.wrapped_key_icc, "report": data.report.model_dump(), "meta": data.meta.model_dump(),
        "auth_verifier": data.auth_verifier, "msg_seq": 0, "attachment_ids": [a.id for a in data.attachments],
        "created_at": round_down(now(), 60).isoformat(), "closed_at": None, "demo": False,
    })
    return padded_response({"ok": True}, STATE["settings"]["pad_size"])


def decoy_case(cid: str) -> dict:
    """Deterministic fake material so non-existent IDs look exactly like real, stable cases."""
    h1 = hmac.new(RELAY_SECRET, b"salt|" + cid.encode(), hashlib.sha256).digest()
    h2 = hmac.new(RELAY_SECRET, b"wk|" + cid.encode(), hashlib.sha512).digest()
    return {"status": "Received", "kdf_salt": b64(h1[:16]),
            "wk": {"iv": b64(h1[16:28]), "ct": b64(h2[:48])}, "total": 0}


@router.get("/relay/poll/{case_id}")
async def poll(case_id: str, request: Request, after: int = 0):
    rate_limit(request, "poll", 90, 60)
    pad = STATE["settings"]["pad_size"]
    cid = case_id.upper()[:40]
    case = await db.cases.find_one({"case_id": cid}, {"_id": 0}) if CASE_ID_RE.match(cid) else None
    if case:
        body = {"v": 1, "status": case["external_status"], "kdf_salt": case["kdf_salt"],
                "wk": case["wrapped_key_pass"], "total": case.get("msg_seq", 0), "messages": []}
        msgs = await db.messages.find({"case_id": cid, "seq": {"$gt": max(after, 0)}},
                                      {"_id": 0, "case_id": 0}).sort("seq", 1).to_list(25)
        for m in msgs:
            candidate = {**body, "messages": body["messages"] + [m]}
            if body_size(candidate) > pad:
                break
            body = candidate
    else:
        body = {"v": 1, **decoy_case(cid), "messages": []}
    response = padded_response(body, pad)
    t = time.time()
    STATE["poll_times"].append(t)
    STATE["wire_log"].appendleft({"at": t, "ref": short(cid, 12), "bytes": len(response.body), "kind": "poll"})
    return response


@router.post("/relay/followup/{case_id}")
async def followup(case_id: str, data: FollowupIn, request: Request):
    rate_limit(request, "followup", 20, 600)
    cid = case_id.upper()[:40]
    case = await db.cases.find_one({"case_id": cid}, {"_id": 0, "auth_verifier": 1, "stage_status": 1}) if CASE_ID_RE.match(cid) else None
    expected = case["auth_verifier"] if case else "0" * 64
    supplied = hashlib.sha256(bytes.fromhex(data.auth_token)).hexdigest()
    if not case or not hmac.compare_digest(expected, supplied):
        raise HTTPException(403, "Could not verify case credentials")
    if len(data.message.ct) > MAX_MESSAGE_CT:
        raise HTTPException(413, "Message too long")
    if await db.messages.find_one({"id": data.id}, {"_id": 1}):
        raise HTTPException(409, "Duplicate message")
    await store_attachments(cid, data.attachments)
    updated = await db.cases.find_one_and_update(
        {"case_id": cid}, {"$inc": {"msg_seq": 1}, "$set": {"external_status": case["stage_status"]},
                           "$push": {"attachment_ids": {"$each": [a.id for a in data.attachments]}}},
        return_document=True, projection={"msg_seq": 1})
    await db.messages.insert_one({
        "id": data.id, "case_id": cid, "seq": updated["msg_seq"], "sender": "complainant",
        "iv": data.message.iv, "ct": data.message.ct, "released_at": round_down(now(), 15).isoformat(),
    })
    return padded_response({"ok": True}, STATE["settings"]["pad_size"])
