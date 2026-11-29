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
  const selectedCardId = useProjectStore((s) => s.selectedCardId)
  const activeTab = useProjectStore((s) => s.activeTab)
  const focusedCardId = useProjectStore((s) => s.focusedCardId)
  const sidePanelWidth = useProjectStore((s) => s.sidePanelWidth)
  const setSidePanelWidth = useProjectStore((s) => s.setSidePanelWidth)
  const selectCard = useProjectStore((s) => s.selectCard)
  const openCardPage = useProjectStore((s) => s.openCardPage)
  const dragging = useRef(false)
  const [focusMode, setFocusMode] = useState(() => readBoolPref(SCRATCHPAD_FOCUS_KEY, false))

  const onMouseDown = useCallback(() => {
    dragging.current = true
    const onMove = (e: MouseEvent) => {
      if (!dragging.current) return
      const newW = window.innerWidth - e.clientX
      setSidePanelWidth(Math.max(300, Math.min(640, newW)))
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

  if (!selectedCardId) return null
  if (activeTab === 'card' && selectedCardId === focusedCardId) return null

  return (
    <div className="side-panel-wrap" style={{ width: sidePanelWidth }}>
      <div className="side-panel-resize" onMouseDown={onMouseDown} />
      <div
        className={`side-panel task-panel ${focusMode ? 'task-panel--focus' : ''}`}
        style={{ width: sidePanelWidth }}
      >
        <div className="panel-bar">
          <button type="button" className="icon-btn" onClick={() => selectCard(null)}>
            Close panel
          </button>
          <div className="panel-bar__actions">
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => openCardPage(selectedCardId)}
              title="Open dedicated Card Page"
            >
              Card Page ↗
            </button>
            <button type="button" className="btn btn--sm" onClick={toggleFocusMode}>
              {focusMode ? 'Show details' : 'Focus scratchpad'}
            </button>
          </div>
        </div>
        {!focusMode && <TaskMeta cardId={selectedCardId} mode="panel" />}
        <Scratchpad cardId={selectedCardId} scope="panel" />
      </div>
    </div>
  )
}
