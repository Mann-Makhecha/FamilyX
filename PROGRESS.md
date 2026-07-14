# Project Progress

## Current State (one paragraph, always up to date)
Project skeleton being created. Three-component family location tracker: Node.js/Express backend with SQLite, React admin panel with Leaflet.js maps, native Kotlin Android app. Nothing functional yet — setting up folder structure, initializing packages, creating Express health-check endpoint.

## Architecture Decisions Made
- Using SQLite not Postgres — simpler for single-family scale, file-based, zero config — 2026-07-14
- Express + Node.js backend — lightweight, good FCM library support — 2026-07-14
- Leaflet.js for maps — free, no API key needed (unlike Google Maps) — 2026-07-14
- Native Kotlin for Android — required for reliable Device Admin API access — 2026-07-14
- Firebase Cloud Messaging for push — free tier sufficient for family use — 2026-07-14
- On-request location only — no continuous GPS polling, no persistent foreground service — 2026-07-14
- Docker-first deployment — runs on Raspberry Pi, free VM, any home server — 2026-07-14

## Completed
- (none yet)

## In Progress
- [ ] Project skeleton — folder structure, package init, Express health-check

## Next Up (backlog, in priority order)
- [ ] Backend: SQLite schema (devices, users, locations, alerts)
- [ ] Backend: Admin auth (JWT-based, single admin user)
- [ ] Backend: Device registration + pairing code generation
- [ ] Backend: FCM push notification dispatch
- [ ] Backend: Location receive endpoint
- [ ] Backend: SOS alert endpoint
- [ ] Backend: Tamper alert endpoint
- [ ] Admin panel: Login page
- [ ] Admin panel: Device list view
- [ ] Admin panel: Map view (Leaflet.js)
- [ ] Admin panel: Alert feed (SOS + tamper)
- [ ] Admin panel: Add/remove device flow
- [ ] Android app: Basic structure + FCM receiver
- [ ] Android app: Location provider (on-demand GPS fix)
- [ ] Android app: SOS button
- [ ] Android app: Device Admin setup + tamper detection
- [ ] Android app: Pairing flow (scan QR/enter code)
- [ ] Docker setup (Dockerfile, docker-compose)

## Known Issues / Things to Revisit
- (none yet)

## Environment & Config Notes
- Backend port: 3000 (configurable via PORT env var)
- FCM_SERVER_KEY: required for push notifications (not yet configured)
- JWT_SECRET: required for admin auth (not yet configured)
- DATABASE_PATH: defaults to ./data/familyx.db
- All secrets go in .env (never committed)

## Do Not Redo
- No geofencing in v1 — decided against continuous background tracking for battery/privacy reasons
- No continuous/real-time tracking — on-request only by design
- No factory reset protection — rely on Android's built-in FRP
- No covert/hidden operation — consensual family safety tool, app visibility required
