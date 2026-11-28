export type DragKind = 'task' | 'roadmap-row' | 'roadmap-col' | 'kanban-col'

export interface TaskDragData {
  kind: 'task'
  taskId: string
  source: 'kanban' | 'roadmap'
}

export interface RoadmapRowDragData {
  kind: 'roadmap-row'
  rowId: string
}

export interface RoadmapColDragData {
  kind: 'roadmap-col'
  colId: string
}

export interface KanbanColDragData {
  kind: 'kanban-col'
  colId: string
}

export type DragData = TaskDragData | RoadmapRowDragData | RoadmapColDragData | KanbanColDragData

export function isTaskDrag(d: DragData): d is TaskDragData {
  return d.kind === 'task'
}
