export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '—'
  }
  if (bytes < 1024) {
    return `${bytes} B`
  }

  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let unit = units[0]

  for (let index = 0; index < units.length; index += 1) {
    const current = units[index]
    if (!current) {
      break
    }
    unit = current
    if (value < 1024) {
      break
    }
    value /= 1024
  }

  return `${value >= 10 ? Math.round(value) : value.toFixed(1)} ${unit}`
}

export function formatDateTime(value: string | null): string {
  if (!value) {
    return '永不过期'
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Shanghai',
  }).format(date)
}
