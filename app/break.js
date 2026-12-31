const time = document.getElementById('time')
const end = await window.stretchly.breakEnd()

function render () {
  const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000))
  time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

render()
setInterval(render, 500)

document.getElementById('postpone').addEventListener('click', () => window.stretchly.postpone())
document.getElementById('skip').addEventListener('click', () => window.stretchly.skip())
