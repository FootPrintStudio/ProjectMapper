import { useEffect, useRef } from 'react'
import { useConfirmStore } from '../store/confirmStore'

export function ConfirmDialog() {
  const current = useConfirmStore((s) => s.current)
  const answer = useConfirmStore((s) => s.answer)
  const primaryRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (current) primaryRef.current?.focus()
  }, [current])

  useEffect(() => {
    if (!current) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        answer(current.dismissId)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current, answer])

  if (!current) return null

  const primaryId =
    current.choices.find((c) => c.variant === 'primary')?.id ?? current.choices.at(-1)?.id

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) answer(current.dismissId)
      }}
    >
      <div
        className="modal modal--confirm"
        role="alertdialog"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h3 id="confirm-dialog-title">{current.title}</h3>
        <p id="confirm-dialog-message" className="modal__message">
          {current.message}
        </p>
        <div className="modal__actions">
          {current.choices.map((choice) => (
            <button
              key={choice.id}
              ref={choice.id === primaryId ? primaryRef : undefined}
              type="button"
              className={`btn ${choice.variant === 'primary' ? 'btn--primary' : ''} ${choice.variant === 'danger' ? 'btn--danger' : ''}`}
              onClick={() => answer(choice.id)}
            >
              {choice.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
