# Dashboard API

What the dashboard expects from the backend. Until the backend is ready, the dashboard
generates sample data in exactly these shapes (`src/api/sample.js`), and the header shows
**SAMPLE DATA**.

## Connecting

Set the base URL in `frontend/.env`, then rebuild (or restart `npm run dev`):

```
VITE_API_BASE=https://ems.example.com/api/dashboard
```

Every endpoint is a `GET` to `{VITE_API_BASE}/{endpoint}` that answers with JSON.

The data service in `server/dashboard_api.py` implements these endpoints from the SCORP API
(`VITE_API_BASE=/api/dashboard`, behind nginx). SCORP has solar production and revenue only, so the
service leaves the other fields out.

**Fields the backend leaves out or sends as `null`:** the dashboard fills them from its
simulation, but only the fields listed in `SIMULATED` in `src/api/index.js` (EV chargers, grid,
site load, battery, consumption, and PV power while there is no reading). The answer then
lists them in `simulated`, and panels mark those values **SIM** and keep them out of totals. Once
the backend sends a field, the real value is used and the mark goes away. In `/monthly-revenue`, a
month the backend has no figure for (before it started recording) gets a simulated bar, scaled to
the real months and marked SIM in that month's own `simulated`.

- **Cross-origin access:** if the backend is on another origin, it must allow the dashboard's
  origin (CORS).
- **Secrets:** don't put API keys in the frontend. Let the backend call the inverter, meter and
  charger systems, and have it answer the dashboard.
- **Refresh:** the dashboard polls each endpoint on its own timer (see
  [Refresh intervals](#refresh-intervals)). Intervals are set in `src/config.js`.
- **Errors:** if a request fails, the panel keeps its last data on screen and the header shows
  **OFFLINE** with the time of the last good answer. A backend that is up but can't get the data
  from its own source answers `502` with `{"error": "...", "reason": "token" | "unreachable" |
  "scorp"}`, and the header names the cause instead (TOKEN EXPIRED, NO LINK TO SCORP, SCORP ERROR).
- **Health:** the dashboard asks `GET /health` every minute. Optional; the bundled data service
  answers `{"ok": true, "scorp": {"reason": null, "detail": null, "lastOk": "2026-11-20T13:00:04+07:00"},
  "tokenExpiresAt": null}`. `scorp.reason` as above (null while the source answers); with
  `tokenExpiresAt` set, the header warns two weeks before the token runs out.

## Conventions

| Rule | Detail |
|---|---|
| Field names | camelCase, exactly as below |
| Numbers | JSON numbers, not strings. Up to 1–2 decimals is plenty |
| Units | Built into the name: `Kw` = kilowatts (power now), `Kwh` = kilowatt-hours (energy over time), `Pct` = percent 0–100. Money is in `currency` (THB) as a plain number, without a symbol |
| Base units | Always kW and kWh, never MW or MWh. The dashboard switches to MW, MWh or GWh by itself |
| Dates | Local plant time (Asia/Bangkok). Day `YYYY-MM-DD`, month `YYYY-MM`, timestamps ISO 8601 with offset: `2026-11-16T14:05:00+07:00` |
| Missing data | Leave the point out, or send `null`. Never send `0` for "no reading": `0` draws as a real zero |
| "Today" / "this month" | Means the calendar day or month so far, up to now |

## Endpoints

### 1. `GET /overview` — totals and key figures

Used by:
- **Project basic information:** lamps show today's EV charging, today's solar and plants online;
  boxes show solar and EV charging for this month and in total.
- **The four boxes under the centre scene:** revenue today, revenue this month, carbon reduction,
  EV charging.
- **Renewable social benefits:** this year's CO₂ reduction, standard coal, trees and green
  certificates. The dashboard works out coal, trees and certificates from `solar.yearKwh` and
  `carbon.yearTon` with the factors in `src/config.js` → `benefits`.

```json
{
  "updatedAt": "2026-11-16T14:05:00+07:00",
  "solar": {
    "todayKwh": 8123.4,
    "monthKwh": 132450.0,
    "yearKwh": 4770000.0,
    "totalKwh": 14571230.0,
    "capacityKwp": 3440
  },
  "grid": { "exportYearKwh": 182000.0 },
  "ev": {
    "todayKwh": 512.3,
    "monthKwh": 8450.0,
    "totalKwh": 654600.0,
    "sessionsToday": 46,
    "chargersInUse": 5,
    "chargersTotal": 12
  },
  "plants": { "online": 11, "total": 12 },
  "revenue": {
    "today": { "solar": 34100, "ev": 3840 },
    "month": { "solar": 690000, "ev": 42000 },
    "previousMonthToDate": 701000
  },
  "carbon": { "todayKg": 4061.7, "yearTon": 2385.0, "totalTon": 7285.6 }
}
```

| Field | Meaning |
|---|---|
| `solar.*Kwh` | Solar production of **all plants** together (`yearKwh`: this calendar year so far) |
| `solar.capacityKwp` | Installed PV capacity of all plants, kWp (optional, not shown yet) |
| `grid.exportYearKwh` | Energy fed into the grid this year (optional, not shown yet) |
| `ev.*Kwh` | Energy delivered by the EV chargers at all charging stations |
| `ev.sessionsToday` | Charging sessions started today |
| `ev.chargersInUse` / `chargersTotal` | Chargers charging a car right now / installed |
| `plants.online` / `total` | Plants reporting data now / all plants |
| `revenue.today`, `revenue.month` | Money earned, already priced by the backend: `solar` = value of solar production, `ev` = electricity sold at the chargers |
| `revenue.previousMonthToDate` | Last month's total revenue up to the same day **and time** (e.g. 1 Oct 00:00 – 16 Oct 14:05 when it is now 16 Nov 14:05), for the "vs last month" figure |
| `carbon.todayKg`, `carbon.yearTon`, `carbon.totalTon` | CO₂ avoided by solar production today / this year / in total (backend applies its emission factor) |

### 2. `GET /live` — power right now

Used by:
- **The centre scene:** flow lines and the info box on each tile.
- **Electricity production analysis:** the "Power" figure (`pvKw`).

```json
{
  "updatedAt": "2026-11-16T14:05:00+07:00",
  "pvKw": 1850.2,
  "loadKw": 1420.5,
  "evKw": 119.3,
  "gridImportKw": 0,
  "gridExportKw": 310.4,
  "essChargeKw": 0,
  "essDischargeKw": 0,
  "essSocPct": 66,
  "today": {
    "pvKwh": 8123.4,
    "loadKwh": 21450.0,
    "evKwh": 512.3,
    "gridImportKwh": 9800.0,
    "gridExportKwh": 1200.0,
    "essChargeKwh": 600.0,
    "essDischargeKwh": 540.0
  }
}
```

| Field | Meaning |
|---|---|
| `pvKw` | Solar production of all plants now |
| `loadKw` | Site consumption now, **without** the EV chargers |
| `evKw` | EV chargers' power now |
| `gridImportKw` / `gridExportKw` | Power drawn from / fed into the grid now. Both are ≥ 0 and only one is non-zero |
| `essChargeKw` / `essDischargeKw` | Battery storage charging / discharging now. Both are ≥ 0. If there is no storage, send `0`, `0` and `essSocPct: null` |
| `essSocPct` | Battery state of charge, 0–100 |
| `today.*Kwh` | The same flows as energy since midnight |

### 3. `GET /production` — production of all plants

Used by: **Electricity production analysis**.
- **Stat cells:** Annual, Monthly, Daily.
- **Donuts:** today and this month, split by plant.
- **Detail rows:** Yesterday, Last month, Avg/day and Best day (both over the last 30 days).

```json
{
  "updatedAt": "2026-11-16T14:05:00+07:00",
  "todayKwh": 16180.4,
  "yesterdayKwh": 11030.2,
  "monthKwh": 229700.0,
  "lastMonthKwh": 434000.0,
  "yearKwh": 4770000.0,
  "avgDayKwh": 14240.5,
  "bestDay": { "date": "2026-11-11", "productionKwh": 19300.0 },
  "byPlant": {
    "today": [
      { "id": "P01", "name": "Amata City Chonburi", "productionKwh": 2680.2 },
      { "id": "P03", "name": "Lat Krabang", "productionKwh": 2060.0 }
    ],
    "month": [
      { "id": "P01", "name": "Amata City Chonburi", "productionKwh": 41230.5 }
    ]
  }
}
```

| Field | Meaning |
|---|---|
| `todayKwh` / `monthKwh` / `yearKwh` | Production of all plants: today so far, this month so far, this year so far |
| `yesterdayKwh` / `lastMonthKwh` | The whole previous day / month |
| `avgDayKwh` | Average per day over the **last 30 whole days** (yesterday and the 29 days before), so it is always filled, also on the 1st of a month |
| `bestDay` | The highest day of those same 30 days |
| `byPlant.today`, `byPlant.month` | Every plant's production, largest first. The donuts show the top 3 and add up the rest as "Others" |

### 4. `GET /power-curve?date=YYYY-MM-DD` — production vs consumption over the day

Used by: **Operating power curve** (today, hour by hour).

```json
{
  "date": "2026-11-16",
  "intervalMin": 15,
  "totals": { "productionKwh": 8123.4, "consumptionKwh": 21962.3 },
  "points": [
    { "time": "00:00", "productionKw": 0, "consumptionKw": 905.2 },
    { "time": "00:15", "productionKw": 0, "consumptionKw": 898.7 }
  ]
}
```

- **`intervalMin`:** spacing of `points`: 5, 15, 30 or 60. The chart shows hourly averages.
- **`time`:** `HH:MM`, the start of each interval.
- **`productionKw`:** average solar power of all plants over the interval.
- **`consumptionKw`:** average site consumption over the interval, **including** EV chargers.
- **Today:** send points up to now only. The chart stops at the "NOW" line.
- **`totals`:** optional, not shown at the moment.

### 5. `GET /monthly-revenue?months=12` — revenue per month

Used by: **Monthly revenue** (bars per month, Solar next to EV charging).

```json
{
  "currency": "THB",
  "months": [
    { "month": "2025-12", "solar": 1850000, "ev": 120500 },
    { "month": "2026-01", "solar": 1720000, "ev": 118300 }
  ]
}
```

- **Coverage:** the last `months` months, oldest first, ending with the current month (the
  month so far).
- **Values:** money earned, priced by the backend. `solar` comes from solar production, `ev` from
  electricity sold at the EV chargers.

### 6. `GET /plant-ranking?period=day|month|year|total&limit=10` — top plants

Used by: **Plant production ranking**. A bar chart of the top 10, with Today / Month / Year /
Total tabs.

```json
{
  "period": "month",
  "plants": [
    { "id": "P01", "name": "Amata City Chonburi", "productionKwh": 41230.5, "capacityKwp": 620 },
    { "id": "P02", "name": "Bangna-Trat Km.23", "productionKwh": 33870.0, "capacityKwp": 480 }
  ]
}
```

- **`period`:** `day` = today so far, `month` = this month, `year` = this year, `total` = since
  the start.
- **Order and length:** sorted by `productionKwh`, highest first, with at most `limit` entries.
- **`id`:** must be stable.
- **`name`:** shown as is. Long names are cut with "…" under the bars, and the full name shows in
  the tooltip.
- **`capacityKwp`:** optional, not shown yet. Useful later for kWh/kWp, which compares plants
  of different sizes fairly.

## Refresh intervals

| Endpoint | Every | Why |
|---|---|---|
| `/live` | 30 s | Power flows; most inverter and meter clouds update every 1–5 min, chargers faster |
| `/overview` | 60 s | Running totals for today |
| `/production` | 5 min | Today's total and the plant split move slowly |
| `/power-curve` | 5 min | One new point every 5–15 min |
| `/plant-ranking` | 5 min | Today's ranking moves slowly; the other periods even slower |
| `/monthly-revenue` | 30 min | Only the current month changes |

- **Changing them:** set the intervals in `src/config.js` → `refresh`.
- **Backend caching:** cache upstream data instead of calling the inverter or charger APIs on
  every dashboard request. Those APIs often have rate limits, and every screen showing the
  dashboard polls on its own.
