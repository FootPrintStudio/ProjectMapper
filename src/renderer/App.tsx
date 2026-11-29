import { useEffect, useState } from 'react'
import { CARD_TYPES, CARD_TYPE_LABELS } from '../shared/schema'
import { titleFromFilePath } from '../shared/filePath'
import { useProjectStore } from './store/projectStore'
import { useSearchStore } from './store/searchStore'
import { useFileOps } from './hooks/useFileOps'
import { AppDndProvider } from './dnd/DndProvider'
import { KanbanBoard } from './features/kanban/KanbanBoard'
import { RoadmapGrid } from './features/roadmap/RoadmapGrid'
import { DecksView } from './features/decks/DecksView'
import { SequenceView } from './features/sequence/SequenceView'
import { CardPageView } from './features/card-page/CardPageView'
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
  const selectedCardId = useProjectStore((s) => s.selectedCardId)
  const focusedCardId = useProjectStore((s) => s.focusedCardId)
  const addCard = useProjectStore((s) => s.addCard)
  const openSearch = useSearchStore((s) => s.openSearch)
  const [newMenuOpen, setNewMenuOpen] = useState(false)

  const { save, saveAs, open, newProject, filePath, dirty, saveStatus } = useFileOps()
  useKeyboardShortcuts()

  useEffect(() => {
    if (!undoToast) return
    const t = setTimeout(() => setUndoToast(null), 2000)
    return () => clearTimeout(t)
  }, [undoToast, setUndoToast])

  const displayTitle = filePath ? titleFromFilePath(filePath) : project.title
  const focusedCard = project.cards.find((c) => c.id === focusedCardId)

  const saveStatusLabel =
    saveStatus === 'saving'
      ? 'Saving…'
      : saveStatus === 'saved'
        ? 'Saved'
        : saveStatus === 'error'
          ? 'Save failed'
          : null

  const showSidePanel =
    Boolean(selectedCardId) && !(activeTab === 'card' && selectedCardId === focusedCardId)

  return (
    <AppDndProvider>
      <div className="app" onClick={() => newMenuOpen && setNewMenuOpen(false)}>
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

          <div className="toolbar__divider" />

          <div
            className="toolbar__dropdown-wrap"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="btn"
              onClick={() => setNewMenuOpen((v) => !v)}
            >
              + New Card ▾
            </button>
            {newMenuOpen && (
              <div className="toolbar__dropdown" role="menu">
                {CARD_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className="context-menu__item"
                    role="menuitem"
                    onClick={() => {
                      addCard({ cardType: t })
                      setNewMenuOpen(false)
                    }}
                  >
                    + {CARD_TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className="btn"
            onClick={openSearch}
            title="Find card (Ctrl+K)"
          >
            Find Card (Ctrl+K)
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
            title="Dev Channels × Dev Stages (Ctrl+1)"
          >
            Roadmap
          </button>
          <button
            type="button"
            className={`tab-bar__tab ${activeTab === 'kanban' ? 'active' : ''}`}
            onClick={() => setActiveTab('kanban')}
            title="Task States board (Ctrl+2)"
          >
            Kanban
          </button>
          <button
            type="button"
            className={`tab-bar__tab ${activeTab === 'decks' ? 'active' : ''}`}
            onClick={() => setActiveTab('decks')}
            title="Card Decks by Category, Channel, Stage, or Type (Ctrl+3)"
          >
            Decks ({project.cards.length})
          </button>
          <button
            type="button"
            className={`tab-bar__tab ${activeTab === 'sequence' ? 'active' : ''}`}
            onClick={() => setActiveTab('sequence')}
            title="Prioritized active task sequence (Ctrl+4)"
          >
            Sequence
          </button>
          <button
            type="button"
            className={`tab-bar__tab ${activeTab === 'card' ? 'active' : ''}`}
            onClick={() => setActiveTab('card')}
            title="Dedicated Card Page & Scratchpad workspace (Ctrl+5)"
          >
            Card Page{focusedCard ? ` · ${focusedCard.title}` : ''}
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
            <div className={activeTab === 'decks' ? '' : 'main-content--hidden'}>
              <DecksView />
            </div>
            <div className={activeTab === 'sequence' ? '' : 'main-content--hidden'}>
              <SequenceView />
            </div>
            <div className={activeTab === 'card' ? '' : 'main-content--hidden'}>
              <CardPageView />
            </div>
          </div>
          {showSidePanel && <SidePanel />}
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
