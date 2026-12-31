import dbus from '@particle/dbus-next'
import { execFile, spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { promisify } from 'node:util'

const run = promisify(execFile)
const SWAYIDLE_SECONDS = 5

let bus = null

async function call (destination, path, iface, member, signature = '', body = []) {
  if (!bus) {
    bus = dbus.sessionBus()
    bus.on('error', () => { bus = null })
  }
  const message = new dbus.Message({ destination, path, interface: iface, member, signature, body })
  const reply = await bus.call(message)
  return reply.body[0]
}

async function attempt (reader, fallback) {
  try {
    return await reader()
  } catch {
    return fallback
  }
}

async function mutterIdle () {
  return Number(await call('org.gnome.Mutter.IdleMonitor', '/org/gnome/Mutter/IdleMonitor/Core',
    'org.gnome.Mutter.IdleMonitor', 'GetIdletime'))
}

function swayidle (onFailure) {
  let idleSince = null
  const child = spawn('swayidle', ['timeout', String(SWAYIDLE_SECONDS), 'echo idle', 'resume', 'echo active'],
    { stdio: ['ignore', 'pipe', 'inherit'] })
  createInterface({ input: child.stdout }).on('line', line => {
    idleSince = line === 'idle' ? Date.now() - SWAYIDLE_SECONDS * 1000 : null
  })
  child.on('error', onFailure)
  child.on('exit', (code, signal) => {
    idleSince = null
    if (!signal) onFailure(new Error(`swayidle exited with code ${code}`))
  })
  return {
    idle: async () => idleSince === null ? 0 : Date.now() - idleSince,
    stop: () => child.kill()
  }
}

async function createIdleSource ({ x11Idle, onFailure, env = process.env }) {
  if (await attempt(mutterIdle, null) !== null) {
    return { name: 'Mutter', idle: () => attempt(mutterIdle, 0), stop () {} }
  }
  if (env.XDG_SESSION_TYPE === 'wayland') {
    return { name: 'swayidle', ...swayidle(onFailure) }
  }
  return { name: 'X11', idle: async () => x11Idle() * 1000, stop () {} }
}

async function isLocked () {
  const gnome = await attempt(() => call('org.gnome.ScreenSaver', '/org/gnome/ScreenSaver',
    'org.gnome.ScreenSaver', 'GetActive'), null)
  if (gnome !== null) return gnome
  return attempt(() => call('org.freedesktop.ScreenSaver', '/org/freedesktop/ScreenSaver',
    'org.freedesktop.ScreenSaver', 'GetActive'), false)
}

async function isInhibited () {
  const gnome = await attempt(() => call('org.gnome.SessionManager', '/org/gnome/SessionManager',
    'org.gnome.SessionManager', 'IsInhibited', 'u', [8]), null)
  if (gnome !== null) return gnome
  return attempt(() => call('org.freedesktop.PowerManagement.Inhibit', '/org/freedesktop/PowerManagement/Inhibit',
    'org.freedesktop.PowerManagement.Inhibit', 'HasInhibit'), false)
}

// each desktop keeps its own Do Not Disturb switch
const DND_COMMANDS = {
  gnome: ['gsettings', ['get', 'org.gnome.desktop.notifications', 'show-banners'], 'false'],
  unity: ['gsettings', ['get', 'org.gnome.desktop.notifications', 'show-banners'], 'false'],
  cinnamon: ['gsettings', ['get', 'org.cinnamon.desktop.notifications', 'display-notifications'], 'false'],
  mate: ['gsettings', ['get', 'org.mate.NotificationDaemon', 'do-not-disturb'], 'true'],
  xfce: ['xfconf-query', ['-c', 'xfce4-notifyd', '-p', '/do-not-disturb'], 'true']
}

async function isDnd (env = process.env) {
  const desktop = (env.XDG_CURRENT_DESKTOP || '').toLowerCase()
  if (desktop.includes('kde')) {
    return attempt(async () => {
      const inhibited = await call('org.freedesktop.Notifications', '/org/freedesktop/Notifications',
        'org.freedesktop.DBus.Properties', 'Get', 'ss', ['org.freedesktop.Notifications', 'Inhibited'])
      return inhibited.value === true
    }, false)
  }
  if (desktop.includes('lxqt')) {
    const configHome = env.XDG_CONFIG_HOME || join(homedir(), '.config')
    return attempt(async () => {
      const config = await readFile(join(configHome, 'lxqt', 'notifications.conf'), 'utf8')
      return /^doNotDisturb\s*=\s*true\s*$/m.test(config)
    }, false)
  }
  const name = Object.keys(DND_COMMANDS).find(key => desktop.includes(key))
  if (!name) return false
  const [command, args, onValue] = DND_COMMANDS[name]
  return attempt(async () => (await run(command, args)).stdout.trim() === onValue, false)
}

function disconnect () {
  bus?.disconnect()
  bus = null
}

export { createIdleSource, isLocked, isInhibited, isDnd, disconnect }
