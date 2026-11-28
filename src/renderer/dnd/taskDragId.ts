import type { TaskSurface } from './types'

/** Unique draggable ids per surface — every mounted card must have a distinct dnd id. */
export function kanbanTaskDragId(taskId: string): string {
  return `kanban-task-${taskId}`
}

export function roadmapTaskDragId(taskId: string): string {
  return `roadmap-task-${taskId}`
}

export function unplacedTaskDragId(tab: 'kanban' | 'roadmap', taskId: string): string {
  return `unplaced-${tab}-task-${taskId}`
}

export function taskDragIdForSurface(surface: TaskSurface, taskId: string): string {
  switch (surface) {
    case 'roadmap':
      return roadmapTaskDragId(taskId)
    case 'unplaced-kanban':
      return unplacedTaskDragId('kanban', taskId)
    case 'unplaced-roadmap':
      return unplacedTaskDragId('roadmap', taskId)
    default:
      return kanbanTaskDragId(taskId)
  }
}

export function taskIdFromDragId(id: string | number): string | null {
  const s = String(id)
  const prefixed = s.match(/^(?:unplaced-)?(?:kanban|roadmap)-task-(.+)$/)
  if (prefixed) return prefixed[1]
  if (s.startsWith('task-')) return s.slice(5)
  return null
}
