import { FILE_SUFFIX } from './constants'

export function titleFromFilePath(filePath: string): string {
  const base = filePath.split(/[/\\]/).pop() ?? filePath
  if (base.endsWith(FILE_SUFFIX)) {
    return base.slice(0, -FILE_SUFFIX.length)
  }
  return base.replace(/\.json$/i, '') || base
}

export function suggestedFileName(title: string): string {
  const safe = title.replace(/[^\w.-]+/g, '_').replace(/^_|_$/g, '') || 'untitled'
  return `${safe}${FILE_SUFFIX}`
}
