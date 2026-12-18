// Dashboard settings: branding, money, data source and refresh intervals.

export default {
  title: 'SMART SOLAR CORPORATION', // header title (the company's full name; S-CORP for short)
  brand: 'BNV',                     // name on the BNV emblem (components/BrandPanel.vue — not on screen now)
  // Logo in the hologram at the centre of the scene: put the file at frontend/public/logo.png
  // (a square PNG with a transparent background reads best); until then the hub shows "LOGO"
  logo: `${import.meta.env.BASE_URL}logo.png`,
  currency: { code: 'THB', symbol: '฿' },
  // Renewable social benefits: what a kWh of solar is worth, for the panel's equivalents
  benefits: {
    coalKgPerKwh: 0.305,      // standard coal a kWh of solar saves
    treeKgCo2PerYear: 22,     // CO₂ one tree takes up in a year (trees planted = CO₂ saved ÷ this)
    certificateMwh: 1         // MWh per green certificate (I-REC: 1 MWh)
  },
  // 'fixed' — one 1920×1080 frame on every screen, scaled up or down as a whole (letterboxed when
  //   the screen isn't 16:9), so every screen shows exactly the same picture
  // 'responsive' — the layout adapts to the screen: wider screens widen the centre, small screens
  //   get a smaller design, portrait screens and phones stack the panels and scroll
  // A screen can pick the other one with ?layout=responsive / ?layout=fixed in its URL.
  layout: 'fixed',
  // Tag in the header while the data isn't live (SAMPLE DATA / OFFLINE); turn off for recordings
  showDataStatus: true,
  // Chart animation, in seconds (0 = off):
  // replay — each chart plays its opening animation again this often (lines draw in, bars grow,
  //   donuts sweep round), one panel after another
  // highlight — the monthly revenue chart steps its tooltip through the months, the ranking
  //   through the plants, and each donut lifts its slices in turn, this long per step
  // tabs — the plant ranking moves on to its next period (today, month, year, total) this often,
  //   so an unattended screen shows them all
  animation: { replay: 20, highlight: 3, tabs: 15 },

  // Backend base URL, e.g. https://ems.example.com/api/dashboard — set VITE_API_BASE in
  // frontend/.env. Without it the dashboard runs on generated sample data (marked in the header).
  apiBase: import.meta.env.VITE_API_BASE || '',
  // With sample data: the time of day the dashboard shows, whenever it is opened — 13:30 has every
  // panel filled (solar running, battery charging, today's totals and revenue). null = the real time.
  sampleTime: '13:30',

  // How often each data set reloads, in seconds
  refresh: {
    live: 30,               // power flows in the centre scene
    overview: 60,           // project basic information, revenue, carbon, EV sessions
    production: 300,        // electricity production analysis
    powerCurve: 300,        // operating power curve
    revenue: 1800,          // monthly revenue
    ranking: 300            // plant production ranking
  }
}
