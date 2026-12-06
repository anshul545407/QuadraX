# QuadraX – Anonymous Workplace Protection

> Zero-knowledge, metadata-resistant workplace whistleblowing & complaint management.
> Built from scratch by **Team QuadraX** — Manashree Patil · Anshul Pal · Namrata Yadav · Ayushi Maurya.

QuadraX lets employees report harassment, discrimination, corruption, fraud, safety violations and data breaches **without revealing who they are**, and lets a lean 2–3 person Internal Complaints Committee (ICC) triage, investigate and resolve those cases. Everything is encrypted in the browser, and the relay actively defends against **traffic analysis** — not just content snooping.

---

## 1. Why metadata matters

Encrypting a message hides *what* was said. On a corporate network, *that* something was said is often enough:

* a response that suddenly grows from 300 B to 3 KB reveals "this case just got a reply";
* a burst of refreshes at 10:42 from one laptop reveals an anxious reporter;
* a "case not found" response that is smaller than a real one confirms which IDs exist.

QuadraX neutralises those signals with four working pillars.

## 2. The four metadata-resistance pillars

| # | Pillar | What it does | Where it lives |
|---|---|---|---|
| 1 | **Zero-knowledge encryption** | Per-case AES-256-GCM key, wrapped twice: by a PBKDF2-SHA256 (310 k iterations) key from the complainant's passcode, and by the ICC's RSA-OAEP-3072 public key. The server stores only ciphertext. | `frontend/src/lib/crypto.js` |
| 2 | **Constant-size responses** | Every `GET /api/relay/poll/{case_id}` is padded with random filler to exactly **4 096 B** (toggle to **65 536 B**). Real, empty, long-reply and non-existent cases (deterministic decoys) are byte-identical in `Content-Length`. Responses are sent with `Content-Encoding: identity` so proxies do not re-compress them into variable sizes. | `backend/core.py · padded_response`, `backend/routes_relay.py · poll` |
| 3 | **Jittered batch release** | ICC replies and status changes enter a real `batch_queue` and are released together by an async scheduler at random intervals (default 5–15 s), with a **Force Flush Batch** button for demos. | `backend/batch.py` |
| 4 | **Robotic heartbeat** | The browser polls on a fixed 5 s rhythm. With no case unlocked it polls random decoy IDs (cover traffic), so the cadence never changes when a real case is opened. | `frontend/src/context/CaseSession.js` |

## 3. Architecture

```
 Employee browser                         Blind relay (FastAPI)                 ICC browser
 ───────────────                          ─────────────────────                 ───────────
 generate Case ID (140-bit) + passcode    stores ONLY:                          login: PBKDF2(password) → auth key
 sanitise evidence (canvas / PDF scrub)     ciphertext, IVs, salts,               (bcrypt-verified, password never sent)
 AES-256-GCM(report, meta, files)           wrapped keys, SHA-256(auth token),  unwrap RSA private key locally
 wrap case key: PBKDF2(passcode)            4 external labels, hour-rounded     RSA-OAEP unwrap case key → decrypt
            and RSA-OAEP(ICC pubkey)        timestamps                          encrypt meta (stage/priority/assignee)
                │                         pads every poll to 4096 B             queue status + encrypted replies
                └──── HTTPS ────────────▶ async jittered batch scheduler ◀────── HTTPS ───┘
 heartbeat poll every 5 s ◀─────────────  rate limiting (ephemeral HMAC keys),
 decrypt locally, cache ciphertext in       no IP / user-agent logging,
 IndexedDB (re-open = 0 requests)           secure headers (CSP, HSTS, nosniff…)
```

* **Frontend:** React 18, Tailwind CSS, Lucide icons, native Web Crypto API (PBKDF2, AES-GCM, RSA-OAEP), IndexedDB.
* **Backend:** Python FastAPI, Motor (MongoDB). A document store is used instead of SQLite/PostgreSQL so data persists on the hosting platform; it stores exactly the same opaque rows.
* **Case IDs:** new IDs use the `QX-` prefix (28 Crockford base32 chars, 140 bits); legacy/demo `SR-` IDs stay valid. Input is normalised on Track: spaces and any dash variant ignored, case-insensitive, look-alikes fixed (O→0, I/L→1).
* **Internal → external mapping:** `Intake Triage → Received`, `Investigator Assigned / Witness Interviews / Evidence Review → In Review`, `Sanctions / Final Report → Update Available`, `Resolved & Closed → Closed`. A released ICC reply also raises `Update Available`; a complainant follow-up returns the label to the stage's mapped value. The internal stage, priority, category and assignee are **encrypted** with the case key — the server only sees the 4 labels.

### Pages
1. Landing · 2. Submit Anonymous Report · 3. Case ID & Passcode (one-time) · 4. Track My Report · 5. Encrypted Updates · 6. Investigator Login · 7. Investigator Dashboard · 8. About Privacy & Security — plus the **Live Metadata & Blind Relay Inspector** drawer in the navbar (Blind Database, Wire Sizes, Temporal Decoupling).

## 4. Setup & run

```bash
# Backend
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cat > .env <<EOF
MONGO_URL="mongodb://localhost:27017"
DB_NAME="shadowreport"
CORS_ORIGINS="http://localhost:3000"
JWT_SECRET="<64 random hex chars>"
RELAY_SECRET="<64 random hex chars>"
EOF
uvicorn server:app --host 0.0.0.0 --port 8001

# Frontend
cd frontend
echo "REACT_APP_BACKEND_URL=http://localhost:8001" > .env
yarn install && yarn start
```

On first start the backend seeds the ICC org RSA key pair, three ICC accounts and three `[DEMO DATA]` cases (idempotent — never overwrites existing data).

## 5. Demo credentials `[DEMO DATA]`

**ICC accounts** (one-click buttons on `/icc/login`)

| Role | Username | Password |
|---|---|---|
| Admin | `icc.admin` | `Admin@QuadraX2026` |
| Investigator | `icc.investigator` | `Investigate@QuadraX2026` |
| Investigator | `icc.member` | `Member@QuadraX2026` |

**Complainant cases** (also shown on `/track`)

| Case | Case ID | Passcode |
|---|---|---|
| A · Harassment (3 messages, long ICC reply) | `SR-8M4K-2P9Q-7XRT-H3VN-5WJD-QC6B-T7ZA` | `V9K2M-4TQ8R-ZP3WX-7HN5C-J2B6Y-8RM4D` |
| B · Fraud (empty thread) | `SR-3JFD-6QAW-9MZC-2KTP-8YHE-4RNV-K5MX` | `M7X3P-2QK9T-W5RZ4-H8NC6-B3JV7-Y2DF9` |
| C · Safety (closed) | `SR-6TWB-4HQK-8ZNM-3PXR-7CJA-2VFD-9GQE` | `Q4W8N-6RT2K-X9PM3-C7HB5-Z2JD8-V5YF3` |

> These credentials are public demo data. Never reuse them for real reports.

## 6. Network-tab verification walkthrough

1. Open the app, press **F12 → Network**, filter by `poll`, tick *Disable cache*.
2. Go to **Track My Case**. Before unlocking anything you will already see `poll/SR-…` requests every 5 s — these are decoy cover-traffic polls.
3. Click **Use** on *Case A* → **Unlock locally**. Note the response *Size* / `Content-Length`: **4096**.
4. Press **Lock**, then unlock *Case B* (zero messages). Size: **4096**.
5. Type any made-up ID, e.g. `SR-0000-0000-0000-0000-0000-0000-0000` — still **4096**, and a wrong passcode fails *locally* with the same request.
6. Open **Metadata Inspector → Wire Sizes**: every measured poll is listed with identical byte counts, both from this browser and from the relay's own log.
7. Sign in with **Demo Admin Login**, open *Case B*, post a reply. Watch **Inspector → Temporal Decoupling**: the reply sits in the queue until the jittered countdown fires (or press **Force Flush Batch**). After release, Case B's poll is still exactly 4096 B — but now carries a ciphertext message and the status *Update Available*.
8. Admin can switch the pad to **65 536 B** (dashboard or inspector); all polls change size together.
9. Open **Encrypted Updates**, click a message: it renders from local decrypted state with no new request. Reload the page and unlock again: the case opens from the IndexedDB ciphertext cache with **0** network requests.
10. **Inspector → Blind Database** shows the raw stored rows: only ciphertext, IVs, salts, wrapped keys, a hashed verifier and one of the four labels.

## 7. Honest threat model

QuadraX **reduces** what can be learned about a reporter. It does **not** provide 100 % anonymity.

| Observer | Can learn | Cannot learn |
|---|---|---|
| Corporate IT admin | That a device contacted the QuadraX domain and when; anything on a company-managed device (MDM, endpoint agents, browser history) | Report content; which case a device belongs to; whether a case just received a reply |
| Manager / respondent | That a complaint exists once the ICC acts; inferences from unique details in the content | Name, email, employee ID, phone (never collected); server logs linking a person (no IP / UA logging) |
| Network observer / ISP | Your IP and that you use the service; total traffic volume | Content; case activity from response sizes or timing |
| Relay operator / DB leak | Ciphertext, IVs, salts, wrapped keys, 4 labels, hour-rounded timestamps | Passcodes, plaintext, categories, stages, assignees, investigator private keys |

### Known security limitations
* **IP addresses** — not logged by the relay, but visible to every network hop. Use a personal device and network, or Tor Browser, for high-risk reports.
* **Browser fingerprinting** — no cookies or trackers are used, but browser traits can still fingerprint a visitor.
* **Endpoint compromise** — keyloggers, monitoring agents or malicious extensions read plaintext before encryption; no web app can prevent this.
* **Small anonymity sets** — in a small team, the content of a report may identify its author regardless of traffic protection.
* **Served-code trust** — the encryption code is delivered by the server; a malicious operator could alter it (mitigation: reproducible builds, SRI, browser-extension verification — roadmap).
* **Residual signals** — submissions and follow-ups are not delayed; DB lookup timing may differ marginally between real and decoy IDs; the demo Inspector endpoint should be disabled in production.
* **Single ICC key pair** — all investigators share one org key pair (wrapped separately per user); per-case access control and key rotation are future work.

## 8. Repository layout

```
backend/   server.py · core.py (padding, rate limits, settings) · routes_relay.py · routes_icc.py
           routes_inspector.py · batch.py (jittered scheduler) · seed.py ([DEMO DATA])
frontend/  src/lib (crypto, sanitize, idb, api) · src/context (CaseSession heartbeat, IccSession)
           src/pages (8 pages) · src/components (Inspector, CaseDetail, StatusShield…)
```

---
© 2026 **Team QuadraX** — Manashree Patil, Anshul Pal, Namrata Yadav, Ayushi Maurya.
