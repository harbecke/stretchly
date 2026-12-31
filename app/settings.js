import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const DEFAULTS = Object.freeze({ workMinutes: 60, breakMinutes: 5 })

function sanitize (input, fallback = DEFAULTS) {
  return Object.fromEntries(Object.keys(DEFAULTS).map(key => {
    const value = Number(input?.[key])
    return [key, value >= 0.1 && value <= 1440 ? value : fallback[key]]
  }))
}

function load (path) {
  try {
    return sanitize(JSON.parse(readFileSync(path, 'utf8')))
  } catch (error) {
    if (error.code !== 'ENOENT') console.error(`Cannot read ${path}, using defaults:`, error.message)
    return sanitize()
  }
}

function save (path, settings) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, JSON.stringify(settings, null, 2) + '\n')
}

function toDurations ({ workMinutes, breakMinutes }) {
  return { workMs: workMinutes * 60000, breakMs: breakMinutes * 60000 }
}

export { DEFAULTS, sanitize, load, save, toDurations }
