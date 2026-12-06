# ShadowReport – Anonymous Workplace Protection (Team QuadraX)

## Original problem statement
Zero-knowledge, metadata-resistant whistleblowing platform for a 2–3 person ICC. React + Tailwind + Web Crypto (PBKDF2 + AES-256-GCM + RSA-OAEP), FastAPI with an async jittered batch scheduler, a DB that stores only ciphertext, polls padded to a fixed size (4096/65536), a 5s robotic heartbeat, a Metadata Inspector, 8 pages, demo data, .gitignore and README. Team: Manashree Patil, Anshul Pal, Namrata Yadav, Ayushi Maurya.

## User choices
- Built-in investigator accounts (custom auth: a PBKDF2 auth key is bcrypt-verified; the RSA private key is unwrapped in the browser).
- Platform MongoDB instead of SQLite.
- The Case ID is read-only on the form, the heartbeat runs every 5s at 4096 B, and there is a Blind Storage audit view. Team credits appear in the footer and the README.

## Architecture
- backend: server.py, core.py (padding, rate limit, settings), routes_relay.py, routes_icc.py, routes_inspector.py, batch.py, seed.py
- frontend: lib (crypto, sanitize, idb, api, recoveryCard), context (CaseSession, IccSession), 8 pages, InspectorPanel, CaseDetail, AdminSettings

## Implemented (Dec 2026)
- All 8 pages and the inspector drawer. The full employee↔ICC encrypted flow passed testing iteration 1 (backend 20/20, all frontend flows).
- After iteration 1: inspector rows are masked (hashed case refs, no IDs in the wire log), login timing is equalised, and a second save no longer queues a duplicate status.

## Backlog
- P1: heartbeat URL uniformity (real vs decoy polls can be told apart by a TLS-inspecting proxy; the unlock poll falls outside the rhythm)
- P1: refresh stats and case detail together; standardise timestamp coarsening
- P2: styled date picker, per-case ICC access control, key rotation, auto-deletion of closed cases

## Iteration 2 (Dec 2026) – UI/content refinements
- Landing page trimmed: a short subtitle, no paragraph inside the network-observer card, and the Judges banner directly below the hero. The pillars moved to /privacy (shared components/Pillars.js).
- Privacy page: pillars at the top, a compact Observer | Can learn | Cannot learn table, and 3 limitation cards.
- Demo Case A message #3 shortened. seed.sync_demo_messages re-encrypts already-seeded demo text using the case key.
- Testing iteration 2 passed all checks (frontend 100%).

## Iteration 3 (Dec 2026)
- Case ID fix: normalizeCaseId/normalizePasscode are shared (any dash variant or space, case-insensitive, O→0, I/L→1, regroup). New IDs use the QX- prefix; SR- stays valid (frontend and backend regex).
- Visible brand renamed ShadowReport→QuadraX (navbar, title, hero, footer, recovery card, Privacy, README, API root). Internal crypto labels are unchanged so keys stay valid.
- Testing iteration 3: backend 27/27, frontend 100%.
- Backlog: a check character in Case IDs to catch G/6-type misreads; backend-side normalisation.
