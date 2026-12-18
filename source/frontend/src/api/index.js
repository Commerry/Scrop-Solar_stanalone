import { reactive } from 'vue'
import config from '../config'
import { sample } from './sample'

// Where the data stands, for the header: sample data, or the backend and when it last answered.
// reason: why SCORP isn't answering the backend ('token', 'unreachable', 'scorp'), null while it
// is; lastOk: when it last did; tokenExpiresAt: when the backend's SCORP token runs out (if set)
export const status = reactive({
  sample: !config.apiBase,
  online: true,
  updatedAt: null,
  reason: null,
  lastOk: null,
  tokenExpiresAt: null
})

const TIMEOUT_MS = 30000

// What the backend doesn't measure yet is filled from the simulation (sample.js), field by field,
// so every panel has something to show. Only these fields, and only while the backend leaves them
// out or sends null: real values are used as they come. The filled fields are listed in the
// answer's `simulated` (see isSimulated); panels mark them SIM and keep them out of totals.
// 'list.field' fills that field into the list's items (matched by time / month). In the monthly
// list a series the backend has for some months only is filled in the other months, scaled to the
// real ones, and those months list it in their own `simulated`.
const SIMULATED = {
  overview: ['ev', 'revenue.today.ev', 'revenue.month.ev'],
  live: ['pvKw', 'loadKw', 'evKw', 'gridImportKw', 'gridExportKw', 'essChargeKw', 'essDischargeKw',
    'essSocPct', 'today.loadKwh', 'today.evKwh', 'today.gridImportKwh', 'today.gridExportKwh',
    'today.essChargeKwh', 'today.essDischargeKwh'],
  'power-curve': ['points.consumptionKw', 'totals.consumptionKwh'],
  'monthly-revenue': ['months.solar', 'months.ev']
}

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const valueAt = (obj, keys) => keys.reduce((o, k) => (o == null ? undefined : o[k]), obj)
function setAt(obj, keys, value) {
  const parent = keys.slice(0, -1).reduce((o, k) => (isObject(o[k]) ? o[k] : (o[k] = {})), obj)
  parent[keys[keys.length - 1]] = value
}

function withSimulation(path, real, sim) {
  const filled = []
  for (const field of SIMULATED[path] || []) {
    const keys = field.split('.')
    const list = real[keys[0]]
    if (Array.isArray(list) && keys.length === 2) {
      const key = keys[1]
      const known = list.filter(item => item[key] != null)
      if (path === 'power-curve') {
        if (known.length) continue
        // the simulated readings join the real ones; the chart averages each series per hour
        real.points = [...list, ...sim.points.map(p => ({ time: p.time, [key]: p[key] }))]
          .sort((a, b) => a.time.localeCompare(b.time))
        filled.push(field)
        continue
      }
      const byMonth = Object.fromEntries(sim[keys[0]].map(m => [m.month, m[key]]))
      const gaps = list.filter(item => item[key] == null && byMonth[item.month] != null)
      if (!gaps.length) continue
      // the months the backend has set the scale, so the simulated bars sit among the real ones
      const pairs = known.filter(item => byMonth[item.month])
      const scale = pairs.length
        ? pairs.reduce((s, item) => s + item[key], 0) / pairs.reduce((s, item) => s + byMonth[item.month], 0)
        : 1
      gaps.forEach(item => {
        item[key] = Math.round(byMonth[item.month] * scale)
        if (known.length) item.simulated = [...(item.simulated || []), key]
      })
      if (!known.length) filled.push(field)
    } else if (valueAt(real, keys) == null && valueAt(sim, keys) != null) {
      setAt(real, keys, valueAt(sim, keys))
      filled.push(field)
    }
  }
  if (filled.length) real.simulated = [...(real.simulated || []), ...filled]
  return real
}

// Is this value simulated? path as in SIMULATED, e.g. 'ev.todayKwh', 'revenue.today.ev', 'loadKw'
export function isSimulated(data, path) {
  const list = data && data.simulated
  return !!list && list.some(p => path === p || path.startsWith(`${p}.`))
}

async function get(path, params = {}) {
  if (status.sample) {
    status.updatedAt = new Date()
    return sample(path, params)
  }
  const query = new URLSearchParams(params).toString()
  const url = `${config.apiBase.replace(/\/+$/, '')}/${path}${query ? `?${query}` : ''}`
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  let answered = false
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
    if (!res.ok) {
      // the backend is up but SCORP didn't answer it: the backend says why
      const body = await res.json().catch(() => null)
      if (body && body.reason) {
        answered = true
        status.online = true
        if (body.reason !== 'error') status.reason = body.reason
      }
      throw new Error(`${res.status} ${res.statusText} — ${url}`)
    }
    const data = await res.json()
    status.online = true
    if (path !== 'health') status.updatedAt = new Date()
    return SIMULATED[path] ? withSimulation(path, data, await sample(path, params)) : data
  } catch (err) {
    if (!answered) status.online = false
    throw err
  } finally {
    clearTimeout(timer)
  }
}

// Asks the backend every minute how its link to SCORP stands (it answers without asking SCORP),
// so the header can say why data is stale and warn before the token runs out. Returns a stop.
export function watchLink(everyMs = 60000) {
  if (status.sample) return () => {}
  const check = () => get('health').then(h => {
    const link = h.scorp || {}
    status.reason = link.reason || null
    status.lastOk = link.lastOk ? new Date(link.lastOk) : null
    status.tokenExpiresAt = h.tokenExpiresAt ? new Date(h.tokenExpiresAt) : null
  }).catch(() => {})
  check()
  const timer = setInterval(check, everyMs)
  return () => clearInterval(timer)
}

// One call per endpoint; the response shapes are described in frontend/API.md
export const api = {
  overview: () => get('overview'),
  live: () => get('live'),
  production: () => get('production'),
  powerCurve: date => get('power-curve', { date }),                // date 'YYYY-MM-DD'
  monthlyRevenue: (months = 12) => get('monthly-revenue', { months }),
  plantRanking: (period, limit = 10) => get('plant-ranking', { period, limit })   // day | month | year | total
}
