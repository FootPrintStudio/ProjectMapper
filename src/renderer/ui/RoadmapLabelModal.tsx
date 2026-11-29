import { useEffect, useState } from 'react'
import {
  COLOR_SATURATION,
  columnHeaderColor,
  rowHeaderColor
} from '../../shared/roadmapColors'
import { refocusWindow } from '../lib/refocusWindow'

export interface ColumnEditResult {
  title: string
  description: string
  value: number
}

export interface RowEditResult {
  title: string
  description: string
  hue: number
}

interface RoadmapLabelModalProps {
  kind: 'column' | 'row'
  initialTitle: string
  initialDescription?: string
  initialValue?: number
  initialHue?: number
  onSave: (result: ColumnEditResult | RowEditResult) => void
  onClose: () => void
}

export function RoadmapLabelModal({
  kind,
  initialTitle,
  initialDescription = '',
  initialValue = 92,
  initialHue = 210,
  onSave,
  onClose
}: RoadmapLabelModalProps) {
  const [name, setName] = useState(initialTitle)
  const [desc, setDesc] = useState(initialDescription)
  const [colorValue, setColorValue] = useState(kind === 'column' ? initialValue : initialHue)
  const [previewBg, setPreviewBg] = useState('')

  useEffect(() => {
    setName(initialTitle)
    setDesc(initialDescription)
    setColorValue(kind === 'column' ? initialValue : initialHue)
  }, [initialTitle, initialDescription, initialValue, initialHue, kind])

  useEffect(() => {
    setPreviewBg(
      kind === 'column'
        ? columnHeaderColor(colorValue)
        : rowHeaderColor(colorValue)
    )
  }, [kind, colorValue])

  const close = () => {
    onClose()
    refocusWindow()
  }

  const submit = () => {
    const title = name.trim() || 'Untitled'
    if (kind === 'column') {
      onSave({ title, description: desc, value: colorValue })
    } else {
      onSave({ title, description: desc, hue: colorValue })
    }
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
        <h3>{kind === 'column' ? 'Edit Dev Stage' : 'Edit Dev Channel'}</h3>
        <label className="field">
          <span className="field__label">Title</span>
          <input
            className="field__control"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </label>
        <label className="field">
          <span className="field__label">Description</span>
          <textarea
            className="field__control"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            rows={3}
          />
        </label>
        <label className="field">
          <span className="field__label">
            {kind === 'column' ? 'Stage Lightness (grayscale)' : 'Channel Hue'}
          </span>
          <input
            type="range"
            className="field__control"
            min={0}
            max={kind === 'column' ? 100 : 360}
            value={colorValue}
            onChange={(e) => setColorValue(Number(e.target.value))}
          />
          <div className="field__color-preview" style={{ background: previewBg }} />
          <span className="field__hint">
            {kind === 'column'
              ? 'Dev Stages use grayscale lightness (0% = black, 100% = white).'
              : `Dev Channels use hue at ${COLOR_SATURATION}% saturation. Cells blend Channel hue with Stage lightness.`}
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
