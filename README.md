# AquaSentinel

**Smart Water Flow, Tank Monitoring and Leakage Detection System**

A complete, production-structured full-stack IoT web application built for school science exhibition demonstration in **DEMO MODE**, with clean architecture prepared for future **Arduino Uno / ESP32** integration.

---

## Features Completed (All 14 Stages)

- **10 Full Frontend Pages:** Login, Main Dashboard, Tank Monitoring (animated SVG tank), Water Flow Monitoring (animated conduit pipe), Leakage Detection (3 separate zones), Motor Control Center, Alerts & Sound Notifications, Analytics & Reports (CSV export), Settings, and About AquaSentinel.
- **Real-Time Telemetry:** Socket.IO streams tank levels, flow rates, leakage status, motor state, simulation updates, and alerts instantaneously with zero page reloads.
- **Centralized Backend Safety Engine:** Enforces automatic motor shutdown on leakage, motor failure, full tank, and dry-run no-flow. Blocks unsafe starts and requires deliberate `RESET` after fault resolution.
- **DEMO Simulation Engine:** Supports 8 interactive scenarios — Normal Flow, No Flow, Pipe Leakage, Tank Leakage, Low Tank, Full Tank, Motor Failure, and System Recovery.
- **Distinct Web Audio Notifications:** Synthesized browser-compatible audio patterns for Leakage, No-Flow, Low Tank, Full Tank, Motor Shutdown, and System Recovery with mute/volume controls and cooldown gating.
- **Database & Security:** SQLite + Prisma ORM (all 10 tables migrated & seeded), bcrypt password hashing, JWT + HTTP-only cookie auth, Helmet security headers, Zod input validation, and PostgreSQL-ready schema.
- **Hardware Integration Ready:** Authenticated `POST /api/hardware/telemetry` endpoint documented in [docs/HARDWARE_INTEGRATION.md](docs/HARDWARE_INTEGRATION.md).

---

## Local Setup & Execution (Windows PowerShell)

> Use `npm.cmd` and `npx.cmd` if PowerShell blocks `.ps1` scripts on your machine.

### 1. Install Dependencies
```powershell
npm.cmd --prefix backend install
npm.cmd --prefix frontend install
```

### 2. Environment Variables
`backend/.env` is already configured for local development. For fresh clones:
```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

### 3. Initialize Database & Seed Sample Data
```powershell
cd backend
npx.cmd prisma generate
npx.cmd prisma migrate dev --name init
npx.cmd tsx prisma/seed.ts
cd ..
```

### 4. Start the Application (2 Terminals)
```powershell
# Terminal 1 — Backend API + Socket.IO + Demo Simulator (http://localhost:5000)
npm.cmd run dev:backend

# Terminal 2 — Frontend Dashboard (http://localhost:5173)
npm.cmd run dev:frontend
```

### 5. Access AquaSentinel
Open **http://localhost:5173** and sign in with the seeded local administrator account:
- **Email:** `admin@aquasentinel.local`
- **Password:** `AquaSentinel@2026`

---

## Build & Test Commands

```powershell
# Build both packages
npm.cmd run build:backend
npm.cmd run build:frontend

# Run automated test suites
npm.cmd run test:backend
npm.cmd run test:frontend
```

---

## Upgrading from SQLite to PostgreSQL Later

1. Open `backend/prisma/schema.prisma` and change `provider = "sqlite"` to `provider = "postgresql"`.
2. Update `DATABASE_URL` in `backend/.env` to your PostgreSQL connection string.
3. Run `npx.cmd prisma migrate dev` and `npx.cmd tsx prisma/seed.ts`.
