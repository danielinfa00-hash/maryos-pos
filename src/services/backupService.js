import { getLocalData, setLocalData } from './localStorage'

export function downloadBackup() {
  const blob = new Blob([JSON.stringify(getLocalData(), null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `maryos-pos-respaldo-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  URL.revokeObjectURL(url)
}

export async function restoreBackup(file) {
  const data = JSON.parse(await file.text())
  if (!data.products || !data.restaurant_tables) throw new Error('El archivo no es un respaldo válido')
  setLocalData(data)
}

export function getConnectionStatus() { return navigator.onLine }
