import { useEffect, useState } from 'react'
import {
  COLOR_SATURATION,
  kanbanColumnAccent
} from '../../shared/roadmapColors'
import { refocusWindow } from '../lib/refocusWindow'

interface KanbanColumnColorModalProps {
  initialHue: number
  onSave: (hue: number) => void
  onClose: () => void
}

export function KanbanColumnColorModal({
  initialHue,
  onSave,
  onClose
}: KanbanColumnColorModalProps) {
  const [hue, setHue] = useState(initialHue)
  const [previewBg, setPreviewBg] = useState('')

  useEffect(() => {
    setHue(initialHue)
  }, [initialHue])

  useEffect(() => {
    setPreviewBg(kanbanColumnAccent(hue))
  }, [hue])

  const close = () => {
    onClose()
    refocusWindow()
  }

  const submit = () => {
    onSave(hue)
    close()
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="modal" role="dialog" onMouseDown={(e) => e.stopPropagation()}>
        <h3>Column colour</h3>
        <label className="field">
          <span className="field__label">Hue</span>
          <input
            type="range"
            className="field__control"
            min={0}
            max={360}
            value={hue}
            onChange={(e) => setHue(Number(e.target.value))}
            autoFocus
          />
          <div className="field__color-preview" style={{ background: previewBg }} />
          <span className="field__hint">
            Column accent uses hue at {COLOR_SATURATION}% saturation for borders and the title
            banner.
          </span>
        </label>
        <div className="modal__actions">
          <button type="button" className="btn" onClick={close}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={submit}>
            Save
          </button>
        </div>
      </div>
    </div>
  )
}
