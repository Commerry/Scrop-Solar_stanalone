import config from '../config'

// The current time. With sample data the dashboard runs from a set moment and the clock keeps
// ticking from there:
// · ?at=2026-11-17T00:10 in the page URL — any moment (midnight, dawn, the 1st of the month …)
// · otherwise config.sampleTime of today (e.g. '13:30'), a moment when every panel has values
// Real data always uses the real clock.
const pad = n => String(n).padStart(2, '0')
const today = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const at = config.apiBase ? null
  : new URLSearchParams(window.location.search).get('at') ||
    (config.sampleTime ? `${today(new Date())}T${config.sampleTime}` : null)
const offset = at && !Number.isNaN(Date.parse(at)) ? Date.parse(at) - Date.now() : 0

export const now = () => new Date(Date.now() + offset)
