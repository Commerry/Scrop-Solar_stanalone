<template>
  <div class="panel seven-days-cost-comparison">
    <div class="card-header">
      <span class="header-title">Monthly revenue</span>
    </div>
    <div ref="chart" class="chart-container"></div>
  </div>
</template>

<script>
import config from '../config'
import { api, isSimulated } from '../api'
import chartPanel from '../mixins/chartPanel'
import polledPanel from '../mixins/polledPanel'
import { money, escapeHtml } from '../utils/format'
import { MONTHS } from '../utils/period'

// Money earned in each of the last 12 months, oldest → newest: from solar production and from
// electricity sold at the EV chargers (the API does the pricing)
const SERIES = [
  { key: 'solar', name: 'Solar', colors: ['#ff8866', '#ff6644'] },
  { key: 'ev', name: 'EV charging', colors: ['#00d4ff', '#0099cc'] }
]

export default {
  name: 'SevenDaysCostComparison',
  mixins: [polledPanel, chartPanel],
  data() {
    // tipCycle: the tooltip steps through the months (chartPanel)
    return { refreshSeconds: config.refresh.revenue, tipCycle: true }
  },
  computed: {
    query() {
      return this.today.slice(0, 7)       // reload when a new month starts
    },
    months() {
      return (this.data && this.data.months) || []
    }
  },
  methods: {
    fetchData() {
      return api.monthlyRevenue(12)
    },
    label(key) {
      return `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`
    },
    // a simulated series (EV charging, until the backend measures it) is marked and left out of
    // the total
    simulated(s) {
      return isSimulated(this.data, `months.${s.key}`)
    },
    seriesName(s) {
      return this.simulated(s) ? `${s.name} · SIM` : s.name
    },
    // one month of a real series the backend has no data for (e.g. before it started recording)
    simulatedMonth(m, s) {
      return this.simulated(s) || isSimulated(m, s.key)
    },
    bar(m, s) {
      if (this.simulated(s) || !isSimulated(m, s.key)) return m[s.key]
      return {
        value: m[s.key],
        itemStyle: { opacity: 0.45 },
        label: { show: true, position: 'top', formatter: 'SIM', color: '#ffb547', fontSize: 9,
          fontWeight: 700, distance: 3 }
      }
    },
    chartOption() {
      return {
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          formatter: items => {
            const m = this.months[items[0].dataIndex]
            const sum = list => list.reduce((t, s) => t + m[s.key], 0)
            const filled = SERIES.filter(s => m[s.key] != null)
            const real = filled.filter(s => !this.simulatedMonth(m, s))
            // the real series only; a month with no real figure shows its simulated total, marked
            const total = real.length ? money(sum(real)) : filled.length ? `${money(sum(filled))} · SIM` : money(null)
            return `${escapeHtml(this.label(m.month))}<br/>` +
              items.map(it => {
                const s = SERIES[it.seriesIndex]
                const name = !this.simulated(s) && isSimulated(m, s.key) ? `${it.seriesName} · SIM` : it.seriesName
                return `${it.marker}${name}: <b>${money(it.value)}</b>`
              }).join('<br/>') +
              `<br/>Total: <b>${total}</b>`
          }
        },
        legend: { data: SERIES.map(s => this.seriesName(s)) },
        xAxis: {
          type: 'category',
          data: this.months.map(m => m.month),
          axisLine: { lineStyle: { color: 'rgba(0, 180, 255, 0.3)' } },
          axisTick: { alignWithLabel: true },
          axisLabel: {
            color: '#6b8bad',
            hideOverlap: true,
            // month name only keeps the labels short enough to stay horizontal
            formatter: value => MONTHS[Number(value.slice(5, 7)) - 1]
          }
        },
        yAxis: {
          type: 'value',
          name: config.currency.code,
          nameTextStyle: { color: '#6b8bad' },
          axisLine: { lineStyle: { color: 'rgba(0, 180, 255, 0.3)' } },
          axisLabel: {
            color: '#6b8bad',
            formatter: v => (v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : v)
          },
          splitLine: { lineStyle: { color: 'rgba(0, 180, 255, 0.1)' } }
        },
        // the bars grow one month after another, oldest first
        series: SERIES.map((s, k) => ({
          name: this.seriesName(s),
          type: 'bar',
          data: this.months.map(m => this.bar(m, s)),
          itemStyle: {
            color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [{ offset: 0, color: s.colors[0] }, { offset: 1, color: s.colors[1] }] },
            borderRadius: [3, 3, 0, 0]
          },
          barWidth: '30%',
          barGap: '15%',
          animationDuration: 900,
          animationDelay: i => i * 70 + k * 35
        }))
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
