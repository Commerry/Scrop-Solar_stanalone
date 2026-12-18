import { reactive } from 'vue'
import config from '../config'
import { api } from '.'
import { dayKey } from '../utils/period'
import { now } from '../utils/clock'

// Data several panels show, loaded once and refreshed on a timer while any panel uses it
export const shared = reactive({ overview: null, live: null })

// Today's date; panels that show "the current day / month" follow it past midnight
export const clock = reactive({ today: dayKey(now()) })
setInterval(() => { clock.today = dayKey(now()) }, 30000)

const FEEDS = {
  overview: { load: api.overview, every: config.refresh.overview },
  live: { load: api.live, every: config.refresh.live }
}
const running = {}

// Start a feed (or join it); returns the function that leaves it
function join(name) {
  const feed = running[name] || (running[name] = { users: 0, timer: 0 })
  if (feed.users++ === 0) {
    const load = () => FEEDS[name].load().then(
      data => { shared[name] = data },
      err => console.warn(`[${name}]`, err.message)      // a failed load keeps the last data
    )
    load()
    feed.timer = setInterval(load, FEEDS[name].every * 1000)
  }
  return () => {
    if (--feed.users === 0) clearInterval(feed.timer)
  }
}

// Mixin: this.overview / this.live (whichever are named) stay filled while the panel is mounted
export const usesFeeds = (...names) => ({
  computed: Object.fromEntries(names.map(n => [n, () => shared[n]])),
  mounted() {
    this.leaveFeeds = names.map(join)
  },
  beforeUnmount() {
    this.leaveFeeds.forEach(leave => leave())
  }
})
