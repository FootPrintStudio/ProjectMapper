export const SCRATCHPAD_FOCUS_KEY = 'pm-scratchpad-focus'
export const SCRATCHPAD_SPLIT_KEY = 'pm-scratchpad-split'
export const SCRATCHPAD_COMPLETE_PROMPT_KEY = 'pm-scratchpad-complete-prompt'

export function readBoolPref(key: string, defaultValue: boolean): boolean {
  const value = localStorage.getItem(key)
  if (value === null) return defaultValue
  return value === 'true'
}

export function writeBoolPref(key: string, value: boolean): void {
  localStorage.setItem(key, String(value))
}
