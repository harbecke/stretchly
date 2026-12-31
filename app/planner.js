const TICK_GAP = 10000

class Planner {
  constructor ({ workMs, breakMs, warnMs = 30000, postponeMs = 300000 }, now) {
    this.workMs = workMs
    this.breakMs = breakMs
    this.warnMs = warnMs
    this.postponeMs = postponeMs
    this.lastTick = now
    this.away = 0
    this.lockedSince = null
    this.reset(now)
  }

  reset (now) {
    this._work(now, this.workMs)
  }

  configure ({ workMs, breakMs }, now) {
    this.workMs = workMs
    this.breakMs = breakMs
    if (this.phase !== 'paused') this.reset(now)
  }

  postpone (now) {
    if (this.phase === 'break') this._work(now, this.postponeMs)
  }

  skip (now) {
    if (this.phase === 'break') this.reset(now)
  }

  pause (now, duration = Infinity) {
    this.phase = 'paused'
    this.until = now + duration
  }

  timeLeft (now) {
    return Math.max(0, this.until - now)
  }

  tick (now, { idleMs = 0, locked = false, inhibited = false, dnd = false } = {}) {
    const away = this._trackAway(now, { idleMs, locked, inhibited })

    if (this.phase === 'paused') {
      if (now >= this.until) this.reset(now)
    } else if (away >= this.breakMs) {
      this.reset(now)
    } else if (this.phase === 'break') {
      if (now >= this.until) this.reset(now)
    } else if (dnd) {
      this._hold(now)
    } else if (now >= this.until) {
      this.held = false
      this.phase = 'break'
      this.until = now + this.breakMs
      return 'break'
    } else if (!this.warned && this.until - now <= this.warnMs) {
      this.warned = true
      return 'warn'
    }
    return null
  }

  // a break that comes due is kept one warning ahead, so it is announced afterwards
  _hold (now) {
    if (this.until - now > this.warnMs) return
    this.until = now + this.warnMs
    this.warned = false
    this.held = true
  }

  _work (now, duration) {
    this.held = false
    this.phase = 'work'
    this.until = now + duration
    this.warned = false
  }

  _trackAway (now, { idleMs, locked, inhibited }) {
    const gap = now - this.lastTick
    this.lastTick = now
    this.lockedSince = locked ? this.lockedSince ?? now : null

    let away = inhibited && !locked ? 0 : idleMs
    if (locked) away = Math.max(away, now - this.lockedSince)
    // a gap between ticks means the computer was suspended
    if (gap > TICK_GAP) away = Math.max(away, this.away + gap)
    this.away = away
    return away
  }
}

export default Planner
