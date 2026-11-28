import { useEffect } from 'react'
import { titleFromFilePath } from '../shared/filePath'
import { useProjectStore } from './store/projectStore'
import { useFileOps } from './hooks/useFileOps'
import { AppDndProvider } from './dnd/DndProvider'
import { KanbanBoard } from './features/kanban/KanbanBoard'
import { RoadmapGrid } from './features/roadmap/RoadmapGrid'
import { SidePanel } from './features/scratchpad/SidePanel'
import { ConfirmDialog } from './ui/ConfirmDialog'
import { TaskSearchPalette } from './ui/TaskSearchPalette'
import { UpdateDialog } from './ui/UpdateDialog'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'

export function App() {
  const project = useProjectStore((s) => s.project)
  const activeTab = useProjectStore((s) => s.activeTab)
  const setActiveTab = useProjectStore((s) => s.setActiveTab)
  const blockerWarning = useProjectStore((s) => s.blockerWarning)
  const setBlockerWarning = useProjectStore((s) => s.setBlockerWarning)
  const undoToast = useProjectStore((s) => s.undoToast)
  const setUndoToast = useProjectStore((s) => s.setUndoToast)
  const selectedTaskId = useProjectStore((s) => s.selectedTaskId)

  const { save, saveAs, open, newProject, filePath, dirty, saveStatus } = useFileOps()
  useKeyboardShortcuts()

  useEffect(() => {
    if (!undoToast) return
    const t = setTimeout(() => setUndoToast(null), 2000)
    return () => clearTimeout(t)
  }, [undoToast, setUndoToast])
  const displayTitle = filePath ? titleFromFilePath(filePath) : project.title

  const saveStatusLabel =
    saveStatus === 'saving'
      ? 'Saving…'
      : saveStatus === 'saved'
        ? 'Saved'
        : saveStatus === 'error'
          ? 'Save failed'
          : null

  return (
    <AppDndProvider>
      <div className="app">
        <header className="toolbar">
          <button type="button" className="btn" onClick={newProject}>
            New
          </button>
          <button type="button" className="btn" onClick={open}>
            Open
          </button>
          <button type="button" className="btn btn--primary" onClick={save}>
            Save
          </button>
          <button type="button" className="btn" onClick={saveAs}>
            Save As
          </button>
          <span className="toolbar__title">
            {displayTitle}
            {saveStatusLabel ? (
              <span
                className={`toolbar__save-status toolbar__save-status--${saveStatus}`}
              >
                {' '}
                · {saveStatusLabel}
              </span>
            ) : (
              dirty && <span className="toolbar__dirty"> ·</span>
            )}
          </span>
        </header>

        <nav className="tab-bar">
          <button
            type="button"
            className={`tab-bar__tab ${activeTab === 'roadmap' ? 'active' : ''}`}
            onClick={() => setActiveTab('roadmap')}
          >
            Roadmap
          </button>
          <button
            type="button"
            className={`tab-bar__tab ${activeTab === 'kanban' ? 'active' : ''}`}
            onClick={() => setActiveTab('kanban')}
          >
            Kanban
          </button>
        </nav>

        <div className="main-area">
          <div className="main-content">
            <div className={activeTab === 'roadmap' ? '' : 'main-content--hidden'}>
              <RoadmapGrid />
            </div>
            <div className={activeTab === 'kanban' ? '' : 'main-content--hidden'}>
              <KanbanBoard />
            </div>
          </div>
          {selectedTaskId && <SidePanel />}
        </div>

        {blockerWarning && (
          <div className="toast toast--warn" role="alert">
            {blockerWarning}
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setBlockerWarning(null)}
            >
              Dismiss
            </button>
          </div>
        )}

        {undoToast && (
          <div className="toast toast--info" role="status">
            {undoToast}
          </div>
        )}

        <ConfirmDialog />
        <TaskSearchPalette />
        <UpdateDialog />
      </div>
    </AppDndProvider>
  )
}
