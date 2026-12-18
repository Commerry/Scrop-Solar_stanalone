import config from '../config'

const fixed = (v, digits) => v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
// a reading the API couldn't give (null) shows as a dash
const missing = v => v == null || Number.isNaN(v)
const DASH = { value: '–', unit: '' }

// Unit for an energy amount: the largest of kWh / MWh / GWh that keeps the number short
export function energyScale(kwh) {
  const a = Math.abs(kwh)
  if (a >= 1e6) return { div: 1e6, unit: 'GWh', digits: 2 }
  if (a >= 1e3) return { div: 1e3, unit: 'MWh', digits: a >= 1e5 ? 1 : 2 }
  return { div: 1, unit: 'kWh', digits: a >= 100 ? 0 : 1 }
}

// { value, unit } for an energy in kWh. unitOf picks the unit from another amount, so a number
// counting up toward a target keeps the target's unit.
export function energy(kwh, unitOf = kwh) {
  if (missing(kwh)) return DASH
  const s = energyScale(missing(unitOf) ? kwh : unitOf)
  return { value: fixed(kwh / s.div, s.digits), unit: s.unit }
}

// { value, unit } for a power in kW
export function power(kw) {
  if (missing(kw)) return DASH
  const a = Math.abs(kw)
  if (a >= 1e3) return { value: fixed(kw / 1e3, 2), unit: 'MW' }
  return { value: fixed(kw, a >= 100 ? 0 : 1), unit: 'kW' }
}

export const joined = q => (q.unit ? `${q.value} ${q.unit}` : q.value)

// Money with the currency symbol; compact shortens to K / M (axis labels, tight spots)
export function money(amount, compact = false) {
  if (missing(amount)) return '–'
  const s = config.currency.symbol
  const a = Math.abs(amount)
  if (compact && a >= 1e6) return `${s}${fixed(amount / 1e6, 2)}M`
  if (compact && a >= 1e4) return `${s}${fixed(amount / 1e3, 1)}K`
  return `${s}${fixed(amount, 0)}`
}

export const percent = (v, digits = 0) => (missing(v) ? '–' : `${v > 0 ? '+' : ''}${fixed(v, digits)}%`)

// Text from the API placed into chart tooltips, which ECharts renders as HTML
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const escapeHtml = s => String(s).replace(/[&<>"']/g, c => HTML_ESCAPES[c])
