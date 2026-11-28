import { useEffect, useRef } from 'react'
import { useConfirmStore } from '../store/confirmStore'

export function ConfirmDialog() {
  const open = useConfirmStore((s) => s.open)
  const message = useConfirmStore((s) => s.message)
  const answer = useConfirmStore((s) => s.answer)
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open) confirmRef.current?.focus()
  }, [open])

  if (!open) return null

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) answer(false)
      }}
    >
      <div
        className="modal modal--confirm"
        role="alertdialog"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h3 id="confirm-dialog-title">Confirm</h3>
        <p id="confirm-dialog-message" className="modal__message">
          {message}
        </p>
        <div className="modal__actions">
          <button type="button" className="btn" onClick={() => answer(false)}>
            Cancel
          </button>
          <button
            ref={confirmRef}
            type="button"
            className="btn btn--primary"
            onClick={() => answer(true)}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  )
}
