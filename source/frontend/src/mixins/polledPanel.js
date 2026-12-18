import { clock } from '../api/feeds'

// Panels that load their own data. The panel gives fetchData() and refreshSeconds, and may give a
// computed `query` (today's date, the chosen tab, …): the data loads now, every refreshSeconds, and
// again whenever query changes. this.today follows the calendar past midnight. A failed load keeps
// the last data on screen.
export default {
  data() {
    return { data: null }
  },
  computed: {
    today() {
      return clock.today
    }
  },
  watch: {
    query() {
      this.load()
    }
  },
  mounted() {
    this.load()
    this.loadTimer = setInterval(this.load, this.refreshSeconds * 1000)
  },
  beforeUnmount() {
    clearInterval(this.loadTimer)
  },
  methods: {
    async load() {
      const ticket = (this.loadTicket = (this.loadTicket || 0) + 1)
      try {
        const data = await this.fetchData()
        if (ticket === this.loadTicket) this.data = data    // drop answers to an older request
      } catch (err) {
        console.warn(`[${this.$options.name}]`, err.message)
      }
    }
  }
}
