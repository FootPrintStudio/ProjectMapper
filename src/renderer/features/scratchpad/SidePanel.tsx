import { useCallback, useRef, useState } from 'react'
import { useProjectStore } from '../../store/projectStore'
import {
  readBoolPref,
  SCRATCHPAD_FOCUS_KEY,
  writeBoolPref
} from '../../lib/scratchpadPreferences'
import { TaskMeta } from './TaskMeta'
import { Scratchpad } from './Scratchpad'

export function SidePanel() {
  const selectedTaskId = useProjectStore((s) => s.selectedTaskId)
  const sidePanelWidth = useProjectStore((s) => s.sidePanelWidth)
  const setSidePanelWidth = useProjectStore((s) => s.setSidePanelWidth)
  const selectTask = useProjectStore((s) => s.selectTask)
  const dragging = useRef(false)
  const [focusMode, setFocusMode] = useState(() => readBoolPref(SCRATCHPAD_FOCUS_KEY, false))

  const onMouseDown = useCallback(() => {
    dragging.current = true
    const onMove = (e: MouseEvent) => {
      if (!dragging.current) return
      const newW = window.innerWidth - e.clientX
      setSidePanelWidth(Math.max(280, Math.min(600, newW)))
    }
    const onUp = () => {
      dragging.current = false
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }, [setSidePanelWidth])

  const toggleFocusMode = () => {
    setFocusMode((prev) => {
      const next = !prev
      writeBoolPref(SCRATCHPAD_FOCUS_KEY, next)
      return next
    })
  }

  if (!selectedTaskId) return null

  return (
    <div className="side-panel-wrap" style={{ width: sidePanelWidth + 5 }}>
      <div className="side-panel-resize" onMouseDown={onMouseDown} />
      <div
        className={`side-panel task-panel ${focusMode ? 'task-panel--focus' : ''}`}
        style={{ width: sidePanelWidth }}
      >
        <div className="panel-bar">
          <button type="button" className="icon-btn" onClick={() => selectTask(null)}>
            Close panel
          </button>
          <button type="button" className="btn" onClick={toggleFocusMode}>
            {focusMode ? 'Show details' : 'Focus scratchpad'}
          </button>
        </div>
        {!focusMode && <TaskMeta taskId={selectedTaskId} />}
        <Scratchpad taskId={selectedTaskId} />
      </div>
    </div>
  )
}
