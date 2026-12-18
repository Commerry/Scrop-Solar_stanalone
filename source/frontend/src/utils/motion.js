import config from '../config'

// Shared timing for the chart animations (config.animation). Nothing moves for viewers who ask
// their system for reduced motion.
export const motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches

const seconds = key => (motion && config.animation && config.animation[key] > 0 ? config.animation[key] : 0)

// how long each highlight step lasts (ms), 0 = no highlight round
export const highlightMs = seconds('highlight') * 1000

export const easeOut = t => 1 - Math.pow(1 - t, 3)

const replays = []
let replayTimer = null
let turn = 0

// The replay round: every config.animation.replay seconds each panel that joined plays its opening
// animation again, the turns spread evenly over that time so one chart replays at a time (in the
// order the panels joined). Returns a function that leaves the round.
export function onReplay(fn) {
  const every = seconds('replay')
  if (!every) return () => {}
  replays.push(fn)
  // start once every panel mounting now has joined, so the turns are spaced for all of them
  if (!replayTimer) replayTimer = setTimeout(() => nextReplay(every), 0)
  return () => {
    const i = replays.indexOf(fn)
    if (i >= 0) replays.splice(i, 1)
  }
}

function nextReplay(every) {
  replayTimer = setTimeout(() => {
    if (replays.length) replays[turn++ % replays.length]()
    nextReplay(every)
  }, (every * 1000) / Math.max(1, replays.length))
}
