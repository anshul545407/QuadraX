# ShadowReport – Page Screenshot Set

A full set of desktop screenshots covering every page of the ShadowReport website, taken from the live preview.
The images appear in the chat and also come as one download, so the site can be reviewed, shared or used in a presentation.

## Who it's for
- **The project owner / Team QuadraX**: to check how each page looks and to use the images in hackathon slides, the README or submissions.
- **Judges or reviewers**: to see the whole product at a glance without clicking through it.

## Core features and experience
- **One full-page desktop screenshot per page**, from the top of the page down to the footer:
  1. Landing page
  2. Submit Anonymous Report (the form, with the locked, pre-filled Case ID)
  3. Case ID & Passcode (the one-time display that follows a real test submission)
  4. Track My Report (a `[DEMO DATA]` case unlocked, showing the 4-state status shield and the heartbeat log)
  5. Encrypted Updates (the demo case thread, with a message open in the reader)
  6. Investigator Login (with the Demo Investigator and Demo Admin buttons)
  7. Investigator Dashboard (signed in as Demo Admin, with a demo case open and decrypted)
  8. About Privacy & Security (the threat model and limitations)
- **Extra shots of the Metadata Inspector** drawer, one for each tab: Blind Database, Wire Sizes and Temporal Decoupling.
- **Realistic content on every page**: demo cases are unlocked and the investigator is signed in, so no page appears empty or locked.
- **Delivery**: each image appears in the chat with a short caption naming the page. All of them are also bundled into one downloadable zip, with numbered file names (for example `01-landing.png`).

## User flow
1. The screenshots are taken in page order, 1 to 8, followed by the Inspector tabs.
2. Each image appears in the chat with its page name.
3. One download link provides all the images together.

## UI/UX feel
- The current design is captured exactly as it is: dark navy and deep purple backgrounds with teal and cyan accents. Nothing about the site's look is changed for the screenshots.
- A standard wide desktop view, sharp enough for text to be readable in slides.

## Implementation phases
- **Phase 1 – now**: Take full-page desktop screenshots of all 8 pages and the 3 Inspector tabs. Show them in the chat and provide one zip download.
- **Phase 2 (later, if wanted)**: Mobile-size versions of every page, plus short screen recordings of key flows (submit → credentials; ICC reply → batch release → complainant sees the update).
- **Phase 3 (later, if wanted)**: Annotated images with callouts (for example "4096 bytes" or "decrypted locally") for a pitch deck or the README.

## Assumptions
- Desktop only, full page from top to bottom, delivered in the chat and as one download (as chosen).
- The desktop width is a standard wide laptop or monitor view (about 1440–1920 px).
- Screenshots come from the current preview site, and nothing in the app is changed.
- The Case ID & Passcode page only appears after a fresh submission, so one clearly labelled test complaint is submitted. It stays in the preview database as a normal case and shows up on the ICC dashboard.
- Track and Updates use demo Case A (the one with messages). The Dashboard uses the Demo Admin login, with demo Case A open.
- The Track and Credentials screenshots show demo or test Case IDs and passcodes. These are demo values only and are safe to share.
- The download is a single zip of PNG images, provided as a link in the chat.
