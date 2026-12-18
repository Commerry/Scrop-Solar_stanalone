<template>
  <div class="panel electricity-usage-analysis">
    <div class="card-header">
      <span class="header-title">Electricity production analysis</span>
    </div>

    <div class="stats-grid">
      <div class="stat-row">
        <div class="stat-cell">
          <span class="stat-lbl">Annual</span>
          <span class="stat-val yellow">{{ stats.year.value }}<small>{{ stats.year.unit }}</small></span>
        </div>
        <div class="stat-cell">
          <span class="stat-lbl">Monthly</span>
          <span class="stat-val cyan">{{ stats.month.value }}<small>{{ stats.month.unit }}</small></span>
        </div>
      </div>
      <div class="stat-row">
        <div class="stat-cell">
          <span class="stat-lbl">Daily</span>
          <span class="stat-val cyan">{{ stats.today.value }}<small>{{ stats.today.unit }}</small></span>
        </div>
        <div class="stat-cell">
          <span class="stat-lbl">Power<i v-if="powerSim" class="sim-tag">SIM</i></span>
          <span class="stat-val green">{{ stats.power.value }} <small>{{ stats.power.unit }}</small></span>
        </div>
      </div>
    </div>

    <div class="charts-row">
      <div class="chart-col">
        <div class="chart-sub-title">TODAY BY PLANT</div>
        <div class="donut-box"><canvas ref="canvas1" class="donut-canvas"></canvas></div>
        <div class="donut-legend">
          <span v-for="(d, i) in chart1Data" :key="d.label" :class="{ active: hover1 === i }">
            <i :style="{ background: d.gc[0] }"></i><b :style="{ color: d.gc[0] }">{{ share(chart1Data, d) }}%</b> <em :title="d.label">{{ d.label }}</em>
          </span>
          <span v-if="data && !chart1Data.length" class="donut-empty">No production yet today</span>
        </div>
      </div>
      <div class="chart-col">
        <div class="chart-sub-title">MONTH BY PLANT</div>
        <div class="donut-box"><canvas ref="canvas2" class="donut-canvas"></canvas></div>
        <div class="donut-legend">
          <span v-for="(d, i) in chart2Data" :key="d.label" :class="{ active: hover2 === i }">
            <i :style="{ background: d.gc[0] }"></i><b :style="{ color: d.gc[0] }">{{ share(chart2Data, d) }}%</b> <em :title="d.label">{{ d.label }}</em>
          </span>
          <span v-if="data && !chart2Data.length" class="donut-empty">No production yet this month</span>
        </div>
      </div>
    </div>

    <div class="detail-grid">
      <div v-for="d in details" :key="d.label" class="detail-item">
        <span class="dot" :class="`${d.dot}-dot`"></span>
        <span class="detail-label">{{ d.label }}:</span>
        <span class="detail-value">{{ d.value }} <span v-if="d.note" class="percentage">({{ d.note }})</span></span>
      </div>
    </div>
  </div>
</template>

<script>
import config from '../config'
import { api, isSimulated } from '../api'
import { usesFeeds } from '../api/feeds'
import polledPanel from '../mixins/polledPanel'
import { energy, power, joined } from '../utils/format'
import { MONTHS } from '../utils/period'
import { onReplay, highlightMs, easeOut } from '../utils/motion'

// Donut segment colours: gc — top face gradient · sc — side wall gradient
const PALETTE_1 = [
  { gc: ['#00ccff', '#0077cc'], sc: ['#004488', '#001133'] },
  { gc: ['#ffcc00', '#ff8800'], sc: ['#cc5500', '#881100'] },
  { gc: ['#ff3399', '#cc0066'], sc: ['#880044', '#440022'] },
  { gc: ['#9933ff', '#6611cc'], sc: ['#440088', '#220044'] }
]
const PALETTE_2 = [
  { gc: ['#2255ff', '#0033cc'], sc: ['#002299', '#000055'] },
  { gc: ['#ffaa00', '#ff6600'], sc: ['#cc4400', '#882200'] },
  { gc: ['#00ddaa', '#00aa77'], sc: ['#006644', '#003322'] },
  { gc: ['#9933ff', '#6611cc'], sc: ['#440088', '#220044'] }
]
const TOP_PLANTS = 3          // each donut shows the top plants and one "Others" slice
// drawn while there is nothing to split yet (early in the day), so the panel keeps its shape
const EMPTY_RING = { value: 1, label: '', gc: ['#2a4366', '#1b2d47'], sc: ['#14233b', '#0a1426'] }
// Animation: the slices sweep round from 12 o'clock when the data arrives and on the panel's turn
// in the replay round; one slice at a time rises (config.animation.highlight), as under the pointer
const SWEEP_MS = 1400
const LIFT_MS = 260
const smooth = t => t * t * (3 - 2 * t)

// Production of all plants: totals for the year / month / day, power now, and how today's and this
// month's production splits between the plants
export default {
  name: 'ElectricityUsageAnalysis',
  mixins: [polledPanel, usesFeeds('live')],
  // Layout scale and pixel density (DashboardLayout) — the canvas is drawn at layout size and then scaled
  inject: { screen: { default: () => ({ scale: 1, dpr: window.devicePixelRatio || 1 }) } },
  data() {
    return {
      refreshSeconds: config.refresh.production,
      // the raised slice of each donut (under the pointer, else the highlight round), -1 = none
      hover1: -1,
      hover2: -1
    }
  },
  computed: {
    query() {
      return this.today
    },
    stats() {
      const d = this.data
      const q = kwh => (d ? energy(kwh) : { value: '–', unit: '' })
      return {
        year: q(d && d.yearKwh),
        month: q(d && d.monthKwh),
        today: q(d && d.todayKwh),
        power: this.live ? power(this.live.pvKw) : { value: '–', unit: '' }
      }
    },
    // PV power comes from the backend; simulated only while it has no reading
    powerSim() {
      return isSimulated(this.live, 'pvKw')
    },
    chart1Data() {
      return this.slices(this.data && this.data.byPlant.today, PALETTE_1)
    },
    chart2Data() {
      return this.slices(this.data && this.data.byPlant.month, PALETTE_2)
    },
    details() {
      const d = this.data
      const q = kwh => (d && kwh != null ? joined(energy(kwh)) : '–')
      const best = d && d.bestDay
      return [
        { dot: 'cyan', label: 'Yesterday', value: q(d && d.yesterdayKwh) },
        { dot: 'cyan', label: 'Last month', value: q(d && d.lastMonthKwh) },
        { dot: 'yellow', label: 'Avg/day (30d)', value: q(d && d.avgDayKwh) },
        { dot: 'yellow', label: 'Best (30d)', value: q(best && best.productionKwh),
          note: best ? `${Number(best.date.slice(8, 10))} ${MONTHS[Number(best.date.slice(5, 7)) - 1]}` : '' }
      ]
    }
  },
  watch: {
    chart1Data(now, before) {
      this.dataChanged(this.donuts[0], before)
    },
    chart2Data(now, before) {
      this.dataChanged(this.donuts[1], before)
    },
    // a new layout scale or pixel density changes the on-screen size but not the layout size,
    // so no resize fires
    'screen.scale': 'redrawAll',
    'screen.dpr': 'redrawAll'
  },
  created() {
    // drawing state of each donut, kept out of Vue's reactivity
    this.donuts = []
  },
  mounted() {
    this.donuts = [
      this.setupDonut(this.$refs.canvas1, () => this.chart1Data, 'hover1'),
      this.setupDonut(this.$refs.canvas2, () => this.chart2Data, 'hover2')
    ]
    this.leaveReplay = onReplay(() => this.donuts.forEach(d => this.sweep(d)))
    // the two donuts take turns, half a step apart
    if (highlightMs) {
      let turn = 0
      this.highlightTimer = setInterval(() => this.highlightNext(this.donuts[turn++ % 2]), highlightMs / 2)
    }
  },
  beforeUnmount() {
    this.leaveReplay()
    clearInterval(this.highlightTimer)
    for (const d of this.donuts) {
      d.ro.disconnect()
      if (d.frame) cancelAnimationFrame(d.frame)
    }
  },
  methods: {
    fetchData() {
      return api.production()
    },

    // Top plants, then everyone else as one slice
    slices(plants, palette) {
      if (!plants || !plants.length) return []
      const top = plants.slice(0, TOP_PLANTS).map(p => ({ value: p.productionKwh, label: p.name }))
      const rest = plants.slice(TOP_PLANTS).reduce((s, p) => s + p.productionKwh, 0)
      if (rest > 0) top.push({ value: rest, label: 'Others' })
      return top.filter(s => s.value > 0).map((s, i) => ({ ...s, ...palette[i] }))
    },

    redrawAll() {
      this.donuts.forEach(d => this.kick(d))
    },

    setupDonut(el, segments, hoverKey) {
      // focus: slice raised by the highlight round · mouse: slice under the pointer · lifts: how far
      // each slice is raised now (0–1) · sweepT0: start of the opening animation
      const d = { canvas: el, segments, hoverKey, focus: -1, mouse: -1, lifts: [], sweepT0: null, frame: null, last: 0 }
      this.kick(d)

      // ResizeObserver — redraw on container resize
      d.ro = new ResizeObserver(() => this.kick(d))
      d.ro.observe(el.parentElement)

      // Hover hit-testing in layout pixels, same geometry as the drawing
      // (the on-screen rect is scaled by the dashboard canvas transform)
      el.addEventListener('mousemove', (e) => {
        const rect   = el.getBoundingClientRect()
        const W      = el.clientWidth
        const H      = el.clientHeight
        const k      = W / rect.width
        const idx    = this.hitTest(W, H, segments(), (e.clientX - rect.left) * k, (e.clientY - rect.top) * k)
        if (idx !== d.mouse) {
          d.mouse = idx
          this.showFocus(d)
        }
      })
      el.addEventListener('mouseleave', () => {
        d.mouse = -1
        this.showFocus(d)
      })
      return d
    },

    // the slice to raise: the one under the pointer, else the highlight round's
    showFocus(d) {
      this[d.hoverKey] = d.mouse >= 0 ? d.mouse : d.focus
      this.kick(d)
    },

    dataChanged(d, before) {
      if (!d) return
      const n = d.segments().length
      if (d.focus >= n) d.focus = -1
      if (d.mouse >= n) d.mouse = -1
      // the first slices sweep in; new figures just redraw
      if (n && !(before && before.length)) this.sweep(d)
      else this.showFocus(d)
    },

    sweep(d) {
      if (!d.segments().length) return
      d.sweepT0 = performance.now()
      d.focus = -1
      this.showFocus(d)
    },

    // highlight round: raise the next slice (not while the pointer is on the donut or it sweeps in)
    highlightNext(d) {
      if (!d || d.mouse >= 0 || d.sweepT0 != null) return
      const n = d.segments().length
      d.focus = n ? (d.focus + 1) % n : -1
      this.showFocus(d)
    },

    // draw on the next frame, and keep drawing while anything moves
    kick(d) {
      if (!d.frame) d.frame = requestAnimationFrame(() => this.frame(d))
    },

    frame(d) {
      d.frame = null
      const now = performance.now()
      const dt = d.last ? Math.min(100, now - d.last) : 16
      d.last = now
      const segs = d.segments()
      const focus = d.mouse >= 0 ? d.mouse : d.focus
      let moving = false
      d.lifts = segs.map((_, i) => {
        const from = d.lifts[i] || 0
        const to = i === focus ? 1 : 0
        const v = from < to ? Math.min(to, from + dt / LIFT_MS) : Math.max(to, from - dt / LIFT_MS)
        if (v !== to) moving = true
        return v
      })
      let sweep = 1
      if (d.sweepT0 != null) {
        const t = (now - d.sweepT0) / SWEEP_MS
        if (t < 1) {
          sweep = easeOut(Math.max(0, t))
          moving = true
        } else {
          d.sweepT0 = null
        }
      }
      this.draw3DDonut(d.canvas, segs, { sweep, lifts: d.lifts.map(smooth) })
      if (moving) this.kick(d)
      else d.last = 0
    },

    share(segments, d) {
      const total = segments.reduce((s, x) => s + x.value, 0)
      return Math.round((d.value / total) * 100)
    },

    // Shared donut layout (CSS pixels) for drawing and hit-testing.
    // A tall box tilts the donut toward a top-down view (TILT 0.42 → 0.62) to use its height;
    // the side wall gets shorter as the view steepens
    geometry(W, H) {
      const R     = Math.max(8, Math.min(W / 2 - 8, (H - 6) / 1.2))
      const wall  = t => R * 0.286 * Math.sqrt(1 - t * t)
      let tilt    = 0.62
      while (tilt > 0.42 && R * (0.1 + 2 * tilt) + wall(tilt) > H - 6) tilt -= 0.02
      const ry    = R * tilt
      const depth = wall(tilt)
      const r     = R * 0.5
      const lift  = R * 0.1
      const cy    = lift + (H - lift - 2 * ry - depth) / 2 + ry
      return { cx: W / 2, cy, R, r, ry, ryI: r * tilt, depth, lift }
    },

    // Polar hit test: map the point back onto the untilted circle
    hitTest(W, H, segments, mx, my) {
      if (!segments.length) return -1
      const { cx, cy, R, r, ry } = this.geometry(W, H)
      const dx   = mx - cx
      const dy   = (my - cy) / (ry / R)
      const dist = Math.sqrt(dx * dx + dy * dy)

      if (dist < r * 0.85 || dist > R * 1.1) return -1

      let angle  = Math.atan2(dy, dx)
      if (angle < -Math.PI / 2) angle += 2 * Math.PI

      const total = segments.reduce((s, d) => s + d.value, 0)
      let a = -Math.PI / 2
      for (let i = 0; i < segments.length; i++) {
        const sweep = (segments[i].value / total) * 2 * Math.PI
        const end   = a + sweep
        if (angle >= a && angle < end) return i
        a = end
      }
      return -1
    },

    // sweep: how much of the circle is drawn, from 12 o'clock (opening animation)
    // lifts: how far each slice is raised, 0–1
    draw3DDonut(canvas, segments, { sweep = 1, lifts = [] } = {}) {
      if (!canvas) return
      const box = canvas.parentElement
      const W   = box.clientWidth  || 120
      const H   = box.clientHeight || 120
      // backing store follows the on-screen size, so the donut stays sharp when the canvas is scaled up
      const dpr = this.screen.dpr * Math.max(1, this.screen.scale)
      canvas.width  = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
      const ctx = canvas.getContext('2d')
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)

      if (!segments.reduce((s, d) => s + d.value, 0)) {
        segments = [EMPTY_RING]
        lifts = []
      }
      const total = segments.reduce((s, d) => s + d.value, 0)

      const geo   = this.geometry(W, H)
      const cx    = geo.cx
      const baseCY = geo.cy
      const R     = geo.R
      const r     = geo.r
      const depth = geo.depth
      const ry    = geo.ry
      const ryI   = geo.ryI
      const LIFT  = geo.lift   // how much a raised segment lifts up

      const limit = -Math.PI / 2 + sweep * 2 * Math.PI
      let angle = -Math.PI / 2
      const segs = []
      segments.forEach((d, i) => {
        const start  = angle
        const arc    = (d.value / total) * 2 * Math.PI
        angle += arc
        if (start >= limit) return
        const k      = lifts[i] || 0
        const midA   = start + arc / 2
        // lift: move segment up (negative Y)
        const offX   = Math.cos(midA) * LIFT * 0.4 * k
        const offY   = -LIFT * k
        const end    = Math.min(start + arc, limit)
        segs.push({ ...d, start, end, sweep: end - start, k, offX, offY })
      })

      // ── drawing helpers ── (a0..a1: the stretch of a slice to draw, in its own angles)
      const steps = (a0, a1) => Math.max(3, Math.round(Math.abs(a1 - a0) / 0.03))

      const drawSideOuter = (seg, a0, a1) => {
        const { sc, offX, offY } = seg
        const n = steps(a0, a1)
        const cy = baseCY + offY
        ctx.beginPath()
        for (let i = 0; i <= n; i++) {
          const a = a0 + (a1 - a0) * (i / n)
          ctx.lineTo(cx + offX + R * Math.cos(a), cy + ry * Math.sin(a))
        }
        for (let i = n; i >= 0; i--) {
          const a = a0 + (a1 - a0) * (i / n)
          ctx.lineTo(cx + offX + R * Math.cos(a), cy + ry * Math.sin(a) + depth)
        }
        ctx.closePath()
        const midA = (a0 + a1) / 2
        const gx   = cx + offX + R * Math.cos(midA)
        const gy   = cy + ry * Math.sin(midA)
        const grad = ctx.createLinearGradient(gx, gy, gx, gy + depth)
        grad.addColorStop(0,   sc[0])
        grad.addColorStop(0.5, sc[1])
        grad.addColorStop(1,   sc[1] + 'dd')
        ctx.fillStyle = grad
        ctx.fill()
      }

      // glow line along the slice's outer top edge
      const drawRim = (seg) => {
        const { start, end, gc, offX, offY } = seg
        const n = steps(start, end)
        const cy = baseCY + offY
        ctx.beginPath()
        for (let i = 0; i <= n; i++) {
          const a = start + (end - start) * (i / n)
          ctx.lineTo(cx + offX + R * Math.cos(a), cy + ry * Math.sin(a))
        }
        ctx.strokeStyle = gc[0] + (seg.k > 0.5 ? 'ff' : 'dd')
        ctx.lineWidth   = 1.5 + 1.3 * seg.k
        ctx.stroke()
      }

      const drawSideInner = (seg, a0, a1) => {
        const { sc, offX, offY } = seg
        const cy = baseCY + offY
        const n  = steps(a0, a1)
        ctx.beginPath()
        for (let i = 0; i <= n; i++) {
          const a = a0 + (a1 - a0) * (i / n)
          ctx.lineTo(cx + offX + r * Math.cos(a), cy + ryI * Math.sin(a))
        }
        for (let i = n; i >= 0; i--) {
          const a = a0 + (a1 - a0) * (i / n)
          ctx.lineTo(cx + offX + r * Math.cos(a), cy + ryI * Math.sin(a) + depth)
        }
        ctx.closePath()
        const grad = ctx.createLinearGradient(0, cy, 0, cy + depth)
        grad.addColorStop(0, sc[1] + 'dd')
        grad.addColorStop(1, 'rgba(0,0,0,0.75)')
        ctx.fillStyle = grad
        ctx.fill()
      }

      const drawTopFace = (seg) => {
        const { start, end, gc, offX, offY, k } = seg
        const cy = baseCY + offY
        const n  = steps(start, end)
        ctx.beginPath()
        for (let i = 0; i <= n; i++) {
          const a = start + (end - start) * (i / n)
          ctx.lineTo(cx + offX + R * Math.cos(a), cy + ry * Math.sin(a))
        }
        for (let i = n; i >= 0; i--) {
          const a = start + (end - start) * (i / n)
          ctx.lineTo(cx + offX + r * Math.cos(a), cy + ryI * Math.sin(a))
        }
        ctx.closePath()
        // vivid gradient across the face
        const midA = (start + end) / 2
        const grd  = ctx.createRadialGradient(
          cx + offX + (R * 0.5) * Math.cos(midA), cy + (ry * 0.5) * Math.sin(midA), 0,
          cx + offX, cy, R
        )
        grd.addColorStop(0,   gc[0])
        grd.addColorStop(0.7, gc[1])
        grd.addColorStop(1,   gc[1] + 'cc')
        ctx.fillStyle = grd
        ctx.fill()
        // thin dark edge, turning into a glow border as the segment rises
        if (k < 1) {
          ctx.globalAlpha = 1 - k
          ctx.strokeStyle = 'rgba(0,0,0,0.4)'
          ctx.lineWidth   = 1
          ctx.stroke()
        }
        if (k > 0) {
          ctx.globalAlpha = k
          ctx.strokeStyle = gc[0]
          ctx.lineWidth   = 3
          ctx.shadowColor = gc[0]
          ctx.shadowBlur  = 22
          ctx.stroke()
          ctx.shadowBlur  = 0
        }
        ctx.globalAlpha = 1
      }

      // the cut face at one end of a slice
      const drawEdgeWall = (seg, a) => {
        const cy = baseCY + seg.offY
        const ox = cx + seg.offX + R  * Math.cos(a)
        const oy = cy + ry * Math.sin(a)
        const ix = cx + seg.offX + r  * Math.cos(a)
        const iy = cy + ryI * Math.sin(a)
        ctx.beginPath()
        ctx.moveTo(ox, oy);  ctx.lineTo(ox, oy + depth)
        ctx.lineTo(ix, iy + depth); ctx.lineTo(ix, iy)
        ctx.closePath()
        const grad = ctx.createLinearGradient(ix, oy, ox, oy)
        grad.addColorStop(0, 'rgba(0,0,0,0.5)')
        grad.addColorStop(1, seg.sc[0] + 'aa')
        ctx.fillStyle = grad
        ctx.fill()
      }

      // Visible halves of the ring's walls (angles from 12 o'clock at -90°, clockwise on screen):
      // the outer wall shows on the near half, the inner wall on the far half (through the hole)
      const NEAR = [[0, Math.PI]]
      const FAR = [[-Math.PI, 0], [Math.PI, 2 * Math.PI]]
      const within = (seg, windows) => windows
        .map(([w0, w1]) => [Math.max(seg.start, w0), Math.min(seg.end, w1)])
        .filter(([a0, a1]) => a1 - a0 > 1e-4)
      const near = a => Math.sin(a) > 0.02

      // Layer by layer, so a slice of any size (even more than half the ring) never paints over a
      // neighbour: inner walls, outer walls, cut faces, then the top faces
      const drawLayers = list => {
        list.forEach(seg => within(seg, FAR).forEach(([a0, a1]) => drawSideInner(seg, a0, a1)))
        list.forEach(seg => within(seg, NEAR).forEach(([a0, a1]) => drawSideOuter(seg, a0, a1)))
        list.forEach(drawRim)
        list.forEach(seg => [seg.start, seg.end].filter(near).forEach(a => drawEdgeWall(seg, a)))
        list.forEach(drawTopFace)
      }

      // resting slices first; raised ones on top of them, each whole, the highest last
      drawLayers(segs.filter(seg => !(seg.k > 0)))
      segs.filter(seg => seg.k > 0).sort((a, b) => a.k - b.k).forEach(seg => drawLayers([seg]))
    }
  }
}
</script>

<style scoped>
/* Two donuts side by side */
.charts-row {
  display: flex;
  flex: 1;
  gap: 4px;
  min-height: 0;
  margin-top: 2px;
}

.chart-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
}

.chart-sub-title {
  font-size: clamp(8px, 2.9cqw, 11.5px);
  color: rgba(160, 210, 255, 0.75);
  text-align: center;
  letter-spacing: 0.5px;
  flex-shrink: 0;
  padding-bottom: 2px;
  text-transform: uppercase;
}

/* Canvas fills a sized box — its drawing buffer follows the box, never the reverse */
.donut-box {
  flex: 1;
  min-height: 0;
  min-width: 0;
  position: relative;
}

.donut-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}

/* Legend under each donut — wraps instead of covering the chart */
.donut-legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1px 7px;
  flex-shrink: 0;
  padding-top: 2px;
  font-size: clamp(8px, 2.9cqw, 11.5px);
  color: rgba(200, 230, 255, 0.8);
}

.donut-legend span {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  max-width: 100%;
  white-space: nowrap;
  transition: color 0.2s;
}

/* plant names can be long: cut to a short label (full name on hover) */
.donut-legend em {
  font-style: normal;
  max-width: 6.5em;
  overflow: hidden;
  text-overflow: ellipsis;
}

.donut-empty {
  color: rgba(190, 220, 245, 0.6);
}

.donut-legend span.active {
  color: #ffffff;
}

.donut-legend i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

/* Stats grid - 2 rows layout like reference */
.stats-grid {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex-shrink: 0;
}

.stat-row {
  display: flex;
  gap: 4px;
}

.stat-cell {
  flex: 1;
  background: rgba(0, 18, 42, 0.85);
  border: 1px solid rgba(0, 180, 255, 0.28);
  border-radius: 4px;
  padding: 3px 9px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  box-shadow: inset 0 0 10px rgba(0,160,255,0.07), 0 0 6px rgba(0,160,255,0.13);
}

.stat-lbl {
  font-size: clamp(8px, 3cqw, 12px);
  color: rgba(200, 220, 255, 0.7);
  white-space: nowrap;
  flex-shrink: 0;
}

.stat-val {
  font-size: clamp(10px, 4.4cqw, 17px);
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stat-val small {
  font-size: clamp(8px, 2.95cqw, 11.5px);
  font-weight: 400;
  opacity: 0.7;
}

.stat-val.yellow { color: #ffcc00; text-shadow: 0 0 8px rgba(255,200,0,0.5); }
.stat-val.cyan   { color: #00d4ff; text-shadow: 0 0 8px rgba(0,200,255,0.5); }
.stat-val.green  { color: #00ff88; text-shadow: 0 0 8px rgba(0,255,136,0.5); }

/* Detail grid - additional legend info */
.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
  flex-shrink: 0;
  padding-top: 3px;
  border-top: 1px solid rgba(0, 180, 255, 0.15);
}

.detail-item {
  background: rgba(0, 15, 35, 0.5);
  border-radius: 3px;
  padding: 3px 6px;
  display: flex;
  align-items: center;
  gap: 4px;
  overflow: hidden;
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}
.cyan-dot   { background: #00ccff; box-shadow: 0 0 5px rgba(0,204,255,0.7); }
.yellow-dot { background: #ffcc00; box-shadow: 0 0 5px rgba(255,200,0,0.7); }

.detail-label {
  font-size: clamp(8px, 2.95cqw, 11.5px);
  color: rgba(200, 230, 255, 0.65);
  white-space: nowrap;
  flex-shrink: 0;
}

.detail-value {
  font-size: clamp(8px, 3cqw, 12px);
  font-weight: 600;
  color: #e0f0ff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.detail-value .percentage {
  color: rgba(255, 210, 50, 0.9);
  font-size: clamp(8px, 2.95cqw, 11.5px);
}

/* Narrow column — keep the value readable, drop the bracketed note */
@container (max-width: 330px) {
  .detail-value .percentage {
    display: none;
  }
}
</style>
