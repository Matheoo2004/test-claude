# FlightOps — Airline Operations Dashboard

A full-stack internal tool for airline staff to track flight occupancy, seat availability, and passenger flow in real time.

## Tech Stack

- **Frontend**: Next.js 14 (App Router) · React 18 · TypeScript · Tailwind CSS
- **Backend**: Next.js API Routes (Node.js)
- **Database**: SQLite via Prisma ORM
- **State**: TanStack Query (React Query v5)
- **Charts**: Recharts
- **Auth**: JWT (httpOnly cookie, `jose` library)

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Generate Prisma client + run migration
npm run db:generate
npm run db:migrate   # creates prisma/dev.db

# 3. Seed the database (40 flights, 400+ bookings, 5 users)
npm run db:seed

# 4. Start development server
npm run dev
# → http://localhost:3000
```

## Demo Credentials

| Role   | Email                      | Password   |
|--------|----------------------------|------------|
| ADMIN  | admin@flightops.com        | admin123   |
| AGENT  | agent@flightops.com        | agent123   |
| VIEWER | viewer@flightops.com       | viewer123  |

## Features

### Dashboard (`/dashboard`)
- KPI cards: total flights today, avg occupancy %, available seats, disruptions
- Bar chart: occupancy per flight today (color-coded)
- Line chart: 7-day occupancy trend
- Pie chart: status distribution
- Today's flights summary table

### Flights (`/flights`)
- Filterable/sortable table by status, date range
- Occupancy % color-coded (green < 85%, amber < 98%, red ≥ 98%)
- Add Flight modal (ADMIN/AGENT only)
- Click row → Flight Detail

### Flight Detail (`/flights/:id`)
- Full flight header (route, times, aircraft, gate/terminal)
- Color-coded seat map (available/confirmed/checked-in/no-show/cancelled)
- Occupancy gauge (semicircle chart)
- Per-class progress bars (F/J/Y)
- Searchable passenger list table
- Change Status button (valid transitions only)
- Export passenger list as CSV

### Analytics (`/analytics`)
- Time range selector (7d / 14d / 30d / 90d)
- Daily bookings volume bar chart
- Occupancy trend line chart
- Top 10 routes by occupancy (horizontal bar chart)
- Top 5 routes ranked list with progress bars
- Day × Hour occupancy heatmap

### Fleet (`/fleet`)
- Aircraft cards with model, registration, seat breakdown (F/J/Y), utilization %
- Click card → shows all assigned flights inline

### Users (`/users`) — ADMIN only
- Staff list with role badges and last login
- Toggle active/deactivate
- Change role (inline select)
- Add new user modal

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/auth/login | Login, sets httpOnly JWT cookie |
| POST | /api/auth/logout | Clears cookie |
| GET | /api/auth/me | Current user info |
| GET | /api/flights | List flights (filters: today, status, dateFrom, dateTo, routeId, aircraftId) |
| POST | /api/flights | Create flight (ADMIN/AGENT) |
| GET | /api/flights/:id | Flight detail + bookings |
| PATCH | /api/flights/:id | Update status/gate/terminal (ADMIN/AGENT) |
| GET | /api/analytics | Trend data (days, dateFrom, dateTo) |
| GET | /api/analytics/kpi | Today's KPI cards |
| GET | /api/fleet | All aircraft with flights |
| GET | /api/routes | All routes |
| GET | /api/users | List users (ADMIN) |
| POST | /api/users | Create user (ADMIN) |
| PATCH | /api/users/:id | Update role/active (ADMIN) |
| GET | /api/bookings/export | Download passenger CSV (?flightId=N) |

## Business Rules

- Occupancy % = (CONFIRMED + CHECKED_IN bookings) / total aircraft seats × 100
- A flight is "full" at ≥ 98% occupancy (shown in red)
- Status transitions: SCHEDULED → BOARDING → DEPARTED → LANDED (CANCELLED/DELAYED allowed before DEPARTED)

## Other Commands

```bash
npm run db:studio    # Prisma Studio GUI (localhost:5555)
npm run db:reset     # Drop + recreate + reseed
npm run build        # Production build
npm start            # Run production build
```
