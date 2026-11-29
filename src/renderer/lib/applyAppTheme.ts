import {
  cssColorLuminance,
  type DesktopThemeSnapshot,
  type ThemePreference
} from '../../shared/desktopTheme'
import { loadThemePreference, saveThemePreference } from './themePrefs'

let currentPreference: ThemePreference = loadThemePreference()
let unsubDesktop: (() => void) | null = null
let applying = false

function contrastTextOnAccent(accent: string): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(accent.trim())
  if (!hex) return '#ffffff'
  const n = Number.parseInt(hex[1]!, 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  return luma > 0.65 ? '#202020' : '#ffffff'
}

export function applyDesktopThemeSnapshot(snap: DesktopThemeSnapshot): void {
  const root = document.documentElement
  const c = snap.colors

  root.dataset.theme = 'mint'
  root.dataset.scheme = snap.scheme
  root.dataset.mintStyle = snap.style
  root.dataset.mintAppearance = snap.appearance
  if (snap.colorName) root.dataset.mintColor = snap.colorName
  else delete root.dataset.mintColor

  root.style.colorScheme = snap.scheme

  const accentText = contrastTextOnAccent(c.accent)
  // Mint's own "muted" tone (wm_title_unfocused) is too faint on content surfaces
  // (~2.7:1 on white), so derive a readable secondary text colour from the main text.
  const mutedText = `color-mix(in srgb, ${c.text} 72%, ${c.base})`
  // wm_bg is the title-bar tone. When it sits on the other side of the light/dark line from the
  // content (Mint-L-Darker), subtle content fills must come from the content colours instead.
  const wmLuma = cssColorLuminance(c.wmBg)
  const bgLuma = cssColorLuminance(c.bg)
  const wmMatchesContent = wmLuma === null || bgLuma === null || wmLuma < 0.5 === bgLuma < 0.5
  const subtle = wmMatchesContent ? c.wmBg : `color-mix(in srgb, ${c.text} 9%, ${c.bg})`

  const fontStack = `"${snap.fontFamily}", "Ubuntu", Cantarell, "Noto Sans", "DejaVu Sans", sans-serif`

  const vars: Record<string, string> = {
    '--font-display': fontStack,
    '--font-serif': fontStack,
    '--font-sans': fontStack,
    '--font-mono': 'ui-monospace, "Ubuntu Mono", "Liberation Mono", Menlo, monospace',
    '--font': fontStack,
    '--font-ui-size': `${snap.fontSizePt}pt`,

    '--color-bg': c.bg,
    '--color-bg-subtle': subtle,
    '--color-surface': c.surface,
    '--color-surface-raised': c.base,
    '--color-surface-overlay': c.base,

    '--color-text': c.text,
    '--color-text-muted': mutedText,
    '--color-text-subtle': mutedText,
    '--color-text-inverse': accentText,

    '--color-border': c.borders,
    '--color-border-strong': c.borders,
    '--color-border-focus': c.accent,

    '--color-accent': c.accent,
    '--color-accent-hover': c.accent,
    '--color-accent-subtle': `color-mix(in srgb, ${c.accent} 18%, transparent)`,
    '--color-accent-text': accentText,
    '--color-accent-gold': c.accent,
    '--color-accent-pale': `color-mix(in srgb, ${c.accent} 35%, ${c.base})`,
    '--color-accent-deep': c.accent,
    '--color-accent-ember': c.accent,

    '--color-success': c.success,
    '--color-warning': c.warning,
    '--color-error': c.error,
    '--color-success-bg': `color-mix(in srgb, ${c.success} 14%, transparent)`,
    '--color-warning-bg': `color-mix(in srgb, ${c.warning} 14%, transparent)`,
    '--color-error-bg': `color-mix(in srgb, ${c.error} 14%, transparent)`,
    '--color-success-text': c.success,
    '--color-warning-text': c.warning,
    '--color-error-text': c.error,

    '--color-link': c.accent,
    '--color-link-hover': c.accent,

    '--bg': c.bg,
    '--bg-elevated': c.base,
    '--bg-panel': c.surface,
    '--bg-muted': subtle,
    '--surface': c.surface,
    '--border': c.borders,
    '--border-dashed': c.borders,
    '--border-strong': c.borders,
    '--text': c.text,
    '--text-muted': mutedText,
    '--accent': c.accent,
    '--accent-hover': c.accent,
    '--accent-muted': `color-mix(in srgb, ${c.accent} 18%, transparent)`,
    '--accent-subtle': `color-mix(in srgb, ${c.accent} 35%, transparent)`,
    '--accent-subtle-bg': `color-mix(in srgb, ${c.accent} 18%, transparent)`,
    '--accent-text': accentText,
    '--chip-bg': c.base,
    '--danger': c.error,
    '--danger-muted': `color-mix(in srgb, ${c.error} 12%, ${c.base})`,
    '--success': c.success,
    '--success-hover': c.success,
    '--success-muted': `color-mix(in srgb, ${c.success} 12%, ${c.base})`,
    '--warning': c.warning,
    '--warning-muted': `color-mix(in srgb, ${c.warning} 12%, ${c.base})`,
    '--header-icon-hover-bg': `color-mix(in srgb, ${c.accent} 12%, transparent)`,

    '--priority-low': mutedText,
    '--priority-medium': c.accent,
    '--priority-high': c.warning,
    '--priority-critical': c.error,

    '--surface-complete-overlay': `color-mix(in srgb, ${c.text} 6%, transparent)`,
    '--surface-complete-border': c.borders,
    '--surface-complete-header-border': c.borders,

    '--shadow-sm':
      snap.scheme === 'light' ? '0 1px 2px rgb(0 0 0 / 0.12)' : '0 1px 3px rgb(0 0 0 / 0.45)',
    '--shadow-md':
      snap.scheme === 'light' ? '0 4px 12px rgb(0 0 0 / 0.14)' : '0 6px 18px rgb(0 0 0 / 0.5)',
    '--shadow': 'var(--shadow-sm)',
    '--shadow-card': 'none',
    '--shadow-dropdown': 'var(--shadow-md)',
    '--shadow-hud': 'var(--shadow-md)',
    '--focus-ring': `0 0 0 2px color-mix(in srgb, ${c.accent} 45%, transparent)`,

    '--scrollbar-track': subtle,
    '--scrollbar-track-border': c.borders,
    '--scrollbar-thumb': `color-mix(in srgb, ${c.accent} 35%, ${c.borders})`,
    '--scrollbar-thumb-hover': `color-mix(in srgb, ${c.accent} 55%, ${c.borders})`,
    '--scrollbar-thumb-border': 'transparent',

    '--select-chevron':
      snap.scheme === 'light'
        ? `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='none' stroke='%235c5c5c' stroke-width='1.2' d='M2.5 4.5 6 8l3.5-3.5'/%3E%3C/svg%3E")`
        : `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='none' stroke='%23a7a7ab' stroke-width='1.2' d='M2.5 4.5 6 8l3.5-3.5'/%3E%3C/svg%3E")`
  }

  for (const [k, v] of Object.entries(vars)) {
    root.style.setProperty(k, v)
  }
}

export async function refreshAppTheme(): Promise<void> {
  if (applying) return
  applying = true
  try {
    const snap = await window.projectMapper.desktopTheme.get(currentPreference)
    applyDesktopThemeSnapshot(snap)
  } catch (err) {
    console.warn('[theme] refresh failed:', err)
  } finally {
    applying = false
  }
}

export function getThemePreference(): ThemePreference {
  return currentPreference
}

export async function setThemePreference(pref: ThemePreference): Promise<void> {
  currentPreference = pref
  saveThemePreference(pref)
  await refreshAppTheme()
}

/** Boot theme + subscribe to Cinnamon gtk-theme changes (Linux). */
export function initAppTheme(): void {
  currentPreference = loadThemePreference()
  void refreshAppTheme()
  unsubDesktop?.()
  unsubDesktop = window.projectMapper.desktopTheme.onChanged(() => {
    void refreshAppTheme()
  })
}