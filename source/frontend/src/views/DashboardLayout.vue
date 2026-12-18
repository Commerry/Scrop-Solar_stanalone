<template>
  <div class="dashboard-layout" :class="[`is-${mode}`, { 'is-scaled': layoutStyle, 'is-compact': screen.compact }]" :style="layoutStyle">
    <!-- Header bar: Logo only + curved wave lines from center + icons -->
    <header class="dashboard-header">
      <!-- Arch wave curves: from left/right edges peaking at center logo -->
      <svg class="header-curves" viewBox="0 0 1440 55" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <!-- Arch line 1: bright, close to logo -->
        <path d="M 0,46 Q 360,4 720,6 Q 1080,4 1440,46"
              stroke="rgba(0,210,255,0.75)" stroke-width="1.8" fill="none" stroke-linecap="round"/>
        <!-- Arch line 2: slightly wider, lower opacity -->
        <path d="M 0,50 Q 360,14 720,16 Q 1080,14 1440,50"
              stroke="rgba(0,200,255,0.40)" stroke-width="1.2" fill="none" stroke-linecap="round"/>
        <!-- Arch line 3: widest, very subtle fill glow -->
        <path d="M 0,54 Q 360,24 720,26 Q 1080,24 1440,54"
              stroke="rgba(0,180,255,0.18)" stroke-width="1" fill="none" stroke-linecap="round"/>
        <!-- Center glow under logo -->
        <radialGradient id="logoGlow" cx="50%" cy="0%" r="30%">
          <stop offset="0%" stop-color="rgba(0,200,255,0.18)"/>
          <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
        </radialGradient>
        <rect x="0" y="0" width="1440" height="55" fill="url(#logoGlow)"/>
      </svg>

      <!-- Shown only while the data is not live: sample data, or the backend not answering -->
      <div v-if="dataState" class="data-status" :class="dataState.tone" :title="dataState.hint">
        <i></i><span class="ds-text">{{ dataState.text }}</span>
      </div>

      <!-- Logo centered in header bar -->
      <div class="logo-center">
        <span class="logo-deco">\\\ </span>
        <span class="logo-text">{{ title }}</span>
        <span class="logo-deco"> ///</span>
      </div>

      <!-- Icons pinned top-right -->
      <div class="header-icons">
        <button class="icon-btn" type="button" title="Home" aria-label="Home">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
          </svg>
        </button>
        <button class="icon-btn" type="button" title="Info" aria-label="Info">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="12"/>
            <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
        </button>
      </div>
    </header>

    <!-- Main Content Grid -->
    <div class="main-grid">
      <!-- Left Column -->
      <div class="grid-left">
        <div class="card-wrapper small">
          <ProjectBasicInfo />
        </div>
        <div class="card-wrapper medium">
          <ElectricityUsageAnalysis />
        </div>
        <div class="card-wrapper medium">
          <RenewableSocialBenefits />
        </div>
      </div>

      <!-- Center Column -->
      <div class="grid-center">
        <div class="card-wrapper central">
          <CentralVisualization3D />
        </div>
      </div>

      <!-- Right Column -->
      <div class="grid-right">
        <div class="card-wrapper">
          <OperatingPowerCurve />
        </div>
        <div class="card-wrapper">
          <SevenDaysCostComparison />
        </div>
        <div class="card-wrapper">
          <EnergyConsumptionRanking />
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import ProjectBasicInfo from '../components/ProjectBasicInfo.vue'
import OperatingPowerCurve from '../components/OperatingPowerCurve.vue'
import ElectricityUsageAnalysis from '../components/ElectricityUsageAnalysis.vue'
import RenewableSocialBenefits from '../components/RenewableSocialBenefits.vue'
import CentralVisualization3D from '../components/CentralVisualization3D.vue'
import SevenDaysCostComparison from '../components/SevenDaysCostComparison.vue'
import EnergyConsumptionRanking from '../components/EnergyConsumptionRanking.vue'
import config from '../config'
import { status, watchLink } from '../api'

// config.layout picks how the dashboard meets the screen.
// 'fixed' (default): the DESIGN_W × DESIGN_H canvas on every screen, scaled as one piece to fit
// and centred (letterboxed when the screen isn't 16:9) — every screen shows the same picture.
// 'responsive': two layouts —
// · canvas — landscape screens big enough to read a scaled design (desktops, laptops, wall
//   displays, TVs, tablets in landscape). The dashboard is laid out on a design canvas and
//   scaled as one piece. The design size is DESIGN_W × DESIGN_H, laid out smaller (down to
//   DESIGN_MIN of it) on screens with fewer real pixels, so its text keeps more of its size.
//   Real pixels, not CSS pixels: a 1920×1080 monitor at 125 % OS scaling (1536×864 CSS px)
//   still gets the full 1920×1080 layout. The canvas takes the screen's shape (wider screens
//   give the centre more width) within ASPECT_MIN..ASPECT_MAX; beyond that it letterboxes.
// · flow — portrait or small screens (phones, tablets in portrait, portrait kiosks). Panels keep
//   their real pixel size and stack: the centre scene first, then the side panels in a grid
//   that has as many columns as fit. The page scrolls. Screens wider than FLOW_W (big portrait
//   kiosks) lay it out FLOW_W wide and scale it up to fill the width.
const DESIGN_W = 1920
const DESIGN_H = 1080
const DESIGN_MIN = 1600 / 1920
const ASPECT_MIN = 4 / 3
const ASPECT_MAX = 64 / 27        // 21:9
const MIN_SCALE = 0.7             // a smaller canvas would make its text too small to read
const FLOW_ASPECT = 1.2           // screens narrower than this (width / height) use the flow layout
const FLOW_W = 1080
// Phones and short landscape screens: the centre scene goes compact (details listed under it)
const COMPACT_W = 600
const COMPACT_H = 500

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

// ?layout=fixed or ?layout=responsive in the page URL overrides config.layout for that screen
const LAYOUT = (() => {
  const asked = new URLSearchParams(window.location.search).get('layout')
  return asked === 'fixed' || asked === 'responsive' ? asked : config.layout
})()

export default {
  name: 'DashboardLayout',
  components: {
    ProjectBasicInfo,
    OperatingPowerCurve,
    ElectricityUsageAnalysis,
    RenewableSocialBenefits,
    CentralVisualization3D,
    SevenDaysCostComparison,
    EnergyConsumptionRanking
  },
  // Layout scale and pixel density, for components that draw to <canvas> and need a backing store
  // at on-screen resolution
  provide() {
    return { screen: this.screen }
  },
  data() {
    return {
      screen: { scale: 1, dpr: window.devicePixelRatio || 1, compact: false },
      mode: 'canvas',
      layoutStyle: null,
      title: config.title
    }
  },
  computed: {
    // Marks data that isn't live, so sample or stale numbers are never taken for real readings
    dataState() {
      if (!config.showDataStatus) return null
      if (status.sample) return { tone: 'sample', text: 'SAMPLE DATA', hint: 'No backend set (VITE_API_BASE) — showing generated data' }
      const day = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase()
      const when = d => {
        if (!d || isNaN(d)) return ''
        const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
        return ` · last ${d.toDateString() === new Date().toDateString() ? time : `${day(d)} ${time}`}`
      }
      const renew = 'make a new one on the device: sudo bash /opt/solar-dashboard/renew-token.sh'
      if (!status.online) return { tone: 'offline', text: `OFFLINE${when(status.updatedAt)}`, hint: 'The backend is not answering; showing the last data received' }
      const last = when(status.lastOk || status.updatedAt)
      if (status.reason === 'token') return { tone: 'offline', text: `TOKEN EXPIRED${last}`, hint: `SCORP rejects the API token (expired or revoked): ${renew}. Showing the last data received` }
      if (status.reason === 'unreachable') return { tone: 'offline', text: `NO LINK TO SCORP${last}`, hint: 'The device cannot reach the SCORP API (internet down, or SCORP is); showing the last data received' }
      if (status.reason === 'scorp') return { tone: 'offline', text: `SCORP ERROR${last}`, hint: 'SCORP answers with errors; showing the last data received' }
      // warn two weeks before the token runs out, so it is renewed before the data stops
      const exp = status.tokenExpiresAt
      if (exp && !isNaN(exp) && exp - Date.now() < 14 * 86400000) {
        return { tone: 'sample', text: `TOKEN EXPIRES ${day(exp)}`, hint: `The SCORP API token runs out on ${exp.toLocaleString('en-GB')}: ${renew}` }
      }
      return null
    }
  },
  created() {
    this.fitCanvas()
  },
  mounted() {
    window.addEventListener('resize', this.fitCanvas)
    this.watchDpr()
    window.addEventListener('pointermove', this.showPointer, { passive: true })
    this.showPointer()
    this.stopLinkWatch = watchLink()
  },
  beforeUnmount() {
    this.stopLinkWatch()
    window.removeEventListener('resize', this.fitCanvas)
    this.dprQuery.removeEventListener('change', this.onDprChange)
    window.removeEventListener('pointermove', this.showPointer)
    clearTimeout(this.pointerTimer)
  },
  methods: {
    // The mouse pointer hides after a few seconds without moving, so a wall screen shows none;
    // moving the mouse brings it back
    showPointer() {
      document.documentElement.classList.remove('pointer-idle')
      clearTimeout(this.pointerTimer)
      this.pointerTimer = setTimeout(() => document.documentElement.classList.add('pointer-idle'), 3000)
    },
    fitCanvas() {
      const vw = window.innerWidth
      const vh = window.innerHeight
      this.screen.dpr = window.devicePixelRatio || 1
      // Fixed frame: the same 1920×1080 picture on every screen, only bigger or smaller
      if (LAYOUT === 'fixed') {
        this.showCanvas(vw, vh, DESIGN_W, DESIGN_H)
        return
      }
      const k = clamp(Math.min((vw * this.screen.dpr) / DESIGN_W, (vh * this.screen.dpr) / DESIGN_H), DESIGN_MIN, 1)
      const aspect = clamp(vw / vh, ASPECT_MIN, ASPECT_MAX)
      const w = Math.max(DESIGN_W * k, DESIGN_H * k * aspect)
      const h = w / aspect
      if (vw / vh >= FLOW_ASPECT && Math.min(vw / w, vh / h) >= MIN_SCALE) {
        this.showCanvas(vw, vh, w, h)
        return
      }
      this.mode = 'flow'
      const fs = Math.max(1, vw / FLOW_W)
      this.screen.scale = fs
      this.screen.compact = vw / fs <= COMPACT_W || vh / fs <= COMPACT_H
      this.layoutStyle = fs > 1
        ? { width: `${FLOW_W}px`, height: `${vh / fs}px`, transform: `scale(${fs})` }
        : null
    },
    // Lay the dashboard out on a w × h canvas, scaled to fit the window and centred
    showCanvas(vw, vh, w, h) {
      const s = Math.min(vw / w, vh / h)
      this.mode = 'canvas'
      this.screen.scale = s
      this.screen.compact = false
      this.layoutStyle = {
        width: `${w}px`,
        height: `${h}px`,
        left: `${(vw - w * s) / 2}px`,
        top: `${(vh - h * s) / 2}px`,
        transform: `scale(${s})`
      }
    },
    // Moving the window to a screen with another pixel density fires no resize
    watchDpr() {
      this.dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`)
      this.dprQuery.addEventListener('change', this.onDprChange)
    },
    onDprChange() {
      this.dprQuery.removeEventListener('change', this.onDprChange)
      this.fitCanvas()
      this.watchDpr()
    }
  }
}
</script>

<style scoped>
.dashboard-layout {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, #001429 0%, #000a14 100%);
  overflow: hidden;
  /* flow rules size things against the layout (cqw / cqh), which is scaled on big screens */
  container: dash / size;
}

/* Canvas, or a flow layout scaled up: laid out at design size and scaled to the window
   (size set inline) */
.dashboard-layout.is-scaled {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: 0 0;
}

/* Header bar: Logo + wave curves only */
.dashboard-header {
  height: 58px;
  background: linear-gradient(180deg, 
    rgba(0, 12, 30, 1) 0%, 
    rgba(0, 22, 50, 0.97) 60%,
    rgba(0, 30, 65, 0.95) 100%
  );
  border-bottom: 1.5px solid rgba(0, 160, 255, 0.3);
  box-shadow: 0 2px 20px rgba(0, 150, 255, 0.15), 0 0 0 0;
  padding: 0 16px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
}

/* SVG curves overlay */
.header-curves {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  pointer-events: none;
}

/* Logo centered */
.logo-center {
  display: flex;
  align-items: center;
  gap: 6px;
  z-index: 1;
  position: relative;
}

.logo-text {
  font-size: 30px;
  font-weight: 800;
  background: linear-gradient(90deg, #40e0ff 0%, #a0ffff 35%, #00ffcc 55%, #40e0ff 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  letter-spacing: 5px;
  filter: drop-shadow(0 0 10px rgba(0, 220, 255, 0.9));
  background-size: 200% auto;
  animation: shine-logo 5s linear infinite;
  font-style: italic;
}

@keyframes shine-logo {
  0% { background-position: 0% center; }
  100% { background-position: 200% center; }
}

.logo-deco {
  font-size: 22px;
  font-weight: 400;
  color: rgba(0, 210, 255, 0.6);
  letter-spacing: -1px;
  font-style: normal;
}

/* Data status, pinned left, shown only when not live: amber sample data · red offline */
.data-status {
  position: absolute;
  left: 16px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 3px 9px;
  border-radius: 12px;
  border: 1px solid rgba(var(--s), 0.45);
  background: rgba(var(--s), 0.1);
  color: rgb(var(--s));
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1px;
  white-space: nowrap;
}

.data-status.sample { --s: 255, 194, 46; }
.data-status.offline { --s: 255, 90, 90; }

.data-status i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgb(var(--s));
  box-shadow: 0 0 8px rgb(var(--s));
}

/* Icons pinned to top-right of header */
.header-icons {
  position: absolute;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  gap: 8px;
  z-index: 2;
}

.icon-btn {
  width: 32px;
  height: 32px;
  background: rgba(0, 180, 255, 0.15);
  border: 1px solid rgba(0, 180, 255, 0.4);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.3s ease;
  padding: 0;
}

.icon-btn svg {
  width: 16px;
  height: 16px;
  color: #00d4ff;
}

.icon-btn:hover {
  background: rgba(0, 200, 255, 0.25);
  border-color: rgba(0, 200, 255, 0.6);
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 200, 255, 0.4);
}

/* Main Grid - Responsive Layout */
.main-grid {
  flex: 1;
  display: grid;
  /* side panels keep one design width; the centre takes whatever the screen shape adds */
  grid-template-columns: 400px 1fr 400px;
  gap: 5px;
  padding: 5px;
  overflow: hidden;
  min-height: 0;
}

.grid-left,
.grid-center,
.grid-right {
  display: flex;
  flex-direction: column;
  gap: 5px;
  overflow: hidden;
  min-height: 0;
  height: 100%;
}

/* Card Wrappers */
.card-wrapper {
  flex-shrink: 1;
  overflow: hidden;
  animation: fadeInUp 0.6s ease-out both;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Left Column - proportional flex heights */
.grid-left .card-wrapper.small {
  flex: 2.4;
  animation-delay: 0.1s;
}

/* Usage analysis gets the most height — its donuts are the only flexible part of the card */
.grid-left .card-wrapper.medium:nth-child(2) {
  flex: 3.1;
  animation-delay: 0.2s;
}

.grid-left .card-wrapper.medium:nth-child(3) {
  flex: 2.6;
  animation-delay: 0.3s;
}

/* Center Column - visualization fills the full height */
.grid-center .card-wrapper.central {
  flex: 1;
  animation-delay: 0.15s;
}

/* Right Column - proportional flex */
.grid-right .card-wrapper:nth-child(1) {
  flex: 2.6;
  animation-delay: 0.2s;
}

.grid-right .card-wrapper:nth-child(2) {
  flex: 2.6;
  animation-delay: 0.3s;
}

.grid-right .card-wrapper:nth-child(3) {
  flex: 3.2;
  animation-delay: 0.4s;
}

/* ── Flow layout (portrait / small screens) ──
   The page scrolls; the centre scene comes first at full width, then the side panels fill a
   grid with as many ~340px columns as fit (one on phones, two or three on tablets) */
.dashboard-layout.is-flow {
  overflow-x: hidden;
  overflow-y: auto;
}

.is-flow .dashboard-header {
  height: 48px;
  padding: 0 10px;
}

/* the company's full name stays clear of the status tag and the icons on narrow screens */
.is-flow .logo-text {
  font-size: clamp(11px, 3.2cqw, 30px);
  letter-spacing: 0.1em;
  white-space: nowrap;
}

.is-flow .main-grid {
  flex: none;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  overflow: visible;
}

/* the column wrappers step aside, so their panels become items of the main grid */
.is-flow .grid-left,
.is-flow .grid-right {
  display: contents;
}

/* scene height grows with the width (plus room for its stat boxes) but stays within one screen */
.is-flow .grid-center {
  grid-column: 1 / -1;
  order: -1;
  height: clamp(520px, calc(70cqw + 170px), calc(100cqh - 60px));
}

@container dash (orientation: landscape) {
  .is-flow .grid-center {
    height: clamp(460px, calc(70cqw + 170px), calc(100cqh - 60px));
  }
}

/* compact scene (phones, short screens) sizes itself, with its details listed under it */
.is-flow.is-compact .grid-center {
  height: auto;
}

.is-flow .grid-left .card-wrapper,
.is-flow .grid-right .card-wrapper {
  height: 340px;
}

@container dash (max-width: 600px) {
  .is-flow .logo-deco,
  .is-flow .ds-text {
    display: none;
  }

  .is-flow .data-status {
    left: 10px;
    padding: 5px;
  }

  .is-flow .icon-btn {
    width: 28px;
    height: 28px;
  }

  .is-flow .icon-btn svg {
    width: 14px;
    height: 14px;
  }
}
</style>
