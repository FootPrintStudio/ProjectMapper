import { useState, type CSSProperties } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { KanbanColumn as KanbanColumnType, Task } from '../../../shared/schema'
import { kanbanColumnAccent } from '../../../shared/roadmapColors'
import {
  countTasksInKanbanColumn,
  getKanbanColumnProgress
} from '../../../shared/projectModel'
import { HeaderSummary } from '../../components/HeaderSummary'
import { useProjectStore } from '../../store/projectStore'
import type { KanbanColDragData, KanbanDropData } from '../../dnd/types'
import { kanbanColumnDomId } from '../../lib/navigation'
import { kanbanTaskDragId } from '../../dnd/taskDragId'
import { useTabActive } from '../../dnd/useTabActive'
import { TaskCard } from '../../components/TaskCard'
import { ContextMenu } from '../../ui/ContextMenu'
import { KanbanColumnColorModal } from '../../ui/KanbanColumnColorModal'
import { requestConfirm, requestNotice } from '../../store/confirmStore'

interface KanbanColumnProps {
  column: KanbanColumnType
  tasks: Task[]
}

function SortableColumnHeader({ column }: { column: KanbanColumnType }) {
  const [editingColor, setEditingColor] = useState(false)
  const updateKanbanColumn = useProjectStore((s) => s.updateKanbanColumn)
  const setCompleteColumn = useProjectStore((s) => s.setCompleteColumn)
  const removeKanbanColumn = useProjectStore((s) => s.removeKanbanColumn)
  const setReopenKanbanColumn = useProjectStore((s) => s.setReopenKanbanColumn)
  const project = useProjectStore((s) => s.project)

  const tabActive = useTabActive('kanban')
  const dragData: KanbanColDragData = { kind: 'kanban-col', colId: column.id }
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `kcol-${column.id}`,
    data: dragData,
    disabled: !tabActive
  })

  const wrapStyle: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1
  }

  const taskCount = countTasksInKanbanColumn(project, column.id)
  const isReopenColumn = project.reopen_kanban_column_id === column.id
  const { total, complete } = getKanbanColumnProgress(project, column.id)
  const summaryLabel =
    column.is_complete || total === 0
      ? String(taskCount)
      : `${complete}/${total}`
  const summaryTitle =
    total === 0
      ? 'No tasks in column'
      : column.is_complete
        ? `${taskCount} task${taskCount === 1 ? '' : 's'} in column`
        : `${complete} of ${total} tasks complete (${Math.round((complete / total) * 100)}%)`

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
              value={column.title}
              onChange={(e) => updateKanbanColumn(column.id, { title: e.target.value })}
              onClick={(e) => e.stopPropagation()}
            />
          </div>
          <div className="kanban-column__header-meta">
            <HeaderSummary label={summaryLabel} title={summaryTitle} />
            <div className="header-actions">
              {!column.is_complete && (
                <button
                  type="button"
                  className={`icon-btn kanban-column__reopen-btn ${isReopenColumn ? 'kanban-column__reopen-btn--active' : ''}`}
                  title={
                    isReopenColumn
                      ? 'Reopen tasks land here (active)'
                      : 'Set as reopen column for incomplete tasks'
                  }
                  onClick={(e) => {
                    e.stopPropagation()
                    setReopenKanbanColumn(isReopenColumn ? null : column.id)
                  }}
                >
                  ↩
                </button>
              )}
              <button
                type="button"
                className="icon-btn kanban-column__color-btn"
                title="Column colour"
                onClick={(e) => {
                  e.stopPropagation()
                  setEditingColor(true)
                }}
              >
                ✎
              </button>
              <label title="Complete column">
                <input
                  type="radio"
                  name="complete-col"
                  checked={column.is_complete}
                  onChange={() => setCompleteColumn(column.id)}
                  onClick={(e) => e.stopPropagation()}
                />
              </label>
              {taskCount === 0 && project.kanban_columns.length > 1 && (
                <button
                  type="button"
                  className="icon-btn"
                  title="Remove column"
                  onClick={(e) => {
                    e.stopPropagation()
                    if (column.is_complete) {
                      void requestNotice(
                        'The Complete column cannot be deleted. Mark another column as Complete first (the radio button in its header), then delete this one.',
                        'Cannot delete column'
                      )
                      return
                    }
                    void requestConfirm('Delete this kanban column?').then((ok) => {
                      if (ok) removeKanbanColumn(column.id)
                    })
                  }}
                >
                  ×
                </button>
              )}
              {taskCount > 0 && project.kanban_columns.length > 1 && (
                <button
                  type="button"
                  className="icon-btn"
                  title="Remove column (moves tasks)"
                  onClick={(e) => {
                    e.stopPropagation()
                    if (column.is_complete) {
                      void requestNotice(
                        'The Complete column cannot be deleted. Mark another column as Complete first (the radio button in its header), then delete this one.',
                        'Cannot delete column'
                      )
                      return
                    }
                    const other = project.kanban_columns.find((c) => c.id !== column.id)
                    if (!other) return
                    void requestConfirm(
                      `Delete this kanban column? Tasks will move to "${other.title}".`
                    ).then((ok) => {
                      if (ok) removeKanbanColumn(column.id, other.id)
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
          initialHue={column.hue}
          onSave={(hue) => updateKanbanColumn(column.id, { hue })}
          onClose={() => setEditingColor(false)}
        />
      )}
    </>
  )
}

export function KanbanColumnView({ column, tasks }: KanbanColumnProps) {
  const addTaskInKanbanColumn = useProjectStore((s) => s.addTaskInKanbanColumn)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)

  const tabActive = useTabActive('kanban')
  const dropData: KanbanDropData = { kind: 'kanban-drop', columnId: column.id, tab: 'kanban' }
  const { setNodeRef, isOver } = useDroppable({
    id: `kcol-drop-${column.id}`,
    data: dropData,
    disabled: !tabActive
  })

  const taskIds = tasks.map((t) => kanbanTaskDragId(t.id))

  const columnStyle: CSSProperties = {
    '--kanban-accent': kanbanColumnAccent(column.hue)
  } as CSSProperties

  const onContextMenu = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.kanban-card')) return
    e.preventDefault()
    setMenu({ x: e.clientX, y: e.clientY })
  }

  return (
    <div
      id={kanbanColumnDomId(column.id)}
      className={`kanban-column ${column.is_complete ? 'kanban-column--complete' : ''}`}
      style={columnStyle}
    >
      <SortableColumnHeader column={column} />
      <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={`kanban-column__cards ${isOver ? 'drop-target--over' : ''}`}
          onContextMenu={onContextMenu}
        >
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} />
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
              label: 'New task in column',
              onClick: () => addTaskInKanbanColumn(column.id)
            }
          ]}
        />
      )}
    </div>
  )
}
