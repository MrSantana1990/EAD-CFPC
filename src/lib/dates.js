// Utilitários para datas e vencimentos
export function isOverdue(vencimento) {
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const dataVenc = new Date(vencimento)
  dataVenc.setHours(0, 0, 0, 0)
  return dataVenc < hoje
}

export function formatDate(dateString) {
  if (!dateString) return "-"
  const date = new Date(dateString)
  return date.toLocaleDateString("pt-BR")
}

export function isReleased(releaseAt) {
  if (!releaseAt) return true
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const release = new Date(releaseAt)
  release.setHours(0, 0, 0, 0)
  return release <= hoje
}

export function daysUntilRelease(releaseAt) {
  if (!releaseAt) return 0
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const release = new Date(releaseAt)
  release.setHours(0, 0, 0, 0)
  const diff = release - hoje
  return Math.ceil(diff / (1000 * 60 * 60 * 24))
}
