import { createApp } from 'vue'
import ConfirmDialog from '@/components/ConfirmDialog'

export function confirmDialog(message, labels = {}) {
  return new Promise(resolve => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp(ConfirmDialog, {
      message,
      yesLabel: labels.yes,
      noLabel: labels.no,
      onAnswer(value) {
        app.unmount()
        host.remove()
        resolve(value)
      }
    })
    app.mount(host)
  })
}
