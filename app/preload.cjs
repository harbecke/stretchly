const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('stretchly', {
  breakEnd: () => ipcRenderer.invoke('break-end'),
  postpone: () => ipcRenderer.send('postpone'),
  skip: () => ipcRenderer.send('skip'),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings)
})
