/** Unique draggable ids per surface — avoids duplicate registrants when both tabs are mounted. */
export function kanbanTaskDragId(taskId: string): string {
  return `kanban-task-${taskId}`
}

export function roadmapTaskDragId(taskId: string): string {
  return `roadmap-task-${taskId}`
}

export function taskIdFromDragId(id: string | number): string | null {
  const s = String(id)
  const prefixed = s.match(/^(?:kanban|roadmap)-task-(.+)$/)
  if (prefixed) return prefixed[1]
  if (s.startsWith('task-')) return s.slice(5)
  return null
}
