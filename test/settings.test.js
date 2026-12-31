import { describe, it, expect } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEFAULTS, load, save, sanitize } from '../app/settings.js'

describe('settings', () => {
  it('rejects values outside the allowed range', () => {
    expect(sanitize({ workMinutes: 'abc', breakMinutes: -1, extra: 1 })).toEqual(DEFAULTS)
    expect(sanitize({ workMinutes: '30', breakMinutes: 2 })).toEqual({ workMinutes: 30, breakMinutes: 2 })
  })

  it('saves and loads, falling back to defaults for a broken file', () => {
    const directory = mkdtempSync(join(tmpdir(), 'stretchly-'))
    const path = join(directory, 'settings.json')
    expect(load(path)).toEqual(DEFAULTS)
    save(path, { workMinutes: 45, breakMinutes: 3 })
    expect(load(path)).toEqual({ workMinutes: 45, breakMinutes: 3 })
    writeFileSync(path, '{')
    expect(load(path)).toEqual(DEFAULTS)
    rmSync(directory, { recursive: true })
  })
})
