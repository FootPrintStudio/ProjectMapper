import { useEffect, useState } from 'react'
import { refocusWindow } from '../lib/refocusWindow'

interface RenameModalProps {
  initialTitle: string
  onSave: (title: string) => void
  onClose: () => void
}

export function RenameModal({ initialTitle, onSave, onClose }: RenameModalProps) {
  const [title, setTitle] = useState(initialTitle)

  useEffect(() => {
    setTitle(initialTitle)
  }, [initialTitle])

  const submit = () => {
    onSave(title.trim() || 'Untitled')
  }

  const close = () => {
    onClose()
    refocusWindow()
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div
        className="modal"
        role="dialog"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h3>Rename card</h3>
        <label className="field">
          <span className="field__label">Title</span>
          <input
            className="field__control"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                submit()
                close()
              }
            }}
            autoFocus
          />
        </label>
        <div className="modal__actions">
          <button type="button" className="btn" onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              submit()
              close()
            }}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}
