# FamilyX

Open-source, self-hosted family location tracking system. Consensual safety tool — all users are aware the app is installed and have agreed to it.

## Components

| Component | Tech | Location |
|-----------|------|----------|
| Backend server | Node.js + Express + SQLite | `backend/` |
| Admin web panel | React + Leaflet.js | `admin-panel/` |
| Android app | Kotlin (native) | `android-app/` |

## How It Works

1. Admin requests a family member's location from the web panel
2. Backend sends a push notification (Firebase Cloud Messaging) to the member's phone
3. Phone wakes briefly, gets a GPS fix, reports back, goes idle
4. Location appears on the admin panel's map

No continuous background tracking. No persistent foreground service. Battery-friendly by design.

## Features (v1)

- **On-request location** — GPS fix only when admin asks for it
- **SOS button** — family member can send immediate distress alert with location
- **Tamper protection** — app cannot be uninstalled or have permissions revoked without admin's PIN
- **Alert feed** — real-time SOS and tamper alerts in admin panel
- **Device management** — add devices via pairing code/QR, remove with confirmation

## Self-Hosting

Designed to run anywhere via Docker:
- Raspberry Pi
- Free-tier cloud VM (Oracle, AWS, etc.)
- Any home server

### Quick Start

```bash
# 1. Clone the repo
git clone https://github.com/your-username/familyx.git
cd familyx

# 2. Set up environment
cp backend/.env.example backend/.env
# Edit backend/.env with your values (JWT secret, FCM key)

# 3. Install backend dependencies
cd backend
npm install

# 4. Run the backend
npm run dev
# Server starts on http://localhost:3000

# 5. Test health check
curl http://localhost:3000/api/health
```

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | No | Server port (default: 3000) |
| `JWT_SECRET` | Yes | Secret for admin JWT tokens |
| `DATABASE_PATH` | No | SQLite DB path (default: `./data/familyx.db`) |
| `FCM_SERVER_KEY` | Yes | Firebase Cloud Messaging server key |

## Project Structure

```
familyx/
├── backend/           # Express API server
│   ├── src/
│   │   └── index.js   # Entry point
│   ├── .env.example   # Environment template
│   └── package.json
├── admin-panel/       # React web interface
├── android-app/       # Kotlin native app
├── PROGRESS.md        # Development progress tracker
├── LICENSE            # MIT
└── README.md          # This file
```

## License

MIT — see [LICENSE](LICENSE).

## Disclaimer

This is a consensual family safety tool. All users must be aware the app is installed and have agreed to it. It is not intended for covert surveillance. No feature hides the app's existence from the phone's owner.
