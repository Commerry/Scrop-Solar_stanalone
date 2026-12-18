<template>
  <div class="panel operating-power-curve">
    <div class="card-header">
      <span class="header-title">Operating power curve</span>
    </div>
    <div ref="chart" class="chart-container"></div>
  </div>
</template>

<script>
import config from '../config'
import { api, isSimulated } from '../api'
import chartPanel from '../mixins/chartPanel'
import polledPanel from '../mixins/polledPanel'
import { shiftDay } from '../utils/period'

const HOURS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`)

// Today's production of all plants against site consumption, hour by hour, over yesterday's as
// faint dashed lines — so early in the day there is still a whole day to compare with. Readings at
// finer intervals are averaged per hour; hours still to come stay empty.
const SERIES = [
  { key: 'productionKw', name: 'Production', color: '#ffaa00', rgb: '255,170,0' },
  { key: 'consumptionKw', name: 'Consumption', color: '#00b4ff', rgb: '0,180,255' }
]
const YESTERDAY = 'Yesterday'
// opening animation: the lines draw in from midnight at a steady pace; then the rings at the latest
// reading start pulsing
const DRAW_MS = 2400

// hourly averages of a day's points, one list per series, null for hours without readings
function hourly(day) {
  const sums = SERIES.map(() => HOURS.map(() => ({ sum: 0, n: 0 })))
  for (const p of (day && day.points) || []) {
    const h = Number(p.time.slice(0, 2))
    SERIES.forEach((s, i) => {
      if (p[s.key] == null) return
      sums[i][h].sum += p[s.key]
      sums[i][h].n++
    })
  }
  return sums.map(list => list.map(({ sum, n }) => (n ? +(sum / n).toFixed(1) : null)))
}

export default {
  name: 'OperatingPowerCurve',
  mixins: [polledPanel, chartPanel],
  data() {
    return { refreshSeconds: config.refresh.powerCurve }
  },
  computed: {
    query() {
      return this.today
    },
    todayHourly() {
      return hourly(this.data && this.data.today)
    },
    yesterdayHourly() {
      return hourly(this.data && this.data.yesterday)
    }
  },
  beforeUnmount() {
    clearTimeout(this.ringTimer)
  },
  methods: {
    // the rings at the latest reading appear once the opening animation is over (adding them earlier
    // would restart the lines' draw-in)
    beforePaint() {
      clearTimeout(this.ringTimer)
      this.ringsOn = false
      this.ringTimer = setTimeout(() => {
        this.ringsOn = true
        if (this.chart) this.chart.setOption(this.chartOption())
      }, DRAW_MS)
    },
    fetchData() {
      return Promise.all([api.powerCurve(this.today), api.powerCurve(shiftDay(this.today, -1))])
        .then(([today, yesterday]) => ({ today, yesterday }))
    },
    // series name for the legend and tooltip; a simulated series (consumption, until the backend
    // measures it) says so
    seriesName(s) {
      const today = this.data && this.data.today
      return isSimulated(today, `points.${s.key}`) ? `${s.name} · SIM` : s.name
    },
    // the hour of the latest reading today on any line, -1 before the first (a line whose data
    // comes in later, like solar production, simply ends earlier)
    lastHour() {
      return Math.max(...this.todayHourly.map(list => list.reduce((at, v, i) => (v != null ? i : at), -1)))
    },
    nowMarkLine() {
      const last = this.lastHour()
      return {
        symbol: 'none',
        silent: true,
        data: last >= 0 ? [{ xAxis: HOURS[last] }] : [],
        lineStyle: { color: '#00ffcc', type: 'dashed', width: 1.2, opacity: 0.8 },
        // drawn inside the plot along the line, so it never collides with the legend; in the first
        // hours of the day on the line's right, clear of the axis labels
        label: { formatter: 'NOW', position: last < 3 ? 'insideEndBottom' : 'insideEndTop', color: '#00ffcc',
          fontSize: this.fontSize(), fontWeight: 700 }
      }
    },
    chartOption() {
      const kw = v => (v == null ? '–' : `${v} kW`)
      const last = this.lastHour()
      return {
        animationDuration: DRAW_MS,
        animationEasing: 'linear',
        tooltip: {
          trigger: 'axis',
          formatter: items => {
            const i = items[0].dataIndex
            const lines = SERIES.map((s, k) =>
              `<span style="color:${s.color}">●</span> ${this.seriesName(s)}: <b>${kw(this.todayHourly[k][i])}</b>` +
              ` <span style="opacity:0.6">(yesterday ${kw(this.yesterdayHourly[k][i])})</span>`)
            return `${HOURS[i]}<br/>${lines.join('<br/>')}`
          }
        },
        legend: {
          data: [...SERIES.map(s => this.seriesName(s)),
            { name: YESTERDAY, itemStyle: { color: '#8bb4d9', opacity: 0 }, lineStyle: { color: '#8bb4d9', type: 'dashed' } }],
          itemGap: 10
        },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          data: HOURS,
          axisLine: { lineStyle: { color: 'rgba(0,180,255,0.3)' } },
          axisLabel: { color: '#6b8bad', interval: 3 },
          splitLine: { show: false }
        },
        yAxis: {
          type: 'value',
          min: 0,
          name: 'kW',
          nameTextStyle: { color: '#6b8bad' },
          axisLine: { lineStyle: { color: 'rgba(0,180,255,0.3)' } },
          axisLabel: { color: '#6b8bad' },
          splitLine: { lineStyle: { color: 'rgba(0,180,255,0.1)' } }
        },
        series: [
          // yesterday, behind: thin dashed lines, both under one legend entry
          ...SERIES.map((s, i) => ({
            name: YESTERDAY,
            type: 'line',
            data: this.yesterdayHourly[i],
            smooth: true,
            silent: true,
            showSymbol: false,
            lineStyle: { color: s.color, width: 1.2, type: 'dashed', opacity: 0.45 },
            itemStyle: { color: s.color },
            z: 1
          })),
          ...SERIES.map((s, i) => ({
            name: this.seriesName(s),
            type: 'line',
            data: this.todayHourly[i],
            smooth: true,
            lineStyle: { color: s.color, width: 2, shadowColor: `rgba(${s.rgb},0.4)`, shadowBlur: 6 },
            areaStyle: {
              color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
                colorStops: [{ offset: 0, color: `rgba(${s.rgb},0.3)` }, { offset: 1, color: `rgba(${s.rgb},0.05)` }] }
            },
            symbol: 'circle',
            symbolSize: 5,
            itemStyle: { color: s.color },
            emphasis: { focus: 'series' },
            z: 2,
            ...(i === 0 && { markLine: this.nowMarkLine() })
          })),
          // a ring pulsing out from the latest reading of each line
          ...SERIES.map((s, i) => ({
            name: this.seriesName(s),
            type: 'effectScatter',
            data: this.ringsOn && last >= 0 && this.todayHourly[i][last] != null ? [[HOURS[last], this.todayHourly[i][last]]] : [],
            symbolSize: 7,
            showEffectOn: 'render',
            rippleEffect: { brushType: 'stroke', scale: 3.2, period: 2.4 },
            itemStyle: { color: s.color, shadowColor: s.color, shadowBlur: 8 },
            silent: true,
            tooltip: { show: false },
            animationDuration: 400,
            z: 3
          }))
        ]
      }
    }
  }
}
</script>

<style scoped>
.chart-container {
  flex: 1;
  min-height: 0;
  width: 100%;
  overflow: hidden;
}
</style>
