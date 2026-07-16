# Project Progress

## Current State (one paragraph, always up to date)
Backend fully implemented and tested. All endpoints working: auth (setup/login/logout), device CRUD with pairing, on-demand location request via FCM stub, location reporting, SOS/tamper alerts with acknowledge flow. 22 integration tests pass. SQLite database with 4 tables (users, devices, locations, alerts). Rate limiting in place. FCM service stubbed (logs to console) until real key configured. Admin panel and Android app not started yet.

## Architecture Decisions Made
- Using SQLite not Postgres — simpler for single-family scale, file-based, zero config — 2026-07-14
- Express + Node.js backend — lightweight, good FCM library support — 2026-07-14
- Leaflet.js for maps — free, no API key needed (unlike Google Maps) — 2026-07-14
- Native Kotlin for Android — required for reliable Device Admin API access — 2026-07-14
- Firebase Cloud Messaging for push — free tier sufficient for family use — 2026-07-14
- On-request location only — no continuous GPS polling, no persistent foreground service — 2026-07-14
- Docker-first deployment — runs on Raspberry Pi, free VM, any home server — 2026-07-14
- Node --watch for dev server — built-in, no nodemon dependency needed — 2026-07-14
- helmet for security headers — automatic best-practice HTTP headers — 2026-07-14
- better-sqlite3 over sql.js — native binding, synchronous API, fastest SQLite for Node — 2026-07-14
- bcryptjs over bcrypt — pure JS, no native build issues on Windows/ARM — 2026-07-14
- One-time /auth/setup endpoint — only works when no users exist, prevents default admin/admin — 2026-07-14
- JWT stateless auth — no server-side session store needed, 24h expiry — 2026-07-14
- FCM stub mode — logs to console when no FCM key configured, real send when key present — 2026-07-14
- Separate rate limits for alerts/locations — SOS alerts get generous limit, never dropped — 2026-07-14
- lat/lng added to alerts table — SOS alerts include location for immediate map display — 2026-07-14

## Completed
- [x] Project skeleton — folder structure, package.json, .gitignore, LICENSE (MIT), README.md
- [x] Express health-check endpoint — `GET /api/health` verified working
- [x] Git initialized — first commit with full skeleton
- [x] PROGRESS.md initialized and maintained
- [x] SQLite schema — 4 tables: users, devices, locations, alerts with indexes
- [x] Auth system — /auth/setup (one-time), /auth/login, /auth/logout with JWT
- [x] Device management — create, list, delete (password-confirmed), pair
- [x] Location flow — /devices/:id/locate (FCM trigger), POST /locations (app response), GET history
- [x] Alert system — POST /alerts (SOS/tamper from app), GET /alerts (admin, filterable), acknowledge
- [x] FCM service — stub mode for dev, real FCM when key configured
- [x] Rate limiting — 60/min general, 30/min for alerts and locations separately
- [x] Integration tests — 22 tests covering full flow, all passing
- [x] Admin panel: HTML structure & dark mode CSS design system
- [x] Admin panel: API client (`api.js`) for JWT handling and backend communication
- [x] Admin panel: UI logic (`app.js`) for login/setup, device rendering, alert polling, map markers
- [x] Admin panel: Backend updated to serve static files on root URL
- [x] Docker setup (Dockerfile, docker-compose)

## In Progress
- (nothing actively in progress)

## Next Up (backlog, in priority order)
- [x] Android app: Basic structure + FCM receiver
- [x] Android app: Location provider (on-demand GPS fix)
- [x] Android app: SOS button
- [x] Android app: Device Admin setup + tamper detection
- [x] Android app: Pairing flow (scan QR/enter code)

## Next Up (backlog, in priority order)
- [ ] Test the Android app on a physical device using Android Studio to confirm FCM wakes the app and Location is sent successfully.

## Known Issues / Things to Revisit
- JWT logout is client-side only (token discard). Server-side blacklist can be added later if needed.
- FCM uses Legacy HTTP API. Should migrate to FCM HTTP v1 API before Legacy deprecation.
- The Android app needs to be compiled and installed using Android Studio. Device Admin and Background Location permissions may vary in reliability across Android versions (e.g., Doze mode).

## Environment & Config Notes
- Backend port: 3000 (configurable via PORT env var)
- FCM_SERVER_KEY: required for push notifications (stub mode if missing/placeholder)
- JWT_SECRET: required for admin auth (defaults to insecure string if missing)
- DATABASE_PATH: defaults to ./data/familyx.db
- All secrets go in .env (never committed)
- New deps added: better-sqlite3, bcryptjs, jsonwebtoken, uuid, express-rate-limit

## Do Not Redo
- No geofencing in v1 — decided against continuous background tracking for battery/privacy reasons
- No continuous/real-time tracking — on-request only by design
- No factory reset protection — rely on Android's built-in FRP
- No covert/hidden operation — consensual family safety tool, app visibility required
- No server-side session store — JWT stateless by design

## API Reference (for admin panel and Android app integration)

### Auth
- `POST /api/auth/setup` — Body: `{ email, password }` — Response: `{ token, user: { id, email } }` — One-time only
- `POST /api/auth/login` — Body: `{ email, password }` — Response: `{ token, user: { id, email } }`
- `POST /api/auth/logout` — Response: `{ message }`

### Devices (admin-only, Bearer token required)
- `POST /api/devices` — Body: `{ name, owner_label? }` — Response: `{ id, name, owner_label, pairing_code }`
- `GET /api/devices` — Response: `{ devices: [{ id, name, owner_label, paired, platform, last_seen_at, last_battery_pct, created_at }] }`
- `DELETE /api/devices/:id` — Body: `{ password }` — Response: `{ message, id }`
- `POST /api/devices/:id/locate` — Response: `{ request_id, requested_at, device_id, message }`
- `GET /api/devices/:id/locations?limit=50&offset=0` — Response: `{ locations: [...] }`

### Pairing (called by Android app, no auth)
- `POST /api/devices/pair` — Body: `{ pairing_code, fcm_token, platform? }` — Response: `{ message, device_id, device_name }`

### Locations (called by Android app, no auth)
- `POST /api/locations` — Body: `{ device_id, request_id?, lat, lng, accuracy?, battery_pct? }` — Response: `{ id, message }`

### Alerts
- `POST /api/alerts` — (Android app, no auth) Body: `{ device_id, type, message?, lat?, lng? }` — type: `sos | tamper_uninstall_attempt | tamper_admin_disable_attempt`
- `GET /api/alerts?acknowledged=true|false&device_id=N&limit=50&offset=0` — (admin) Response: `{ alerts: [{ ..., device_name, owner_label }] }`
- `POST /api/alerts/:id/acknowledge` — (admin) Response: `{ message, id }`
