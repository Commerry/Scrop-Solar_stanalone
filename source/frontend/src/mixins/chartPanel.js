import { use, init } from 'echarts/core'
import { LineChart, BarChart, EffectScatterChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent, MarkLineComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { onReplay, highlightMs } from '../utils/motion'

// Only the parts of ECharts the dashboard uses, so the bundle stays small
use([LineChart, BarChart, EffectScatterChart, GridComponent, TooltipComponent, LegendComponent, MarkLineComponent, CanvasRenderer])

const FONT = "'Exo 2', 'Segoe UI', Arial, sans-serif"

// House style; the panel's own option merges over it
const HOUSE = {
  backgroundColor: 'transparent',
  textStyle: { fontFamily: FONT },
  // opening animation (series draw in / grow) and the move to new data
  animationDuration: 1000,
  animationEasing: 'cubicOut',
  animationDurationUpdate: 700,
  animationEasingUpdate: 'cubicInOut',
  tooltip: {
    // kept inside the chart box, which clips anything outside it
    confine: true,
    backgroundColor: 'rgba(0, 10, 30, 0.9)',
    borderColor: '#00b4ff',
    borderWidth: 1,
    textStyle: { color: '#e0f0ff' }
  },
  legend: { top: 0, right: 4, textStyle: { color: '#8bb4d9' } },
  grid: { left: 4, right: 8, bottom: 2, containLabel: true }
}

// how long the tooltip round waits after a chart replays, so the opening animation plays clear
const TIP_QUIET_MS = 2500

// Shared setup for the chart panels. A component using it puts its chart box in ref="chart" and
// returns its ECharts option from chartOption() (built from this.data, which may still be null);
// this mixin creates the chart, plays the opening animation when the data arrives and again on the
// panel's turn in the replay round (utils/motion), moves to new data, sizes its text to the panel
// width, and keeps it sharp when the dashboard is scaled up. A panel with tipCycle: true in its
// data also steps its tooltip through the categories (config.animation.highlight); a panel's
// beforePaint() runs each time just before the opening animation starts.
export default {
  inject: { screen: { default: () => ({ scale: 1, dpr: window.devicePixelRatio || 1 }) } },
  mounted() {
    // the ECharts instance is kept out of Vue's reactivity (this.chart is not in data)
    this.chart = null
    this.initChart()
    this.resizeObserver = new ResizeObserver(() => {
      if (!this.chart) return
      this.chart.resize()
      this.applyFonts()
    })
    this.resizeObserver.observe(this.$refs.chart)
    // canvas text drawn before the web font arrived stays in the fallback font until redrawn
    if (document.fonts) document.fonts.ready.then(() => this.chart && this.applyFonts())
    this.leaveReplay = onReplay(() => this.replay())
    this.startTips()
  },
  beforeUnmount() {
    this.leaveReplay()
    clearInterval(this.tipTimer)
    this.resizeObserver.disconnect()
    if (this.chart) this.chart.dispose()
    this.chart = null
  },
  watch: {
    // the first data plays the opening animation; later data moves the chart to the new values
    data(now, before) {
      if (!this.chart) return
      if (before) this.chart.setOption(this.chartOption())
      else this.paint()
    },
    // a new layout scale or pixel density changes the on-screen size but not the layout size,
    // so no resize fires; ECharts can't change resolution in place, so the chart is rebuilt
    'screen.scale': 'matchDpr',
    'screen.dpr': 'matchDpr'
  },
  methods: {
    // render at on-screen resolution: the dashboard may be scaled up on big screens
    chartDpr() {
      return this.screen.dpr * Math.max(1, this.screen.scale)
    },
    matchDpr() {
      if (this.chart && Math.abs(this.chartDpr() / this.chart.getDevicePixelRatio() - 1) > 0.05) {
        this.chart.dispose()
        this.initChart()
      }
    },
    initChart() {
      this.chart = init(this.$refs.chart, null, { devicePixelRatio: this.chartDpr() })
      this.paint()
    },
    // Draw the chart from scratch, which plays its opening animation. The options merge first and
    // render together on the next frame, so the series start from their final layout and the
    // cleared chart is never shown.
    paint() {
      if (this.beforePaint) this.beforePaint()
      this.chart.clear()
      this.chart.setOption(HOUSE, { lazyUpdate: true })
      this.chart.setOption(this.chartOption(), { lazyUpdate: true })
      this.applyFonts(true)
    },
    replay() {
      if (!this.chart || !this.data) return
      this.chart.dispatchAction({ type: 'hideTip' })
      this.tipQuietUntil = Date.now() + TIP_QUIET_MS
      this.paint()
    },
    // Tooltip round: one category after another, paused while the pointer is over the chart
    startTips() {
      if (!this.tipCycle || !highlightMs) return
      const box = this.$refs.chart
      box.addEventListener('mouseenter', () => { this.pointerIn = true })
      box.addEventListener('mouseleave', () => { this.pointerIn = false })
      this.tipIndex = -1
      this.tipTimer = setInterval(() => {
        if (!this.chart || !this.data || this.pointerIn || Date.now() < (this.tipQuietUntil || 0)) return
        const n = this.tipCount()
        if (!n) return
        this.tipIndex = (this.tipIndex + 1) % n
        this.chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: this.tipIndex })
      }, highlightMs)
    },
    tipCount() {
      const axis = (this.chart.getOption().xAxis || [])[0]
      return axis && axis.data ? axis.data.length : 0
    },
    // Chart text grows with the panel width
    fontSize() {
      const w = this.$refs.chart ? this.$refs.chart.clientWidth : 300
      return Math.round(Math.min(14, Math.max(10, w / 30)))
    },
    applyFonts(lazyUpdate = false) {
      const fs = this.fontSize()
      this.chart.setOption({
        // room at the top for the legend, which sits above the plot
        grid: { top: Math.round(fs * (this.legendRoom ?? 3.2)) },
        tooltip: { textStyle: { fontSize: fs + 1 } },
        legend: { textStyle: { fontSize: fs + 1 }, itemWidth: fs + 3, itemHeight: fs - 2 },
        xAxis: { axisLabel: { fontSize: fs } },
        yAxis: { axisLabel: { fontSize: fs }, nameTextStyle: { fontSize: fs } }
      }, { lazyUpdate })
    }
  }
}
