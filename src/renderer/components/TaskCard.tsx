import { useDraggable } from '@dnd-kit/core'
import type { Task } from '../../shared/schema'
import { useTaskContextMenu } from '../hooks/useTaskContextMenu'
import { isTaskComplete, isTaskOnRoadmap } from '../../shared/projectModel'
import { kanbanTaskDragId, roadmapTaskDragId } from '../dnd/taskDragId'
import { useProjectStore } from '../store/projectStore'
import type { TaskDragData } from '../dnd/types'
import { TaskCardContent } from './TaskCardContent'

interface TaskCardProps {
  task: Task
  source?: 'kanban' | 'roadmap'
}

export function TaskCard({ task, source = 'kanban' }: TaskCardProps) {
  const project = useProjectStore((s) => s.project)
  const selectedTaskId = useProjectStore((s) => s.selectedTaskId)
  const selectTask = useProjectStore((s) => s.selectTask)
  const toggleTaskComplete = useProjectStore((s) => s.toggleTaskComplete)
  const navigateToRoadmapCell = useProjectStore((s) => s.navigateToRoadmapCell)
  const navigateToKanbanColumn = useProjectStore((s) => s.navigateToKanbanColumn)

  const complete = isTaskComplete(project, task)
  const dragData: TaskDragData = { kind: 'task', taskId: task.id, source }
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: source === 'roadmap' ? roadmapTaskDragId(task.id) : kanbanTaskDragId(task.id),
    data: dragData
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

  return (
    <>
      <div
        ref={setNodeRef}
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
}

export function TaskCardOverlay({ task, source = 'kanban' }: TaskCardOverlayProps) {
  const project = useProjectStore((s) => s.project)
  const complete = isTaskComplete(project, task)

  return (
    <div
      className={`kanban-card drag-overlay-card ${complete ? 'kanban-card--complete' : ''}`}
    >
      <TaskCardContent task={task} project={project} source={source} />
    </div>
  )
}
