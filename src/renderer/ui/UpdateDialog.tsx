import { useCallback, useEffect, useState } from 'react'
import type { UpdaterStatus } from '../../shared/updaterTypes'
import { GITHUB_RELEASES_URL } from '../../shared/updaterTypes'
import { useUpdateStore } from '../store/updateStore'
import { ensureSavedOrDiscarded } from '../lib/unsavedGuard'

function statusMessage(status: UpdaterStatus): string {
  switch (status.phase) {
    case 'unavailable':
      return status.message ?? 'Updates are only available in the installed app.'
    case 'checking':
      return 'Checking for updates…'
    case 'available':
      return `Version ${status.version ?? ''} is available (you have ${status.currentVersion}).`
    case 'not-available':
      return `You are on the latest version (${status.currentVersion}).`
    case 'downloading':
      return `Downloading update… ${Math.round(status.percent ?? 0)}%`
    case 'downloaded':
      return `Version ${status.version ?? ''} is ready to install.`
    case 'error':
      return status.message ?? 'Update check failed.'
    default:
      return `Current version: ${status.currentVersion}`
  }
}

export function UpdateDialog() {
  const open = useUpdateStore((s) => s.open)
  const closeDialog = useUpdateStore((s) => s.closeDialog)
  const [status, setStatus] = useState<UpdaterStatus | null>(null)

  const refresh = useCallback(async () => {
    setStatus(await window.projectMapper.updater.getState())
  }, [])

  useEffect(() => {
    if (!open) return
    void refresh()
    return window.projectMapper.updater.onStatus((next) => setStatus(next))
  }, [open, refresh])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDialog()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, closeDialog])

  if (!open) return null

  const phase = status?.phase ?? 'idle'
  const busy = phase === 'checking' || phase === 'downloading'

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeDialog()
      }}
    >
      <div
        className="modal modal--update"
        role="dialog"
        aria-labelledby="update-dialog-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h3 id="update-dialog-title">Updates</h3>
        <p className="modal__message">{status ? statusMessage(status) : 'Loading…'}</p>
        {phase === 'downloading' && (
          <progress
            className="modal__progress"
            max={100}
            value={status?.percent ?? 0}
            aria-label="Download progress"
          />
        )}
        {phase === 'downloaded' && (
          <p className="modal__hint">
            The app will restart and replace this AppImage. If that fails, download the new
            AppImage from GitHub and replace it manually.
          </p>
        )}
        <div className="modal__actions">
          {phase === 'available' && (
            <button
              type="button"
              className="btn btn--primary"
              disabled={busy}
              onClick={() => void window.projectMapper.updater.download()}
            >
              Download
            </button>
          )}
          {phase === 'downloaded' && (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                void ensureSavedOrDiscarded().then((ok) => {
                  if (!ok) return
                  void window.projectMapper.recovery
                    .clear()
                    .then(() => window.projectMapper.updater.quitAndInstall())
                })
              }}
            >
              Restart to update
            </button>
          )}
          {phase !== 'checking' && phase !== 'downloading' && phase !== 'downloaded' && (
            <button
              type="button"
              className="btn btn--primary"
              disabled={busy || phase === 'unavailable'}
              onClick={() => void window.projectMapper.updater.check()}
            >
              Check for updates
            </button>
          )}
          <button
            type="button"
            className="btn"
            title={GITHUB_RELEASES_URL}
            onClick={() => void window.projectMapper.updater.openReleases()}
          >
            GitHub releases
          </button>
          <button type="button" className="btn" onClick={closeDialog}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
