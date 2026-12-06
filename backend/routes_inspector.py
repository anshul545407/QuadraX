"""Read-only 'Blind Relay Inspector' feed for judges: raw stored rows (ciphertext only), wire sizes and batch timing."""
import time
import hashlib

from fastapi import APIRouter

from core import db, STATE, short

router = APIRouter(prefix="/inspector")


def ref(case_id):
    return "case#" + hashlib.sha256(case_id.encode()).hexdigest()[:8]


def blob(b):
    return {"iv": b["iv"], "ct": short(b["ct"], 32)} if b else None


@router.get("/state")
async def inspector_state():
    cases = await db.cases.find({}, {"_id": 0}).sort("created_at", -1).to_list(30)
    messages = await db.messages.find({}, {"_id": 0}).sort("released_at", -1).to_list(30)
    queue = await db.batch_queue.find({"released": {"$ne": True}}, {"_id": 0}).sort("enqueued_order", 1).to_list(30)
    atts = await db.attachments.find({}, {"_id": 0, "ct": 0}).to_list(30)
    t = time.time()
    polls_60 = sum(1 for p in STATE["poll_times"] if t - p < 60)
    return {
        "server_time": t,
        "settings": STATE["settings"],
        "db": {
            "cases": [{
                "case_ref": ref(c["case_id"]), "external_status": c["external_status"], "kdf_salt": c["kdf_salt"],
                "wrapped_key_pass": blob(c["wrapped_key_pass"]), "wrapped_key_icc": short(c["wrapped_key_icc"], 32),
                "report": blob(c["report"]), "meta": blob(c["meta"]), "auth_verifier": short(c["auth_verifier"], 16),
                "created_at": c["created_at"], "demo": c.get("demo", False),
            } for c in cases],
            "messages": [{"id": short(m["id"], 10), "case_ref": ref(m["case_id"]), "seq": m["seq"], "sender": m["sender"],
                          "iv": m["iv"], "ct": short(m["ct"], 32), "released_at": m["released_at"]} for m in messages],
            "queue": [{"id": short(q["id"], 10), "case_ref": ref(q["case_id"]), "kind": q["kind"],
                       "payload": {k: short(v, 24) for k, v in (q["payload"] or {}).items()}} for q in queue],
            "attachments": [{"id": short(a["id"], 10), "case_ref": ref(a["case_id"]), "iv": a["iv"], "bytes": a["bytes"]} for a in atts],
        },
        "wire_log": [{"at": w["at"], "bytes": w["bytes"], "kind": w["kind"]} for w in list(STATE["wire_log"])[:25]],
        "batch": {
            "pending": len(queue),
            "next_release_at": STATE["next_release_at"],
            "next_release_in": max(0, STATE["next_release_at"] - t),
            "last_release": STATE["last_release"],
            "history": list(STATE["release_history"]),
            "releases_total": STATE["releases_total"],
        },
        "cover": {"polls_last_60s": polls_60, "heartbeat_seconds": STATE["settings"]["heartbeat_seconds"]},
    }
