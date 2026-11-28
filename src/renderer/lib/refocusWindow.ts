/** Restore keyboard focus to the app window (helps on Linux after native dialogs / overlays). */
export function refocusWindow(): void {
  requestAnimationFrame(() => {
    window.focus()
    void window.projectMapper?.focusWindow?.()
  })
}
