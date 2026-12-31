import { app, BrowserWindow, ipcMain, Menu, nativeTheme, Notification, powerMonitor, screen, session, Tray } from 'electron'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import Planner from './planner.js'
import * as settingsFile from './settings.js'
import * as system from './system.js'

const directory = dirname(fileURLToPath(import.meta.url))
const icon = name => join(directory, 'icons', `${name}.png`)
const TICK = 2000
const PAUSES = [['30 minutes', 30], ['1 hour', 60], ['2 hours', 120], ['Indefinitely', Infinity]]

let settings
let settingsPath
let planner
let idleSource
let tray
let trayState
let settingsWindow = null
let breakWindows = []

// nothing may leave this computer
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND')
app.commandLine.appendSwitch('disable-background-networking')
app.commandLine.appendSwitch('disable-component-update')

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', openSettings)
  app.on('window-all-closed', () => {})
  app.on('web-contents-created', (event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
    contents.on('will-navigate', event => event.preventDefault())
  })
  app.on('will-quit', () => {
    idleSource?.stop()
    system.disconnect()
  })
  app.whenReady().then(start)
} else {
  app.quit()
}

function blockNetwork () {
  const current = session.defaultSession
  current.webRequest.onBeforeRequest((details, respond) => {
    const local = /^(file|devtools):/.test(details.url)
    respond({ cancel: !local })
  })
  current.setPermissionRequestHandler((contents, permission, decide) => decide(false))
  current.setPermissionCheckHandler(() => false)
  current.setSpellCheckerEnabled(false)
}

async function start () {
  blockNetwork()
  Menu.setApplicationMenu(null)
  settingsPath = join(app.getPath('userData'), 'settings.json')
  settings = settingsFile.load(settingsPath)
  planner = new Planner(settingsFile.toDurations(settings), Date.now())
  idleSource = await system.createIdleSource({
    x11Idle: () => powerMonitor.getSystemIdleTime(),
    onFailure: error => {
      console.error('Idle detection failed:', error.message)
      notify('Cannot detect time away. Install swayidle and restart Stretchly.')
    }
  })
  console.log(`Stretchly started, idle detection: ${idleSource.name}`)

  tray = new Tray(trayIcon('tray'))
  update()
  loop()
}

async function loop () {
  try {
    const [idleMs, locked, inhibited, dnd] = await Promise.all(
      [idleSource.idle(), system.isLocked(), system.isInhibited(), system.isDnd()])
    const event = planner.tick(Date.now(), { idleMs, locked, inhibited, dnd })
    if (event === 'warn') notify('Break in 30 seconds')
    update()
  } catch (error) {
    console.error(error)
  }
  setTimeout(loop, TICK)
}

function notify (body) {
  new Notification({ title: 'Stretchly', body, icon: icon('icon') }).show()
}

function update () {
  if (planner.phase === 'break') {
    if (breakWindows.length === 0) openBreak()
  } else {
    closeBreak()
  }
  updateTray()
}

function trayIcon (name) {
  // GNOME's top bar is dark even with a light theme
  const dark = nativeTheme.shouldUseDarkColors || /gnome/i.test(process.env.XDG_CURRENT_DESKTOP ?? '')
  return icon(dark ? `${name}-dark` : name)
}

function createWindow (page, options) {
  const window = new BrowserWindow({
    icon: icon('icon'),
    autoHideMenuBar: true,
    ...options,
    webPreferences: {
      preload: join(directory, 'preload.cjs'),
      spellcheck: false
    }
  })
  window.loadFile(join(directory, page))
  return window
}

function openBreak () {
  breakWindows = screen.getAllDisplays().map(({ bounds }) => {
    const window = createWindow('break.html', {
      ...bounds,
      frame: false,
      fullscreen: true,
      alwaysOnTop: true,
      skipTaskbar: true,
      backgroundColor: '#2f5d5d'
    })
    window.setVisibleOnAllWorkspaces(true)
    // closing the window (e.g. Alt+F4) counts as skipping
    window.on('close', () => act(() => planner.skip(Date.now())))
    return window
  })
}

function closeBreak () {
  const windows = breakWindows
  breakWindows = []
  // destroy() does not emit 'close'
  windows.forEach(window => window.destroy())
}

function openSettings () {
  if (!planner) return
  if (settingsWindow) {
    settingsWindow.show()
    return
  }
  settingsWindow = createWindow('settings.html', { width: 380, height: 260 })
  settingsWindow.on('closed', () => { settingsWindow = null })
}

function act (action) {
  action()
  // deferred so a window is never destroyed from inside its own event
  setImmediate(update)
}

function statusText () {
  if (planner.phase === 'break') return 'On a break'
  if (planner.phase === 'paused') {
    return Number.isFinite(planner.until)
      ? `Paused until ${new Date(planner.until).toLocaleTimeString([], { timeStyle: 'short' })}`
      : 'Paused'
  }
  if (planner.held) return 'Break after Do Not Disturb'
  return `Break in ${Math.ceil(planner.timeLeft(Date.now()) / 60000)} min`
}

function updateTray () {
  const status = statusText()
  const paused = planner.phase === 'paused'
  const state = `${status}|${paused}`
  if (state === trayState) return
  trayState = state

  tray.setImage(trayIcon(paused ? 'paused' : 'tray'))
  tray.setToolTip(`Stretchly - ${status}`)
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: status, enabled: false },
    { type: 'separator' },
    planner.phase === 'paused'
      ? { label: 'Resume', click: () => act(() => planner.reset(Date.now())) }
      : {
          label: 'Pause',
          submenu: PAUSES.map(([label, minutes]) => ({
            label,
            click: () => act(() => planner.pause(Date.now(), minutes * 60000))
          }))
        },
    { label: 'Reset timer', click: () => act(() => planner.reset(Date.now())) },
    { label: 'Settings', click: openSettings },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ]))
}

ipcMain.handle('break-end', () => planner.until)
ipcMain.on('postpone', () => act(() => planner.postpone(Date.now())))
ipcMain.on('skip', () => act(() => planner.skip(Date.now())))
ipcMain.handle('get-settings', () => settings)
ipcMain.handle('save-settings', (event, input) => {
  settings = settingsFile.sanitize(input, settings)
  settingsFile.save(settingsPath, settings)
  act(() => planner.configure(settingsFile.toDurations(settings), Date.now()))
  return settings
})
