export const COLOR_SATURATION = 60
export const DEFAULT_COLUMN_VALUE = 92
export const DEFAULT_ROW_HUE = 210
export const DEFAULT_KANBAN_HUE = 210

const HEADER_SURFACE_LIGHTNESS = 48
const KANBAN_BODY_LIGHTNESS = 88

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export function columnHeaderColor(value: number): string {
  const v = clamp(value, 0, 100)
  return `hsl(0, 0%, ${v}%)`
}

export function rowHeaderColor(hue: number): string {
  const h = clamp(hue, 0, 360)
  return `hsl(${h}, ${COLOR_SATURATION}%, ${HEADER_SURFACE_LIGHTNESS}%)`
}

export function kanbanColumnHeaderColor(hue: number): string {
  return rowHeaderColor(hue)
}

/** Accent for kanban CSS vars (borders + title banners). */
export function kanbanColumnAccent(hue: number): string {
  return rowHeaderColor(hue)
}

export function kanbanColumnBodyColor(hue: number): string {
  const h = clamp(hue, 0, 360)
  return `hsl(${h}, ${COLOR_SATURATION}%, ${KANBAN_BODY_LIGHTNESS}%)`
}

export function cellColor(hue: number, value: number): string {
  const h = clamp(hue, 0, 360)
  const v = clamp(value, 0, 100)
  return `hsl(${h}, ${COLOR_SATURATION}%, ${v}%)`
}

/** Accent for roadmap CSS vars (borders + title banners). */
export function roadmapColumnAccent(value: number): string {
  return columnHeaderColor(value)
}

export function roadmapRowAccent(hue: number): string {
  return rowHeaderColor(hue)
}

export function roadmapCellAccent(hue: number, value: number): string {
  return cellColor(hue, value)
}

export function textOnLightness(lightness: number): string {
  return lightness < 52 ? '#f4f4f5' : '#1a1a1a'
}

export function parseHslLightness(hsl: string): number {
  const m = /hsl\(\s*[\d.]+\s*,\s*[\d.]+%\s*,\s*([\d.]+)%\s*\)/i.exec(hsl)
  return m ? Number(m[1]) : 50
}
