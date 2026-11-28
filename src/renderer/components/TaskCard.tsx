import type { CSSProperties } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Task } from '../../shared/schema'
import { useTaskContextMenu } from '../hooks/useTaskContextMenu'
import { isTaskComplete, isTaskOnRoadmap } from '../../shared/projectModel'
import { taskDragIdForSurface } from '../dnd/taskDragId'
import { useTabActive } from '../dnd/useTabActive'
import { useProjectStore } from '../store/projectStore'
import type { TaskDragData, TaskSurface } from '../dnd/types'
import { TaskCardContent } from './TaskCardContent'

interface TaskCardProps {
  task: Task
  source?: 'kanban' | 'roadmap'
  /** Where the card is rendered. Unplaced-tray cards are draggable but not drop targets. */
  surface?: TaskSurface
}

export function TaskCard({ task, source = 'kanban', surface }: TaskCardProps) {
  const project = useProjectStore((s) => s.project)
  const selectedTaskId = useProjectStore((s) => s.selectedTaskId)
  const selectTask = useProjectStore((s) => s.selectTask)
  const toggleTaskComplete = useProjectStore((s) => s.toggleTaskComplete)
  const navigateToRoadmapCell = useProjectStore((s) => s.navigateToRoadmapCell)
  const navigateToKanbanColumn = useProjectStore((s) => s.navigateToKanbanColumn)

  const resolvedSurface: TaskSurface = surface ?? source
  const isTray = resolvedSurface.startsWith('unplaced-')
  const tabActive = useTabActive(source)

  const complete = isTaskComplete(project, task)
  const dragData: TaskDragData = {
    kind: 'task',
    taskId: task.id,
    source,
    surface: resolvedSurface
  }
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: taskDragIdForSurface(resolvedSurface, task.id),
    data: dragData,
    disabled: tabActive ? (isTray ? { droppable: true } : false) : true
  })

  const { onContextMenu, overlays } = useTaskContextMenu(task.id, task.title, source)

  const stopBubble = (e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation()
  }

  const onRoadmapNavigate =
    source === 'kanban' && isTaskOnRoadmap(task)
      ? () => {
          if (task.roadmap_row_id && task.roadmap_column_id) {
            navigateToRoadmapCell(task.id, task.roadmap_row_id, task.roadmap_column_id)
          }
        }
      : undefined

  const onKanbanNavigate =
    source === 'roadmap'
      ? () => navigateToKanbanColumn(task.id, task.kanban_column_id)
      : undefined

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition
  }

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        data-task-id={task.id}
        className={`kanban-card ${complete ? 'kanban-card--complete' : ''} ${selectedTaskId === task.id ? 'selected' : ''} ${isDragging ? 'is-dragging' : ''}`}
        onClick={() => selectTask(task.id)}
        onContextMenu={onContextMenu}
        {...listeners}
        {...attributes}
      >
        <div className="kanban-card__layout">
          <label
            className="kanban-card__complete-check"
            title={complete ? 'Mark incomplete' : 'Mark complete'}
            onClick={stopBubble}
            onPointerDown={stopBubble}
          >
            <input
              type="checkbox"
              checked={complete}
              onChange={() => toggleTaskComplete(task.id)}
              onClick={stopBubble}
              onPointerDown={stopBubble}
            />
          </label>
          <div className="kanban-card__body">
            <TaskCardContent
              task={task}
              project={project}
              source={source}
              onRoadmapNavigate={onRoadmapNavigate}
              onKanbanNavigate={onKanbanNavigate}
            />
          </div>
        </div>
      </div>
      {overlays}
    </>
  )
}

interface TaskCardOverlayProps {
  task: Task
  source?: 'kanban' | 'roadmap'
  /** True while the pointer is not over any valid drop target. */
  noDrop?: boolean
}

export function TaskCardOverlay({ task, source = 'kanban', noDrop = false }: TaskCardOverlayProps) {
  const project = useProjectStore((s) => s.project)
  const complete = isTaskComplete(project, task)

  return (
    <div
      className={`kanban-card drag-overlay-card ${complete ? 'kanban-card--complete' : ''} ${noDrop ? 'drag-overlay-card--no-drop' : ''}`}
    >
      <TaskCardContent task={task} project={project} source={source} />
    </div>
  )
}
