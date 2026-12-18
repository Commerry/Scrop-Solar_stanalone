import { dayKey, monthKey, shiftMonth, daysInMonth } from '../utils/period'
import { now } from '../utils/clock'

// Sample data in the API's response shapes (frontend/API.md), used until config.apiBase points at
// the backend. Production follows the sun and every date has its own weather, so the screens look
// alive, and the same date always gives the same numbers.

const PLANTS = [
  ['P01', 'Amata City Chonburi', 620], ['P02', 'Bangna-Trat Km.23', 480], ['P03', 'Lat Krabang', 410],
  ['P04', 'Eastern Seaboard Rayong', 380], ['P05', 'Pinthong Sriracha', 300], ['P06', 'Navanakorn', 260],
  ['P07', 'Rojana Ayutthaya', 240], ['P08', 'Wellgrow Chachoengsao', 210], ['P09', 'Saraburi', 180],
  ['P10', 'Nakhon Ratchasima', 150], ['P11', 'Khon Kaen', 120], ['P12', 'Chiang Mai', 90]
]
const CAPACITY_KW = PLANTS.reduce((sum, p) => sum + p[2], 0)
const SOLAR_PRICE = 4.2         // per kWh of solar used or sold
const EV_PRICE = 7.5            // per kWh sold at the chargers
const CO2_KG_PER_KWH = 0.5
const CHARGERS = 12
const ESS_KW = 200              // battery charge / discharge power
const LIFETIME_PV_KWH = 9.8e6   // production before this year
const LIFETIME_EV_KWH = 3.1e5

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const r1 = v => Math.round(v * 10) / 10
const r0 = v => Math.round(v)
const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)
// deterministic 0..1 for a key
function noise(key) {
  let t = hash(key) + 0x6d2b79f5
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const parse = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d) }
const hourOf = d => d.getHours() + d.getMinutes() / 60
const hhmm = h => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`
const iso = d => {
  const off = -d.getTimezoneOffset()
  const sign = off >= 0 ? '+' : '-'
  const pad = n => String(Math.floor(Math.abs(n))).padStart(2, '0')
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${sign}${pad(off / 60)}:${pad(off % 60)}`
}

// ── Power at hour h (decimal) of a day, kW ──
const sun = h => { const x = (h - 6.2) / 12; return x > 0 && x < 1 ? Math.sin(Math.PI * x) ** 1.3 : 0 }
const weather = key => 0.7 + 0.3 * noise(`w${key}`)
function productionKw(key, h) {
  const cloud = 1 - (1 - weather(key)) * (0.6 + 0.8 * noise(`c${key}${Math.floor(h * 4)}`))
  return CAPACITY_KW * 0.8 * sun(h) * clamp(cloud, 0.15, 1)
}
function evKw(key, h) {
  const shape = 90 * Math.exp(-((h - 9) ** 2) / 2) + 160 * Math.exp(-((h - 18.5) ** 2) / 3) + 15
  return shape * (0.85 + 0.3 * noise(`e${key}${Math.floor(h)}`))
}
// site load without the chargers: factory hours on weekdays, lunch dip — at midday the plants
// cover the site with some to spare, so there is energy for the battery and for the grid
function loadKw(key, h) {
  const day = parse(key).getDay()
  const work = h >= 8 && h < 17.5 ? (h >= 12 && h < 13 ? 0.6 : 1) : 0
  return 800 + (day === 0 || day === 6 ? 500 : 1500) * work * (0.9 + 0.2 * noise(`l${key}${Math.floor(h * 4)}`))
}
// battery on a schedule: charges from solar through the middle of the day, discharges into the
// evening peak
function battery(key, h) {
  if (h >= 9 && h < 15) return { charge: ESS_KW * (0.55 + 0.25 * noise(`b${key}${Math.floor(h * 4)}`)), discharge: 0 }
  if (h >= 17.5 && h < 21.5) return { charge: 0, discharge: ESS_KW * 0.9 }
  return { charge: 0, discharge: 0 }
}
function flowsAt(key, h) {
  const pv = productionKw(key, h)
  const load = loadKw(key, h)
  const ev = evKw(key, h)
  const ess = battery(key, h)
  const net = load + ev + ess.charge - pv - ess.discharge
  return { pv, load, ev, essCharge: ess.charge, essDischarge: ess.discharge, gridImport: Math.max(0, net), gridExport: Math.max(0, -net) }
}

// ── Energy over a day (up to hour `until`), kWh, integrated in 15-minute steps ──
const dayCache = new Map()
function dayEnergy(key, until = 24) {
  const full = until >= 24
  if (full && dayCache.has(key)) return dayCache.get(key)
  const sum = { pv: 0, load: 0, ev: 0, essCharge: 0, essDischarge: 0, gridImport: 0, gridExport: 0 }
  for (let i = 0; i < Math.floor(until * 4); i++) {
    const f = flowsAt(key, i / 4 + 0.125)
    for (const k in sum) sum[k] += f[k] / 4
  }
  if (full) dayCache.set(key, sum)
  return sum
}
// days of a period that have happened, today counted up to now
function daysOf(month) {
  const today = dayKey(now())
  const list = []
  for (let d = 1; d <= daysInMonth(month); d++) {
    const key = `${month}-${String(d).padStart(2, '0')}`
    if (key > today) break
    list.push({ key, e: dayEnergy(key, key === today ? hourOf(now()) : 24) })
  }
  return list
}
const monthEnergy = month => daysOf(month).reduce((s, { e }) =>
  ({ pv: s.pv + e.pv, ev: s.ev + e.ev, gridExport: s.gridExport + e.gridExport }), { pv: 0, ev: 0, gridExport: 0 })
function yearEnergy(year) {
  const cur = monthKey(now())
  const sum = { pv: 0, ev: 0, gridExport: 0 }
  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${String(m).padStart(2, '0')}`
    if (key > cur) break
    const e = monthEnergy(key)
    for (const k in sum) sum[k] += e[k]
  }
  return sum
}

// ── Endpoints ──
function overview() {
  const t = now()
  const today = dayKey(t)
  const h = hourOf(t)
  const day = dayEnergy(today, h)
  const month = monthEnergy(monthKey(t))
  const year = yearEnergy(t.getFullYear())
  // previous month up to the same day and time: its whole days before today's date, plus that
  // date up to the current hour
  const prevMonth = shiftMonth(monthKey(t), -1)
  const prevDays = Math.min(t.getDate(), daysInMonth(prevMonth))
  const money = e => e.pv * SOLAR_PRICE + e.ev * EV_PRICE
  const prev = daysOf(prevMonth).slice(0, prevDays - 1).reduce((s, { e }) => s + money(e), 0) +
    money(dayEnergy(`${prevMonth}-${String(prevDays).padStart(2, '0')}`, hourOf(t)))
  const totalPv = LIFETIME_PV_KWH + year.pv
  return {
    updatedAt: iso(t),
    solar: { todayKwh: r1(day.pv), monthKwh: r1(month.pv), yearKwh: r1(year.pv), totalKwh: r1(totalPv), capacityKwp: CAPACITY_KW },
    grid: { exportYearKwh: r1(year.gridExport) },
    ev: {
      todayKwh: r1(day.ev), monthKwh: r1(month.ev), totalKwh: r1(LIFETIME_EV_KWH + year.ev),
      sessionsToday: r0(day.ev / 14),
      chargersInUse: clamp(r0(evKw(today, h) / 22), 0, CHARGERS),
      chargersTotal: CHARGERS
    },
    plants: { online: PLANTS.length - 1, total: PLANTS.length },
    revenue: {
      today: { solar: r0(day.pv * SOLAR_PRICE), ev: r0(day.ev * EV_PRICE) },
      month: { solar: r0(month.pv * SOLAR_PRICE), ev: r0(month.ev * EV_PRICE) },
      previousMonthToDate: r0(prev)
    },
    carbon: {
      todayKg: r1(day.pv * CO2_KG_PER_KWH),
      yearTon: r1((year.pv * CO2_KG_PER_KWH) / 1000),
      totalTon: r1((totalPv * CO2_KG_PER_KWH) / 1000)
    }
  }
}

function live() {
  const t = now()
  const today = dayKey(t)
  const h = hourOf(t)
  const f = flowsAt(today, h)
  const e = dayEnergy(today, h)
  const soc = h < 9 ? 35 : h < 15 ? 35 + (h - 9) * 9 : h < 17.5 ? 89 : h < 21.5 ? 89 - (h - 17.5) * 13 : 37
  return {
    updatedAt: iso(t),
    pvKw: r1(f.pv),
    loadKw: r1(f.load),
    evKw: r1(f.ev),
    gridImportKw: r1(f.gridImport),
    gridExportKw: r1(f.gridExport),
    essChargeKw: r1(f.essCharge),
    essDischargeKw: r1(f.essDischarge),
    essSocPct: r0(soc),
    today: {
      pvKwh: r1(e.pv), loadKwh: r1(e.load), evKwh: r1(e.ev),
      gridImportKwh: r1(e.gridImport), gridExportKwh: r1(e.gridExport),
      essChargeKwh: r1(e.essCharge), essDischargeKwh: r1(e.essDischarge)
    }
  }
}

function powerCurve({ date }) {
  const t = now()
  const today = dayKey(t)
  const until = date > today ? 0 : date === today ? hourOf(t) : 24
  const points = []
  for (let i = 0; i * 0.25 <= until && i < 96; i++) {
    const h = i * 0.25
    const f = flowsAt(date, h)
    points.push({ time: hhmm(h), productionKw: r1(f.pv), consumptionKw: r1(f.load + f.ev) })
  }
  const e = dayEnergy(date, until)
  return {
    date,
    intervalMin: 15,
    totals: { productionKwh: r1(e.pv), consumptionKwh: r1(e.load + e.ev) },
    points
  }
}

// Every plant's part of a period's production: its share follows its size and its own
// performance in that period. Largest first.
function byPlant(period, totalKwh) {
  const scores = PLANTS.map(([id, name, kwp]) => ({ id, name, kwp, score: kwp * (0.82 + 0.3 * noise(`p${id}${period}${dayKey(now())}`)) }))
  const sum = scores.reduce((s, p) => s + p.score, 0)
  return scores
    .map(p => ({ id: p.id, name: p.name, productionKwh: r1((totalKwh * p.score) / sum), capacityKwp: p.kwp }))
    .sort((a, b) => b.productionKwh - a.productionKwh)
}

function production() {
  const t = now()
  const today = dayKey(t)
  // the last 30 whole days, for the daily average and the best day (always 30 to go on, even on
  // the 1st of a month)
  const last30 = Array.from({ length: 30 }, (_, i) => {
    const key = dayKey(new Date(t.getFullYear(), t.getMonth(), t.getDate() - 1 - i))
    return { key, e: dayEnergy(key) }
  })
  const best = last30.reduce((b, d) => (!b || d.e.pv > b.e.pv ? d : b), null)
  const todayKwh = dayEnergy(today, hourOf(t)).pv
  const monthKwh = monthEnergy(monthKey(t)).pv
  const plant = list => list.map(({ id, name, productionKwh }) => ({ id, name, productionKwh }))
  return {
    updatedAt: iso(t),
    todayKwh: r1(todayKwh),
    yesterdayKwh: r1(dayEnergy(dayKey(new Date(t.getFullYear(), t.getMonth(), t.getDate() - 1))).pv),
    monthKwh: r1(monthKwh),
    lastMonthKwh: r1(daysOf(shiftMonth(monthKey(t), -1)).reduce((s, { e }) => s + e.pv, 0)),
    yearKwh: r1(yearEnergy(t.getFullYear()).pv),
    avgDayKwh: r1(last30.reduce((s, { e }) => s + e.pv, 0) / last30.length),
    bestDay: { date: best.key, productionKwh: r1(best.e.pv) },
    byPlant: { today: plant(byPlant('day', todayKwh)), month: plant(byPlant('month', monthKwh)) }
  }
}

function monthlyRevenue({ months = 12 }) {
  const cur = monthKey(now())
  const list = []
  for (let i = Number(months) - 1; i >= 0; i--) {
    const key = shiftMonth(cur, -i)
    const e = monthEnergy(key)
    list.push({ month: key, solar: r0(e.pv * SOLAR_PRICE), ev: r0(e.ev * EV_PRICE) })
  }
  return { currency: 'THB', months: list }
}

function plantRanking({ period, limit = 10 }) {
  const t = now()
  const total = {
    day: () => dayEnergy(dayKey(t), hourOf(t)).pv,
    month: () => monthEnergy(monthKey(t)).pv,
    year: () => yearEnergy(t.getFullYear()).pv,
    total: () => LIFETIME_PV_KWH + yearEnergy(t.getFullYear()).pv
  }[period]()
  return { period, plants: byPlant(period, total).slice(0, Number(limit)) }
}

const ENDPOINTS = {
  overview, live, production,
  'power-curve': powerCurve,
  'monthly-revenue': monthlyRevenue,
  'plant-ranking': plantRanking
}

// Answers like the backend would: a copy of the data, after a short network-like delay
export function sample(path, params) {
  const data = JSON.parse(JSON.stringify(ENDPOINTS[path](params)))
  return new Promise(resolve => setTimeout(() => resolve(data), 120))
}
