export type PreviewKind = 'image' | 'video' | 'audio' | 'html' | 'svg' | 'other'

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

  for (const current of units) {
    unit = current
    if (value < 1024) {
      break
    }
    value /= 1024
  }

  return `${value >= 10 ? Math.round(value) : value.toFixed(1)} ${unit}`
}

export function fileExtension(name: string): string {
  const index = name.lastIndexOf('.')
  return index === -1 ? '' : name.slice(index + 1).toLowerCase()
}

export function previewKind(file: File): PreviewKind {
  const extension = fileExtension(file.name)

  if (file.type === 'text/html' || extension === 'html' || extension === 'htm') {
    return 'html'
  }
  if (file.type === 'image/svg+xml' || extension === 'svg') {
    return 'svg'
  }
  if (file.type.startsWith('image/')) {
    return 'image'
  }
  if (file.type.startsWith('video/')) {
    return 'video'
  }
  if (file.type.startsWith('audio/')) {
    return 'audio'
  }
  return 'other'
}

export function isPreviewable(file: File): boolean {
  const kind = previewKind(file)
  return kind === 'image' || kind === 'video' || kind === 'audio' || kind === 'svg'
}

export function previewKindFromMime(mimeType: string | null): PreviewKind {
  if (mimeType === 'text/html') {
    return 'html'
  }
  if (mimeType === 'image/svg+xml') {
    return 'svg'
  }
  if (mimeType?.startsWith('image/')) {
    return 'image'
  }
  if (mimeType?.startsWith('video/')) {
    return 'video'
  }
  if (mimeType?.startsWith('audio/')) {
    return 'audio'
  }
  return 'other'
}

export function formatExpiry(value: string | null): string {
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
  }).format(date)
}
