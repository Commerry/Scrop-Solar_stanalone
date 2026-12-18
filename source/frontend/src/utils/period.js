// Calendar periods as local-date keys: day 'YYYY-MM-DD', month 'YYYY-MM'

const pad = n => String(n).padStart(2, '0')
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const monthKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`

const parse = key => {
  const [y, m = 1, d = 1] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const shiftDay = (key, n) => { const d = parse(key); d.setDate(d.getDate() + n); return dayKey(d) }
export const shiftMonth =(key, n) => { const d = parse(key); return monthKey(new Date(d.getFullYear(), d.getMonth() + n, 1)) }
export const daysInMonth = key => { const d = parse(key); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() }
