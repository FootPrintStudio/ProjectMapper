import { useState, type CSSProperties } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Card, TaskState } from '../../../shared/schema'
import { kanbanColumnAccent } from '../../../shared/roadmapColors'
import { countTasksInState, getTaskStateProgress } from '../../../shared/projectModel'
import { HeaderSummary } from '../../components/HeaderSummary'
import { useProjectStore } from '../../store/projectStore'
import type { KanbanDropData, TaskStateDragData } from '../../dnd/types'
import { kanbanColumnDomId } from '../../lib/navigation'
import { kanbanCardDragId } from '../../dnd/taskDragId'
import { useTabActive } from '../../dnd/useTabActive'
import { TaskCard } from '../../components/TaskCard'
import { ContextMenu } from '../../ui/ContextMenu'
import { KanbanColumnColorModal } from '../../ui/KanbanColumnColorModal'
import { requestConfirm } from '../../store/confirmStore'

interface KanbanColumnProps {
  state: TaskState
  cards: Card[]
}

function SortableStateHeader({ state }: { state: TaskState }) {
  const [editingColor, setEditingColor] = useState(false)
  const updateTaskState = useProjectStore((s) => s.updateTaskState)
  const setCompleteState = useProjectStore((s) => s.setCompleteState)
  const toggleActiveState = useProjectStore((s) => s.toggleActiveState)
  const removeTaskState = useProjectStore((s) => s.removeTaskState)
  const setReopenTaskState = useProjectStore((s) => s.setReopenTaskState)
  const project = useProjectStore((s) => s.project)

  const tabActive = useTabActive('kanban')
  const dragData: TaskStateDragData = { kind: 'task-state', stateId: state.id }
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `state-${state.id}`,
    data: dragData,
    disabled: !tabActive
  })

  const wrapStyle: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1
  }

  const taskCount = countTasksInState(project, state.id)
  const isReopenState = project.reopen_task_state_id === state.id
  const { total, complete } = getTaskStateProgress(project, state.id)
  const summaryLabel =
    state.is_complete || total === 0
      ? String(taskCount)
      : `${complete}/${total}`
  const summaryTitle =
    total === 0
      ? 'No Task cards in this state'
      : state.is_complete
        ? `${taskCount} completed Task card${taskCount === 1 ? '' : 's'}`
        : `${taskCount} Task card${taskCount === 1 ? '' : 's'} in state${state.is_active ? ' (Active in Sequence)' : ''}`

  return (
    <>
      <div ref={setNodeRef} style={wrapStyle} className="kanban-column__header-wrap">
        <div
          className="kanban-column__header header-surface"
          {...listeners}
          {...attributes}
        >
          <div className="kanban-column__title-banner">
            <input
              className="kanban-column__title header-title"
              value={state.title}
              onChange={(e) => updateTaskState(state.id, { title: e.target.value })}
              onClick={(e) => e.stopPropagation()}
            />
          </div>
          <div className="kanban-column__header-meta">
            <div className="kanban-column__summary-group">
              <HeaderSummary label={summaryLabel} title={summaryTitle} />
              {state.is_active && (
                <span className="state-role-chip state-role-chip--active" title="Feeds Active Now in Sequence">
                  Active
                </span>
              )}
              {state.is_complete && (
                <span className="state-role-chip state-role-chip--complete" title="Completion Task State">
                  Complete
                </span>
              )}
            </div>
            <div className="header-actions">
              {!state.is_complete && (
                <button
                  type="button"
                  className={`icon-btn kanban-column__active-btn ${state.is_active ? 'kanban-column__reopen-btn--active' : ''}`}
                  title={
                    state.is_active
                      ? 'Active state in Sequence (click to mark queued)'
                      : 'Mark as Active state for Sequence view'
                  }
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleActiveState(state.id)
                  }}
                >
                  ●
                </button>
              )}
              {!state.is_complete && (
                <button
                  type="button"
                  className={`icon-btn kanban-column__reopen-btn ${isReopenState ? 'kanban-column__reopen-btn--active' : ''}`}
                  title={
                    isReopenState
                      ? 'Reopened tasks land here (active)'
                      : 'Set as reopen state for incomplete tasks'
                  }
                  onClick={(e) => {
                    e.stopPropagation()
                    setReopenTaskState(isReopenState ? null : state.id)
                  }}
                >
                  ↩
                </button>
              )}
              <button
                type="button"
                className="icon-btn kanban-column__color-btn"
                title="Task State colour"
                onClick={(e) => {
                  e.stopPropagation()
                  setEditingColor(true)
                }}
              >
                ✎
              </button>
              <label title="Mark as Complete state">
                <input
                  type="radio"
                  name="complete-state"
                  checked={state.is_complete}
                  onChange={() => setCompleteState(state.id)}
                  onClick={(e) => e.stopPropagation()}
                />
              </label>
              {!state.is_complete && taskCount === 0 && project.task_states.length > 1 && (
                <button
                  type="button"
                  className="icon-btn"
                  title="Remove Task State"
                  onClick={(e) => {
                    e.stopPropagation()
                    void requestConfirm('Delete this Task State?').then((ok) => {
                      if (ok) removeTaskState(state.id)
                    })
                  }}
                >
                  ×
                </button>
              )}
              {!state.is_complete && taskCount > 0 && project.task_states.length > 1 && (
                <button
                  type="button"
                  className="icon-btn"
                  title="Remove Task State (moves Task cards)"
                  onClick={(e) => {
                    e.stopPropagation()
                    const other =
                      project.task_states.find((s) => s.id !== state.id && !s.is_complete) ??
                      project.task_states.find((s) => s.id !== state.id)
                    if (!other) return
                    void requestConfirm(
                      `Delete this Task State? Tasks will move to "${other.title}".`
                    ).then((ok) => {
                      if (ok) removeTaskState(state.id, other.id)
                    })
                  }}
                >
                  ×
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      {editingColor && (
        <KanbanColumnColorModal
          initialHue={state.hue}
          onSave={(hue) => updateTaskState(state.id, { hue })}
          onClose={() => setEditingColor(false)}
        />
      )}
    </>
  )
}

export function KanbanColumnView({ state, cards }: KanbanColumnProps) {
  const addTaskInState = useProjectStore((s) => s.addTaskInState)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)

  const tabActive = useTabActive('kanban')
  const dropData: KanbanDropData = { kind: 'kanban-drop', stateId: state.id, tab: 'kanban' }
  const { setNodeRef, isOver } = useDroppable({
    id: `state-drop-${state.id}`,
    data: dropData,
    disabled: !tabActive
  })

  const cardIds = cards.map((c) => kanbanCardDragId(c.id))

  const columnStyle: CSSProperties = {
    '--kanban-accent': kanbanColumnAccent(state.hue)
  } as CSSProperties

  const onContextMenu = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.kanban-card')) return
    e.preventDefault()
    setMenu({ x: e.clientX, y: e.clientY })
  }

  return (
    <div
      id={kanbanColumnDomId(state.id)}
      className={`kanban-column ${state.is_complete ? 'kanban-column--complete' : ''} ${state.is_active ? 'kanban-column--active' : ''}`}
      style={columnStyle}
    >
      <SortableStateHeader state={state} />
      <SortableContext items={cardIds} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={`kanban-column__cards ${isOver ? 'drop-target--over' : ''}`}
          onContextMenu={onContextMenu}
        >
          {cards.map((card) => (
            <TaskCard key={card.id} card={card} source="kanban" />
          ))}
        </div>
      </SortableContext>
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={[
            {
              label: 'New Task card in state',
              onClick: () => addTaskInState(state.id)
            }
          ]}
        />
      )}
    </div>
  )
}
