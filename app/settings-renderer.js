const form = document.querySelector('form')
const status = document.querySelector('output')

function show (settings) {
  for (const [key, value] of Object.entries(settings)) {
    form.elements[key].value = value
  }
}

show(await window.stretchly.getSettings())

form.addEventListener('input', () => { status.textContent = '' })
form.addEventListener('submit', async event => {
  event.preventDefault()
  show(await window.stretchly.saveSettings(Object.fromEntries(new FormData(form))))
  status.textContent = 'Saved'
})
