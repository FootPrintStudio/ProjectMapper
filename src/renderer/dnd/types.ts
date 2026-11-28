import type { ActiveTab } from '../../shared/schema'

export type DragKind = 'task' | 'roadmap-row' | 'roadmap-col' | 'kanban-col'

/** Which UI surface a task card is rendered on (affects drag ids). */
export type TaskSurface = 'kanban' | 'roadmap' | 'unplaced-kanban' | 'unplaced-roadmap'

export interface TaskDragData {
  kind: 'task'
  taskId: string
  /** The tab the card lives on. Drops are only honoured while that tab is active. */
  source: ActiveTab
  surface: TaskSurface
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

/** Droppable data for the body of a kanban column. */
export interface KanbanDropData {
  kind: 'kanban-drop'
  columnId: string
  tab: 'kanban'
}

export interface RoadmapCellDropData {
  kind: 'roadmap-cell'
  rowId: string
  colId: string
  tab: 'roadmap'
}

export interface UnplacedZoneDropData {
  kind: 'unplaced-zone'
  tab: ActiveTab
}

/** Anything a drag can be dropped on (task cards double as drop targets). */
export type OverData = DragData | KanbanDropData | RoadmapCellDropData | UnplacedZoneDropData

export function isTaskDrag(d: DragData): d is TaskDragData {
  return d.kind === 'task'
}
