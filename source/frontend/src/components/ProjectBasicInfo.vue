<template>
  <div class="panel project-basic-info">
    <div class="card-header">
      <span class="header-title">Project basic information</span>
    </div>

    <!-- Top Row: ring lamps (today) — value floating in the light beam, name plate under the lamp -->
    <div class="circular-row">
      <div v-for="(r, i) in rings" :key="r.key" class="circular-item" :style="{ '--c': r.rgb }">
        <div class="ring-value" :style="{ color: r.color }">{{ ringText[i].value }}<span class="ring-unit">{{ ringText[i].unit }}</span></div>
        <svg class="ring-svg" viewBox="0 24 100 76">
          <defs>
            <linearGradient :id="`pbi-cone-${r.key}`" x1="0" y1="76" x2="0" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" :stop-color="`rgba(${r.rgb},0.6)`"/>
              <stop offset="100%" :stop-color="`rgba(${r.rgb},0)`"/>
            </linearGradient>
            <radialGradient :id="`pbi-floor-${r.key}`" cx="50%" cy="50%" r="50%">
              <stop offset="0%" :stop-color="`rgba(${r.rgb},0.72)`"/>
              <stop offset="100%" :stop-color="`rgba(${r.rgb},0)`"/>
            </radialGradient>
            <filter :id="`pbi-glow-${r.key}`" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.5" result="b"/>
              <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
          </defs>
          <!-- Light beam rising from the ring, widening upward -->
          <path class="pbi-beam" d="M 7,25 L 39,76 L 61,76 L 93,25 Z" :fill="`url(#pbi-cone-${r.key})`"/>
          <!-- Energy rings and sparks rising out of the lamp (drawn first, so the bowl hides their start) -->
          <ellipse v-for="d in r.lifts" :key="`lift${d}`" class="pbi-lift" cx="50" cy="78" rx="15" ry="4.2"
            fill="none" :stroke="`rgb(${r.light})`" stroke-width="1" vector-effect="non-scaling-stroke"
            :style="{ animationDelay: d }"/>
          <circle v-for="(s, j) in r.sparks" :key="`sp${j}`" class="pbi-spark" :cx="s.x" cy="77" :r="s.r"
            :fill="`rgb(${r.light})`" :style="s.style"/>
          <!-- Floor glow and a ripple spreading from the lamp -->
          <ellipse class="pbi-floor" cx="50" cy="92" rx="28" ry="7.5" :fill="`url(#pbi-floor-${r.key})`"/>
          <ellipse class="pbi-ripple" cx="50" cy="83" rx="28" ry="8.5" fill="none" :stroke="r.color" stroke-width="1.2"
            :style="{ animationDelay: r.rippleDelay }"/>
          <!-- Ring lamp body (dark) -->
          <ellipse cx="50" cy="83" rx="28" ry="8.5" :fill="`rgba(${r.body},0.95)`" :stroke="`rgba(${r.rgb},0.22)`" stroke-width="6"/>
          <!-- Ring neon rim (colored glow) -->
          <ellipse cx="50" cy="83" rx="28" ry="8.5" fill="none" :stroke="r.color" stroke-width="4.5" :filter="`url(#pbi-glow-${r.key})`"/>
          <!-- Dark bowl interior -->
          <ellipse cx="50" cy="81" rx="19" ry="5.5" :fill="`rgba(${r.bowl},0.97)`"/>
          <!-- Front rim highlight (near/bright arc) -->
          <path d="M 23,84 A 27,8 0 0 0 77,84" fill="none" :stroke="`rgba(${r.light},0.7)`" stroke-width="1.6" stroke-linecap="round"/>
          <!-- White-hot spark running around the rim -->
          <ellipse class="pbi-orbit" cx="50" cy="83" rx="28" ry="8.5" pathLength="100" fill="none" stroke="#ffffff"
            stroke-width="2" stroke-linecap="round" stroke-dasharray="12 88" :filter="`url(#pbi-glow-${r.key})`"
            :style="{ animationDelay: r.orbitDelay }"/>
        </svg>
        <div class="ring-label">{{ r.label }}<span v-if="r.key === 'ev' && evSim" class="sim-tag">SIM</span></div>
      </div>
    </div>

    <!-- Bottom Grid: this month and since the start -->
    <div class="info-grid">
      <div class="info-box box-blue">
        <div class="icon-wrapper blue">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="8"/>
            <path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>
            <path d="M8 8l8 8M8 16l8-8"/>
          </svg>
        </div>
        <div class="box-content">
          <div class="box-value">{{ boxes.solarMonth }}</div>
          <div class="box-label">Solar this month</div>
        </div>
      </div>

      <div class="info-box box-green">
        <div class="icon-wrapper green">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="7" width="18" height="12" rx="2"/>
            <line x1="23" y1="11" x2="23" y2="15"/>
            <path d="M8 12h8M12 8v8"/>
          </svg>
        </div>
        <div class="box-content">
          <div class="box-value">{{ boxes.evMonth }}<span v-if="evSim" class="sim-tag">SIM</span></div>
          <div class="box-label">EV charging this month</div>
        </div>
      </div>

      <div class="info-box box-purple">
        <div class="icon-wrapper purple">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="2" y="7" width="20" height="12" rx="2"/>
            <line x1="7" y1="7" x2="7" y2="19"/>
            <line x1="12" y1="7" x2="12" y2="19"/>
            <line x1="17" y1="7" x2="17" y2="19"/>
          </svg>
        </div>
        <div class="box-content">
          <div class="box-value">{{ boxes.solarTotal }}</div>
          <div class="box-label">Solar total</div>
        </div>
      </div>

      <div class="info-box box-cyan">
        <div class="icon-wrapper cyan">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="7" width="18" height="12" rx="2"/>
            <line x1="23" y1="11" x2="23" y2="15"/>
            <path d="M9 14.5a2 2 0 1 0 0-4a2 2 0 0 0 0 4z"/>
          </svg>
        </div>
        <div class="box-content">
          <div class="box-value">{{ boxes.evTotal }}<span v-if="evSim" class="sim-tag">SIM</span></div>
          <div class="box-label">EV charging total</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { usesFeeds } from '../api/feeds'
import { isSimulated } from '../api'
import { energy, joined } from '../utils/format'

// Sparks rising out of each lamp: x · radius · sideways drift · duration · delay (s)
const SPARKS = [
  [46, 1.1, -6, 2.6, 0],
  [53, 0.9, 7, 3.1, 0.7],
  [50, 1.3, -2, 2.2, 1.4],
  [44, 0.8, -10, 3.4, 2.0],
  [56, 1.0, 9, 2.8, 1.0]
]

// Colours are "r,g,b" triplets: rgb — lamp colour · light — highlights · body / bowl — dark lamp parts
const RINGS = [
  { key: 'ev', label: 'EV charging today',
    color: '#00d4ff', rgb: '0,212,255', light: '150,248,255', body: '4,18,44', bowl: '1,10,28' },
  { key: 'solar', label: 'Solar today',
    color: '#ffd000', rgb: '255,208,0', light: '255,235,110', body: '42,28,2', bowl: '22,14,1' },
  { key: 'plants', label: 'Plants online',
    color: '#00ff88', rgb: '0,255,136', light: '120,255,190', body: '3,28,16', bowl: '1,16,8' }
].map((r, i) => ({
  ...r,
  // each lamp runs a little out of step with its neighbours
  lifts: [0, 0.9, 1.8].map(d => `${d + i * 0.3}s`),
  rippleDelay: `${-i * 0.9}s`,
  orbitDelay: `${-i * 1.1}s`,
  sparks: SPARKS.map(([x, rad, dx, dur, delay]) => ({
    x,
    r: rad,
    style: { '--dx': `${dx}px`, animationDuration: `${dur}s`, animationDelay: `${delay + i * 0.45}s` }
  }))
}))

const COUNT_MS = 1600             // numbers count up to each new reading

// All plants together: solar production and the energy the EV chargers delivered — today on the
// lamps, this month and since the start in the boxes below
export default {
  name: 'ProjectBasicInfo',
  mixins: [usesFeeds('overview')],
  data() {
    return {
      rings: Object.freeze(RINGS),
      shown: [0, 0, 0],
      frame: 0
    }
  },
  computed: {
    // EV charging isn't measured yet: its figures come from the simulation
    evSim() {
      return isSimulated(this.overview, 'ev')
    },
    targets() {
      const o = this.overview
      return o ? [o.ev.todayKwh, o.solar.todayKwh, o.plants.online] : null
    },
    ringText() {
      const o = this.overview
      if (!o) return this.rings.map(() => ({ value: '–', unit: '' }))
      return [
        energy(this.shown[0], this.targets[0]),     // unit of the target, so it doesn't flip mid-count
        energy(this.shown[1], this.targets[1]),
        { value: String(Math.round(this.shown[2])), unit: `/${o.plants.total}` }
      ]
    },
    boxes() {
      const o = this.overview
      const q = kwh => (o ? joined(energy(kwh)) : '–')
      return {
        solarMonth: q(o && o.solar.monthKwh),
        evMonth: q(o && o.ev.monthKwh),
        solarTotal: q(o && o.solar.totalKwh),
        evTotal: q(o && o.ev.totalKwh)
      }
    }
  },
  watch: {
    targets(to) {
      if (to) this.countTo(to)
    }
  },
  beforeUnmount() {
    cancelAnimationFrame(this.frame)
  },
  methods: {
    // Count from what is on screen to the new values (from zero the first time)
    countTo(to) {
      cancelAnimationFrame(this.frame)
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.shown = [...to]
        return
      }
      const from = [...this.shown]
      const t0 = performance.now()
      const step = now => {
        const k = Math.min(1, (now - t0) / COUNT_MS)
        const ease = 1 - Math.pow(1 - k, 3)
        this.shown = from.map((f, i) => f + (to[i] - f) * ease)
        if (k < 1) this.frame = requestAnimationFrame(step)
      }
      this.frame = requestAnimationFrame(step)
    }
  }
}
</script>

<style scoped>
/* Circular Indicators Row — shrinks with the card so the info boxes keep their text */
.circular-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  flex: 1 1 auto;
  min-height: 0;
}

.circular-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 0;
  min-width: 0;
}

/* Value + label stay readable HTML; only the lamp graphic shrinks with the card.
   --c is the lamp colour as "r,g,b" (set per item) */
.ring-value {
  font-size: clamp(11px, 5.2cqw, 21px);
  font-weight: 800;
  line-height: 1.1;
  white-space: nowrap;
  text-shadow: 0 0 10px rgba(var(--c), 0.8);
  font-variant-numeric: tabular-nums;
  animation: pbi-float 3.2s ease-in-out infinite;
}
.circular-item:nth-child(2) .ring-value { animation-delay: -1.1s; }
.circular-item:nth-child(3) .ring-value { animation-delay: -2.2s; }
.ring-unit {
  margin-left: 2px;
  font-size: 0.6em;
  font-weight: 700;
  opacity: 0.85;
}

/* Name plate under the lamp: tinted band with a glowing underline */
.ring-label {
  position: relative;
  margin-top: 2px;
  padding: 2px 6px 3px;
  font-size: clamp(8px, 2.8cqw, 11.5px);
  font-weight: 600;
  letter-spacing: 0.3px;
  line-height: 1.2;
  text-align: center;
  color: #e3f1ff;
  /* a long name wraps onto a second line in a narrow panel rather than being cut off */
  max-width: 100%;
  background: linear-gradient(90deg, rgba(var(--c), 0) 0%, rgba(var(--c), 0.2) 50%, rgba(var(--c), 0) 100%);
}
.ring-label::after {
  content: '';
  position: absolute;
  left: 8%;
  right: 8%;
  bottom: 0;
  height: 1px;
  background: linear-gradient(90deg, rgba(var(--c), 0), rgba(var(--c), 0.95), rgba(var(--c), 0));
}

.ring-svg {
  flex: 1 1 0;
  min-height: 0;
  height: 100%;
  width: auto;
  max-width: 100%;
  max-height: 110px;
  aspect-ratio: 100 / 76;
  filter: drop-shadow(0 2px 8px rgba(var(--c), 0.35));
  transition: filter 0.3s;
}

.ring-svg:hover {
  filter: drop-shadow(0 0 16px rgba(var(--c), 0.8));
}

/* ── Lamp animations ── */
@keyframes pbi-float {
  50% { transform: translateY(-3px); }
}
.pbi-beam { animation: pbi-breathe 3.6s ease-in-out infinite; }
.pbi-floor { animation: pbi-breathe 2.8s ease-in-out infinite; }
@keyframes pbi-breathe {
  50% { opacity: 0.6; }
}
/* Rings climb the beam and widen with it */
.pbi-lift {
  transform-box: fill-box;
  transform-origin: center;
  opacity: 0;
  animation: pbi-lift 2.7s ease-out infinite;
}
@keyframes pbi-lift {
  0%   { transform: translateY(0) scale(1); opacity: 0; }
  15%  { opacity: 0.9; }
  100% { transform: translateY(-44px) scale(2.3); opacity: 0; }
}
.pbi-spark {
  opacity: 0;
  animation: pbi-spark 2.8s ease-in infinite;
}
@keyframes pbi-spark {
  0%   { transform: translate(0, 0); opacity: 0; }
  20%  { opacity: 1; }
  100% { transform: translate(var(--dx), -48px); opacity: 0; }
}
.pbi-ripple {
  transform-box: fill-box;
  transform-origin: center;
  opacity: 0;
  animation: pbi-ripple 2.8s ease-out infinite;
}
@keyframes pbi-ripple {
  0%   { transform: scale(1); opacity: 0.8; }
  100% { transform: scale(1.5); opacity: 0; }
}
.pbi-orbit { animation: pbi-orbit 3.2s linear infinite; }
@keyframes pbi-orbit {
  to { stroke-dashoffset: -100; }
}
@media (prefers-reduced-motion: reduce) {
  .ring-value, .pbi-beam, .pbi-floor, .pbi-lift, .pbi-spark, .pbi-ripple, .pbi-orbit { animation: none; }
}

/* Info Grid */
.info-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
  flex-shrink: 0;
}

.info-box {
  background: rgba(0, 20, 40, 0.6);
  border: 1px solid rgba(0, 180, 255, 0.3);
  border-radius: 6px;
  padding: 6px 7px;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  transition: all 0.3s ease;
  overflow: hidden;
  box-shadow: inset 0 0 12px rgba(0, 160, 255, 0.06), 0 0 8px rgba(0, 160, 255, 0.12);
}

.info-box:hover {
  background: rgba(0, 40, 80, 0.75);
  border-color: rgba(0, 180, 255, 0.6);
  transform: translateY(-2px);
  box-shadow: 0 4px 16px rgba(0, 180, 255, 0.35);
}

.box-blue  { border-color: rgba(0,200,255,0.4);   box-shadow: inset 0 0 10px rgba(0,200,255,0.07),  0 0 8px rgba(0,200,255,0.18); }
.box-green { border-color: rgba(0,255,136,0.35);   box-shadow: inset 0 0 10px rgba(0,255,136,0.07),  0 0 8px rgba(0,255,136,0.14); }
.box-purple{ border-color: rgba(170,85,255,0.35);  box-shadow: inset 0 0 10px rgba(170,85,255,0.07), 0 0 8px rgba(170,85,255,0.14); }
.box-cyan  { border-color: rgba(0,255,200,0.35);   box-shadow: inset 0 0 10px rgba(0,255,200,0.07),  0 0 8px rgba(0,255,200,0.14); }

.icon-wrapper {
  width: clamp(22px, 8.5cqw, 34px);
  height: clamp(22px, 8.5cqw, 34px);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 1px solid;
}

.icon-wrapper svg {
  width: 60%;
  height: 60%;
}

.icon-wrapper.blue {
  background: rgba(0, 180, 255, 0.15);
  border-color: rgba(0, 180, 255, 0.4);
  color: #00d4ff;
}

.icon-wrapper.cyan {
  background: rgba(0, 255, 200, 0.15);
  border-color: rgba(0, 255, 200, 0.4);
  color: #00ffcc;
}

.icon-wrapper.green {
  background: rgba(0, 255, 136, 0.15);
  border-color: rgba(0, 255, 136, 0.4);
  color: #00ff88;
}

.icon-wrapper.purple {
  background: rgba(170, 85, 255, 0.15);
  border-color: rgba(170, 85, 255, 0.4);
  color: #aa55ff;
}

.box-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
}

.box-label {
  font-size: clamp(8px, 3cqw, 12px);
  color: rgba(200, 220, 255, 0.6);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.box-value {
  font-size: clamp(10px, 4.4cqw, 17px);
  font-weight: 700;
  color: #fff;
  text-shadow: 0 0 10px rgba(255, 255, 255, 0.5);
  white-space: nowrap;
  line-height: 1.1;
}
</style>
