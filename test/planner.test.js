import { describe, it, expect } from 'vitest'
import Planner from '../app/planner.js'

const MIN = 60000

function setup () {
  const planner = new Planner({ workMs: 60 * MIN, breakMs: 5 * MIN }, 0)
  let now = 0
  const events = []
  const run = (minutes, input = () => ({})) => {
    const start = now
    while (now < start + minutes * MIN) {
      now += 2000
      const event = planner.tick(now, input(now - start))
      if (event) events.push(event)
    }
  }
  const sleep = minutes => {
    now += minutes * MIN
    planner.tick(now, {})
  }
  const left = () => planner.timeLeft(now) / MIN
  return { planner, run, sleep, left, events, now: () => now }
}

const idle = elapsed => ({ idleMs: elapsed })

describe('planner', () => {
  it('warns, then starts a break after the work time', () => {
    const { planner, run, events } = setup()
    run(60)
    expect(events).toEqual(['warn', 'break'])
    expect(planner.phase).toBe('break')
  })

  it('returns to work when the break is over', () => {
    const { planner, run, left } = setup()
    run(65)
    expect(planner.phase).toBe('work')
    expect(left()).toBeCloseTo(60, 0)
  })

  it('counts a short absence as work', () => {
    const { run, left } = setup()
    run(20)
    run(4, idle)
    expect(left()).toBeCloseTo(36, 0)
  })

  it('resets after being away for one break length', () => {
    const { run, left } = setup()
    run(20)
    run(30, idle)
    expect(left()).toBe(60)
    run(10)
    expect(left()).toBeCloseTo(50, 0)
  })

  it('closes a break when the absence reaches the break length', () => {
    const { planner, run } = setup()
    run(58)
    run(2, idle)
    expect(planner.phase).toBe('break')
    run(3, elapsed => ({ idleMs: elapsed + 2 * MIN }))
    expect(planner.phase).toBe('work')
  })

  it('ignores missing input while idle is inhibited', () => {
    const { run, left } = setup()
    run(20, elapsed => ({ idleMs: elapsed, inhibited: true }))
    expect(left()).toBeCloseTo(40, 0)
  })

  it('treats a locked screen as away despite input or inhibitors', () => {
    const { run, left } = setup()
    run(20)
    run(6, () => ({ locked: true, inhibited: true }))
    expect(left()).toBe(60)
  })

  it('resets after a long suspend', () => {
    const { run, sleep, left } = setup()
    run(20)
    sleep(5)
    expect(left()).toBe(60)
  })

  it('adds idle time before a suspend to the suspended time', () => {
    const { run, sleep, left } = setup()
    run(20)
    run(3, idle)
    sleep(3)
    expect(left()).toBe(60)
  })

  it('counts a short suspend as work', () => {
    const { run, sleep, left } = setup()
    run(20)
    sleep(2)
    expect(left()).toBeCloseTo(38, 0)
  })

  const dnd = () => ({ dnd: true })

  it('keeps counting down during Do Not Disturb', () => {
    const { run, left } = setup()
    run(20, dnd)
    expect(left()).toBeCloseTo(40, 0)
  })

  it('holds a due break until Do Not Disturb ends, then warns first', () => {
    const { planner, run, events } = setup()
    run(90, dnd)
    expect(events).toEqual([])
    expect(planner.held).toBe(true)
    run(0.25)
    expect(events).toEqual(['warn'])
    run(0.5)
    expect(events).toEqual(['warn', 'break'])
    expect(planner.held).toBe(false)
  })

  it('drops a held break after being away for one break length', () => {
    const { planner, run, left } = setup()
    run(70, dnd)
    run(6, elapsed => ({ idleMs: elapsed, dnd: true }))
    expect(planner.held).toBe(false)
    expect(left()).toBeGreaterThan(58)
  })

  it('postpones a break by five minutes and warns again', () => {
    const { planner, run, events, now } = setup()
    run(60)
    planner.postpone(now())
    run(5)
    expect(events).toEqual(['warn', 'break', 'warn', 'break'])
  })

  it('skips a break', () => {
    const { planner, run, left, now } = setup()
    run(60)
    planner.skip(now())
    expect(planner.phase).toBe('work')
    expect(left()).toBe(60)
  })

  it('stays paused while away and resumes when the pause ends', () => {
    const { planner, run, left, now } = setup()
    planner.pause(now(), 30 * MIN)
    run(20, idle)
    expect(planner.phase).toBe('paused')
    run(10)
    expect(planner.phase).toBe('work')
    expect(left()).toBeCloseTo(60, 0)
  })
})
