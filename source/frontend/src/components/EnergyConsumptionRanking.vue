<template>
  <div class="panel energy-consumption-ranking">
    <div class="card-header">
      <span class="header-title">Plant production ranking</span>
    </div>

    <div class="header-tabs">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        class="tab-btn"
        :class="{ active: mode === tab.key, cycling: cycleSeconds > 0 }"
        :style="{ '--dwell': `${cycleSeconds}s` }"
        @click="choose(tab.key)"
      >{{ tab.label }}</button>
    </div>

    <div class="chart-box">
      <div ref="chart" class="chart-container"></div>
      <div v-if="noProduction" class="chart-empty">No production yet {{ periodText }}</div>
    </div>
  </div>
</template>

<script>
import config from '../config'
import { api } from '../api'
import chartPanel from '../mixins/chartPanel'
import polledPanel from '../mixins/polledPanel'
import { energyScale, escapeHtml } from '../utils/format'

// Bar colours: the top three as in the original ranking, then the rest in blue
const RANK_COLORS = [['#ff8888', '#ff6b6b'], ['#ffcc44', '#ffaa00'], ['#00ffcc', '#00d4ff']]
const REST_COLORS = ['rgba(0,200,255,0.85)', 'rgba(0,110,220,0.45)']

// The ten plants that produced the most in the chosen period, largest on the left. Nobody clicks
// a wall screen, so the tabs move on by themselves (config.animation.tabs; the active tab fills
// with a bar as its time runs out) and the tooltip steps through the plants, giving each one's
// full name. A click picks a tab and the round carries on from there.
export default {
  name: 'EnergyConsumptionRanking',
  mixins: [polledPanel, chartPanel],
  data() {
    return {
      mode: 'day',
      tabs: [
        { key: 'day', label: 'Today' },
        { key: 'month', label: 'Month' },
        { key: 'year', label: 'Year' },
        { key: 'total', label: 'Total' }
      ],
      refreshSeconds: config.refresh.ranking,
      cycleSeconds: (config.animation && config.animation.tabs) || 0,
      tipCycle: true,
      legendRoom: 2.2          // no legend: just room for the unit and the value labels
    }
  },
  created() {
    // each period's last answer, shown at once when its tab comes round again while it reloads
    this.byMode = {}
  },
  mounted() {
    this.startCycle()
  },
  beforeUnmount() {
    clearInterval(this.cycleTimer)
  },
  watch: {
    mode(mode) {
      if (this.byMode[mode]) this.data = this.byMode[mode]
      // the tooltip round starts again from the top plant of the new period
      this.tipIndex = -1
      this.tipQuietUntil = Date.now() + 1000
      if (this.chart) this.chart.dispatchAction({ type: 'hideTip' })
    }
  },
  computed: {
    query() {
      return this.mode
    },
    plants() {
      return ((this.data && this.data.plants) || []).slice(0, 10)
    },
    // early in the day nothing has been produced yet: say so instead of showing empty bars
    noProduction() {
      return !!this.data && !this.plants.some(p => p.productionKwh > 0)
    },
    periodText() {
      return { day: 'today', month: 'this month', year: 'this year', total: '' }[this.mode]
    }
  },
  methods: {
    async fetchData() {
      const mode = this.mode
      const data = await api.plantRanking(mode, 10)
      this.byMode[mode] = data
      return data
    },
    choose(mode) {
      this.mode = mode
      this.startCycle()
    },
    startCycle() {
      clearInterval(this.cycleTimer)
      if (!this.cycleSeconds) return
      this.cycleTimer = setInterval(() => {
        const i = this.tabs.findIndex(t => t.key === this.mode)
        this.mode = this.tabs[(i + 1) % this.tabs.length].key
      }, this.cycleSeconds * 1000)
    },
    chartOption() {
      const s = energyScale(this.plants.length ? this.plants[0].productionKwh : 0)
      const value = kwh => +(kwh / s.div).toFixed(s.digits)
      const fill = ([top, bottom]) => ({ type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
        colorStops: [{ offset: 0, color: top }, { offset: 1, color: bottom }] })
      return {
        legend: { show: false },
        // the first slanted name reaches left of its bar
        grid: { left: 30 },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          formatter: items => {
            const p = this.plants[items[0].dataIndex]
            return `#${items[0].dataIndex + 1} ${escapeHtml(p.name)}<br/>${items[0].marker}Production: <b>${value(p.productionKwh).toLocaleString('en-US')} ${s.unit}</b>`
          }
        },
        xAxis: {
          type: 'category',
          data: this.plants.map((p, i) => `${i + 1}. ${p.name}`),
          axisLine: { lineStyle: { color: 'rgba(0, 180, 255, 0.3)' } },
          axisTick: { alignWithLabel: true },
          axisLabel: { color: '#8bb4d9', interval: 0, rotate: 40, width: 96, overflow: 'truncate' }
        },
        yAxis: {
          type: 'value',
          name: s.unit,
          nameTextStyle: { color: '#6b8bad' },
          axisLine: { lineStyle: { color: 'rgba(0, 180, 255, 0.3)' } },
          axisLabel: { color: '#6b8bad' },
          splitLine: { lineStyle: { color: 'rgba(0, 180, 255, 0.1)' } }
        },
        series: [{
          name: 'Production',
          type: 'bar',
          barWidth: '58%',
          data: this.plants.map((p, i) => ({
            value: value(p.productionKwh),
            itemStyle: {
              color: fill(RANK_COLORS[i] || REST_COLORS),
              borderRadius: [3, 3, 0, 0],
              shadowColor: i < 3 ? RANK_COLORS[i][1] : 'transparent',
              shadowBlur: i < 3 ? 8 : 0
            }
          })),
          // the bars grow one after another, the figures above them counting up as they rise
          animationDuration: 900,
          animationDelay: i => i * 80,
          label: { show: true, position: 'top', color: '#d6ecff', fontSize: Math.max(9, this.fontSize() - 2),
            valueAnimation: true,
            formatter: p => (p.value > 0 ? +Number(p.value).toFixed(s.digits) : '') }
        }]
      }
    }
  }
}
</script>

<style scoped>
.header-tabs {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  flex-shrink: 0;
}

.tab-btn {
  position: relative;
  overflow: hidden;
  padding: 3px 8px;
  background: rgba(0, 20, 40, 0.5);
  border: 1px solid rgba(0, 180, 255, 0.3);
  border-radius: 4px;
  color: rgba(255, 255, 255, 0.6);
  font-size: clamp(9px, 3cqw, 12px);
  cursor: pointer;
  transition: all 0.3s ease;
}

.tab-btn:hover {
  color: #ffffff;
  border-color: rgba(0, 180, 255, 0.5);
}

.tab-btn.active {
  background: rgba(0, 180, 255, 0.2);
  border-color: rgba(0, 180, 255, 0.5);
  color: #00d4ff;
}

/* the active tab's time: a bar fills along its bottom edge until the next tab takes over */
.tab-btn.active.cycling::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: #00d4ff;
  box-shadow: 0 0 6px rgba(0, 212, 255, 0.9);
  transform-origin: left;
  animation: tab-dwell var(--dwell) linear forwards;
}
@keyframes tab-dwell {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}

.chart-box {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
}

.chart-container {
  flex: 1;
  min-height: 0;
  width: 100%;
  overflow: hidden;
}

.chart-empty {
  position: absolute;
  inset: 0 0 18% 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: clamp(11px, 3.6cqw, 14px);
  color: rgba(190, 220, 245, 0.75);
  letter-spacing: 0.5px;
  pointer-events: none;
}
</style>
