# ShadowReport – Anonymous Workplace Protection (Team QuadraX)

A whistleblowing and complaint platform where employees report workplace problems without giving any identity, and everything they write is encrypted in their own browser before it leaves the device.
A small 2–3 person Internal Complaints Committee (ICC) sorts, investigates and closes cases. The server only ever holds unreadable data, and it actively hides traffic patterns (response sizes, timing, polling) that could otherwise give a reporter away.

## Who it's for
- **Employees / complainants**: anyone reporting harassment, discrimination, fraud, safety or data issues who needs to stay anonymous from IT, managers and network observers.
- **ICC members (Admin, Investigator)**: the small committee that receives, investigates and replies to cases.
- **Hackathon judges**: people who need to check the privacy claims quickly using demo cases and the browser's Network tab.

## Core features and experience
**Employee side (no account, no name/email/ID/phone ever asked; no IP or browser details logged)**
- Anonymous complaint form: category (Harassment, Discrimination, Corruption, Fraud, Safety Violations, Data Breaches, Other), title, description, incident date, optional evidence files.
- Evidence cleaning in the browser: photo location/camera data and file metadata are removed before encryption.
- One-time Case ID (e.g. `SR-8M4K-2P9Q`, 128-bit+) and a strong Secret Passcode, created in the browser and shown once with a "Save This Now" warning, copy buttons and a downloadable Recovery Card. The passcode never reaches the server.
- Track My Report: unlock with Case ID + Passcode; only four outside statuses ever shown: Received, In Review, Update Available, Closed.
- Encrypted updates thread: ICC messages are decrypted on the device and kept in a local browser cache, so re-opening an update sends no new requests. Employees can reply and attach more evidence, encrypted.
- "Robotic heartbeat": steady background check-ins on a fixed rhythm (can be turned on/off) so manual refreshes don't stand out.

**ICC side**
- Investigator login (Emergent-managed email + password) with a one-click **Demo Investigator Login** for judges.
- Separate key passphrase: each investigator's private decryption key is stored encrypted on the server and unlocked only in their browser with a passphrase, so it works on any device without the server being able to read it.
- Dashboard stats: Total Open, Closed, Average Resolution Time, Pending Batch Queue.
- Case list showing only Case ID, category, priority, assigned member and outside status.
- In-browser decryption of reports and evidence; assign cases and set priority.
- Detailed internal stages (Intake Triage, Investigator Assigned, Witness Interviews, Evidence Review, Sanctions / Final Report) that automatically map to the four outside statuses.
- Encrypted replies and questions back to the complainant.
- Admin role can add investigators and manage settings.

**Metadata defenses (working, not decorative)**
- Fixed-size responses: every case check returns exactly the same byte size (4096 by default, switchable to 65536) whether the case exists, is empty, or has a long reply.
- Delayed batch delivery: ICC replies and status changes wait in a queue and are released in groups at random-jittered intervals (5–15 s in demo mode), plus a **Force Flush Batch** button.
- **Live Metadata & Blind Relay Inspector** (opens from the navbar):
  - Blind database view – raw stored rows showing only ciphertext, IVs, salts and the 4 statuses.
  - Wire-size log – exact byte sizes of recent checks, showing identical sizes across cases.
  - Timing monitor – pending queue, countdown to the next jittered release, heartbeat status.

**Pages**
1. Landing (metadata surveillance vs. content encryption, 4 pillars, Raise a Complaint / Track My Case / Investigator Portal)
2. Submit Anonymous Report
3. Case ID & Passcode (one-time display, copy, Recovery Card download)
4. Track My Report (status shield, heartbeat toggle, demo case credentials)
5. Encrypted Updates (local decryption, two-way thread, offline cache read)
6. Investigator Login (with Demo Login)
7. Investigator Dashboard
8. About Privacy & Security (honest threat model: what an IT admin, manager and network observer can and cannot learn; limits around IP addresses, browser fingerprinting, compromised devices and small anonymity sets; never claims "100% anonymity")

**Repository**
- `.gitignore` with the listed patterns, and a full `README.md` for Team QuadraX (Manashree Patil, Anshul Pal, Namrata Yadav, Ayushi Maurya): overview, 4 pillars, architecture, setup, demo credentials, Network-tab walkthrough, threat model and limits.

## User flow
- **Employee**: Landing → Raise a Complaint → fill form + attach evidence (cleaned and encrypted locally) → receive Case ID + Passcode, save Recovery Card → later, Track My Report → enter credentials → see status → open Encrypted Updates → read decrypted ICC messages → send follow-up.
- **Investigator**: Investigator Portal → log in (or Demo Login) → enter key passphrase → dashboard → open case → decrypt and read → assign / set stage → reply → reply waits in batch queue → released after jitter (or Force Flush) → employee sees "Update Available".
- **Judge**: Track page → open both `[DEMO DATA]` cases with DevTools open → confirm identical response sizes → open the Inspector to watch stored ciphertext, sizes and batch timing.

## UI/UX feel
Dark cybersecurity look: navy `#090D16` and deep purple `#161229` backgrounds, teal `#14B8A6` and cyan `#06B6D4` accents, rounded cards, sharp typography, small purposeful animations, fully responsive on phone and desktop. Security states (encrypted, padded, queued) are shown clearly so the privacy features are visible.

## Implementation phases
- **Phase 1 – MVP (built now)**: all 8 pages, full browser encryption for reports, evidence and two-way thread, metadata stripping, one-time credentials + Recovery Card, 4-state tracking, local cache, heartbeat, fixed-size responses, jittered batch queue with Force Flush, Inspector panel, investigator login with Demo Login and key passphrase, dashboard with stats/assignment/stages/replies, two `[DEMO DATA]` cases, `.gitignore` and README. Full employee-to-investigator flow verified end to end.
- **Phase 2**: Admin tools for rotating investigator keys and re-sharing cases, multi-investigator per-case access control, audit trail that records actions without identities, decoy cover-traffic requests.
- **Phase 3**: Tor/onion-friendly access guide, scheduled auto-deletion of closed cases, exportable encrypted final reports, multi-language support.

## Assumptions
- Investigators sign in with Emergent-managed email + password (the answer mentioned both options; the managed option is used since it is secure and maintained). The Demo Investigator button signs into a pre-made demo account.
- No Admin emails given: only the demo admin account has the Admin role for now; more admins can be added later.
- Data is kept in the platform's built-in database (instead of SQLite/PostgreSQL), holding only ciphertext, IVs, salts and the 4 statuses.
- Reports are encrypted so the whole ICC team (all investigators' keys) can read them; per-case restriction comes in Phase 2.
- Batch release default is 5–15 s jitter in demo mode; response size default 4096 bytes, toggle to 65536 in the Inspector.
- Heartbeat default interval about 10 seconds, on by default on the Track page.
- Basic rate limiting and secure headers are applied; no IPs or user agents are stored or logged.
- Demo case credentials are shown openly on the Track page, labeled `[DEMO DATA]`.
