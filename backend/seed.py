"""Idempotent seeding of demo ICC accounts and [DEMO DATA] cases, using the same crypto as the browser."""
import os
import json
import hashlib
import bcrypt
from datetime import timedelta

from cryptography.hazmat.primitives.asymmetric import rsa, padding
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from core import db, b64, now, round_down, PBKDF2_ITERATIONS, STATE

DEMO_USERS = [
    {"username": "icc.admin", "password": "Admin@QuadraX2026", "role": "Admin", "display_name": "R. Mehta (ICC Chair)"},
    {"username": "icc.investigator", "password": "Investigate@QuadraX2026", "role": "Investigator", "display_name": "S. Iyer (Investigator)"},
    {"username": "icc.member", "password": "Member@QuadraX2026", "role": "Investigator", "display_name": "K. Das (Investigator)"},
]

DEMO_CASES = [
    {
        "case_id": "SR-8M4K-2P9Q-7XRT-H3VN-5WJD-QC6B-T7ZA",
        "passcode": "V9K2M-4TQ8R-ZP3WX-7HN5C-J2B6Y-8RM4D",
        "created_days_ago": 6,
        "closed_days_ago": None,
        "stage_status": "In Review",
        "external_status": "Update Available",
        "report": {
            "category": "Harassment",
            "title": "[DEMO DATA] Repeated demeaning comments during sprint reviews",
            "description": "[DEMO DATA] Over the last three sprint reviews, a team lead has repeatedly made demeaning remarks about my accent and appearance in front of the wider team. On 18 Nov the comments escalated to mocking imitation while a client was on the call. Two colleagues from QA witnessed it. I am afraid of being moved off the project if I raise this through my manager.",
            "incident_date": "2026-11-18",
            "attachments": [],
        },
        "meta": {"category": "Harassment", "priority": "High", "stage": "Witness Interviews", "assignee": "icc.investigator"},
        "messages": [
            ("icc", "[DEMO DATA] Thank you for trusting the ICC with this report. Your identity is not known to us and we will not try to find it. Could you tell us whether the remarks were also made in written channels (chat, email, tickets)?"),
            ("complainant", "[DEMO DATA] Mostly verbal, but one comment was repeated in the sprint retro board. Two QA colleagues were present on 18 Nov."),
            ("icc", "[DEMO DATA] Update: two witness interviews are complete and both accounts match your report.\nAs an interim measure, sprint reviews are now run by a neutral delivery manager.\nA formal interview with the respondent is scheduled; expect an outcome within ten working days.\nReply here immediately if you notice any retaliation."),
        ],
    },
    {
        "case_id": "SR-3JFD-6QAW-9MZC-2KTP-8YHE-4RNV-K5MX",
        "passcode": "M7X3P-2QK9T-W5RZ4-H8NC6-B3JV7-Y2DF9",
        "created_days_ago": 3,
        "closed_days_ago": None,
        "stage_status": "In Review",
        "external_status": "In Review",
        "report": {
            "category": "Fraud",
            "title": "[DEMO DATA] Vendor invoices split to stay below approval limit",
            "description": "[DEMO DATA] Since September, invoices from one facilities vendor have been split into multiple amounts just under the 50,000 approval threshold, all approved by the same cost-centre owner. Several invoices reference the same work order. I can provide the work order numbers if needed.",
            "incident_date": "2026-09-30",
            "attachments": [],
        },
        "meta": {"category": "Fraud", "priority": "Medium", "stage": "Evidence Review", "assignee": "icc.admin"},
        "messages": [],
    },
    {
        "case_id": "SR-6TWB-4HQK-8ZNM-3PXR-7CJA-2VFD-9GQE",
        "passcode": "Q4W8N-6RT2K-X9PM3-C7HB5-Z2JD8-V5YF3",
        "created_days_ago": 12,
        "closed_days_ago": 4,
        "stage_status": "Closed",
        "external_status": "Closed",
        "report": {
            "category": "Safety Violations",
            "title": "[DEMO DATA] Emergency exit on floor 3 blocked by storage pallets",
            "description": "[DEMO DATA] The east emergency exit on floor 3 has been blocked by pallets for two weeks. Facilities was informed verbally but nothing changed.",
            "incident_date": "2026-11-20",
            "attachments": [],
        },
        "meta": {"category": "Safety Violations", "priority": "Critical", "stage": "Resolved & Closed", "assignee": "icc.member"},
        "messages": [
            ("icc", "[DEMO DATA] The exit was cleared within 24 hours and a weekly safety walk has been added. This case is now closed. Thank you for raising it."),
        ],
    },
]


def pbkdf2(secret: str, salt: bytes, length: int) -> bytes:
    return hashlib.pbkdf2_hmac("sha256", secret.encode(), salt, PBKDF2_ITERATIONS, length)


def aes_enc(key: bytes, data: bytes) -> dict:
    iv = os.urandom(12)
    return {"iv": b64(iv), "ct": b64(AESGCM(key).encrypt(iv, data, None))}


def enc_json(key: bytes, obj) -> dict:
    return aes_enc(key, json.dumps(obj).encode())


def icc_auth_key(username: str, password: str) -> str:
    return pbkdf2(password, f"shadowreport-icc-auth:{username.lower()}".encode(), 32).hex()


async def seed_users():
    if await db.users.count_documents({}) > 0:
        return
    private = rsa.generate_private_key(public_exponent=65537, key_size=3072)
    pkcs8 = private.private_bytes(serialization.Encoding.DER, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
    spki = private.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
    await db.settings.update_one({"_id": "org_keys"}, {"$set": {"public_spki": b64(spki), "alg": "RSA-OAEP-3072/SHA-256"}}, upsert=True)
    for u in DEMO_USERS:
        kw_salt = os.urandom(16)
        wrapped = aes_enc(pbkdf2(u["password"], kw_salt, 32), pkcs8)
        auth_hash = bcrypt.hashpw(icc_auth_key(u["username"], u["password"]).encode(), bcrypt.gensalt()).decode()
        await db.users.insert_one({
            "username": u["username"], "display_name": u["display_name"], "role": u["role"],
            "auth_hash": auth_hash, "kw_salt": b64(kw_salt), "wrapped_private_key": wrapped,
            "created_at": now().isoformat(),
        })
    del private, pkcs8


async def seed_cases():
    keys = await db.settings.find_one({"_id": "org_keys"})
    pub = serialization.load_der_public_key(__import__("base64").b64decode(keys["public_spki"]))
    oaep = padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None)
    for c in DEMO_CASES:
        if await db.cases.find_one({"case_id": c["case_id"]}):
            continue
        case_key = os.urandom(32)
        salt = os.urandom(16)
        bits = pbkdf2(c["passcode"], salt, 64)
        created = round_down(now() - timedelta(days=c["created_days_ago"]), 60)
        closed = round_down(now() - timedelta(days=c["closed_days_ago"]), 60) if c["closed_days_ago"] else None
        await db.cases.insert_one({
            "case_id": c["case_id"],
            "external_status": c["external_status"],
            "stage_status": c["stage_status"],
            "kdf_salt": b64(salt),
            "wrapped_key_pass": aes_enc(bits[:32], case_key),
            "wrapped_key_icc": b64(pub.encrypt(case_key, oaep)),
            "report": enc_json(case_key, {**c["report"], "v": 1}),
            "meta": enc_json(case_key, c["meta"]),
            "auth_verifier": hashlib.sha256(bits[32:]).hexdigest(),
            "msg_seq": len(c["messages"]),
            "attachment_ids": [],
            "created_at": created.isoformat(),
            "closed_at": iso_or_none(closed),
            "demo": True,
        })
        for i, (sender, text) in enumerate(c["messages"], start=1):
            payload = {"text": text, "attachments": [], "kind": sender}
            await db.messages.insert_one({
                "id": os.urandom(16).hex(), "case_id": c["case_id"], "seq": i, "sender": sender,
                **enc_json(case_key, payload),
                "released_at": round_down(created + timedelta(days=i), 15).isoformat(),
            })


def iso_or_none(dt):
    return dt.isoformat() if dt else None


async def sync_demo_messages():
    """Keep already-seeded [DEMO DATA] message text in sync with DEMO_CASES (re-encrypted with the case key)."""
    import base64
    for c in DEMO_CASES:
        case = await db.cases.find_one({"case_id": c["case_id"], "demo": True}, {"_id": 0})
        if not case:
            continue
        bits = pbkdf2(c["passcode"], base64.b64decode(case["kdf_salt"]), 64)
        wk = case["wrapped_key_pass"]
        case_key = AESGCM(bits[:32]).decrypt(base64.b64decode(wk["iv"]), base64.b64decode(wk["ct"]), None)
        for i, (sender, text) in enumerate(c["messages"], start=1):
            m = await db.messages.find_one({"case_id": c["case_id"], "seq": i, "sender": sender}, {"_id": 0})
            if not m:
                continue
            current = json.loads(AESGCM(case_key).decrypt(base64.b64decode(m["iv"]), base64.b64decode(m["ct"]), None))
            if current.get("text") != text and current.get("text", "").startswith("[DEMO DATA]"):
                blob = enc_json(case_key, {**current, "text": text})
                await db.messages.update_one({"id": m["id"]}, {"$set": blob})


async def run_seed():
    await seed_users()
    await seed_cases()
    await sync_demo_messages()
    keys = await db.settings.find_one({"_id": "org_keys"})
    STATE["public_key"] = keys["public_spki"]
