import type { ActiveTab, ProjectFile, Task } from '../../shared/schema'
import {
  clearRoadmapPlacement,
  getIncompleteBlockers,
  getTasksInKanbanColumn,
  isTaskOnRoadmap,
  moveTaskToKanbanPosition,
  placeTaskOnRoadmap,
  reorderKanbanColumn,
  reorderRoadmapColumn,
  reorderRoadmapRow,
  reorderRoadmapTasksInCell
} from '../../shared/projectModel'
import type { DragData, OverData } from './types'

export interface DropResult {
  /** New project when the drop changes anything. Undefined means "ignore this drop". */
  project?: ProjectFile
  /** Message to surface when the drop was refused. */
  warning?: string
}

const IGNORE: DropResult = {}

function moveToKanbanColumn(
  project: ProjectFile,
  task: Task,
  columnId: string,
  index: number
): DropResult {
  const column = project.kanban_columns.find((c) => c.id === columnId)
  if (!column) return IGNORE

  if (column.is_complete && task.kanban_column_id !== columnId) {
    const blockers = getIncompleteBlockers(project, task.id)
    if (blockers.length > 0) {
      return { warning: `Blocked by: ${blockers.map((t) => t.title).join(', ')}` }
    }
  }

  const next = moveTaskToKanbanPosition(project, task.id, columnId, index)
  return next === project ? IGNORE : { project: next }
}

function dropTask(
  project: ProjectFile,
  activeTab: ActiveTab,
  drag: Extract<DragData, { kind: 'task' }>,
  over: OverData
): DropResult {
  // A card can only be dropped while the tab it lives on is the visible one.
  if (drag.source !== activeTab) return IGNORE

  const task = project.tasks.find((t) => t.id === drag.taskId)
  if (!task) return IGNORE

  switch (over.kind) {
    case 'unplaced-zone': {
      if (over.tab !== activeTab || !isTaskOnRoadmap(task)) return IGNORE
      return { project: clearRoadmapPlacement(project, task.id) }
    }

    case 'roadmap-cell': {
      if (activeTab !== 'roadmap') return IGNORE
      if (task.roadmap_row_id === over.rowId && task.roadmap_column_id === over.colId) {
        return IGNORE
      }
      return {
        project: placeTaskOnRoadmap(project, task.id, over.rowId, over.colId, task.category)
      }
    }

    case 'kanban-drop': {
      if (activeTab !== 'kanban') return IGNORE
      const inColumn = getTasksInKanbanColumn(project, over.columnId).filter(
        (t) => t.id !== task.id
      )
      return moveToKanbanColumn(project, task, over.columnId, inColumn.length)
    }

    case 'task': {
      if (over.source !== activeTab || over.taskId === task.id) return IGNORE
      const overTask = project.tasks.find((t) => t.id === over.taskId)
      if (!overTask) return IGNORE

      if (activeTab === 'kanban') {
        const column = getTasksInKanbanColumn(project, overTask.kanban_column_id)
        const index = column.findIndex((t) => t.id === overTask.id)
        return moveToKanbanColumn(project, task, overTask.kanban_column_id, Math.max(0, index))
      }

      const rowId = overTask.roadmap_row_id
      const colId = overTask.roadmap_column_id
      if (!rowId || !colId) return IGNORE
      const sameCell = task.roadmap_row_id === rowId && task.roadmap_column_id === colId

      let next = project
      if (!(sameCell && task.category === overTask.category)) {
        next = placeTaskOnRoadmap(next, task.id, rowId, colId, overTask.category)
      }
      next = reorderRoadmapTasksInCell(next, rowId, colId, overTask.category, task.id, overTask.id)
      return next === project ? IGNORE : { project: next }
    }

    default:
      return IGNORE
  }
}

function dropStructure(project: ProjectFile, drag: DragData, over: OverData): DropResult {
  if (drag.kind === 'kanban-col' && over.kind === 'kanban-col') {
    const index = project.kanban_columns.findIndex((c) => c.id === over.colId)
    const from = project.kanban_columns.findIndex((c) => c.id === drag.colId)
    if (index < 0 || from < 0 || index === from) return IGNORE
    return { project: reorderKanbanColumn(project, drag.colId, index) }
  }
  if (drag.kind === 'roadmap-col' && over.kind === 'roadmap-col') {
    const index = project.roadmap_columns.findIndex((c) => c.id === over.colId)
    const from = project.roadmap_columns.findIndex((c) => c.id === drag.colId)
    if (index < 0 || from < 0 || index === from) return IGNORE
    return { project: reorderRoadmapColumn(project, drag.colId, index) }
  }
  if (drag.kind === 'roadmap-row' && over.kind === 'roadmap-row') {
    const index = project.roadmap_rows.findIndex((r) => r.id === over.rowId)
    const from = project.roadmap_rows.findIndex((r) => r.id === drag.rowId)
    if (index < 0 || from < 0 || index === from) return IGNORE
    return { project: reorderRoadmapRow(project, drag.rowId, index) }
  }
  return IGNORE
}

/**
 * Pure drop resolution. Anything that is not an explicit, valid target for the
 * dragged item (and the currently visible tab) is ignored — never guessed.
 */
export function resolveDrop(
  project: ProjectFile,
  activeTab: ActiveTab,
  drag: DragData | undefined,
  over: OverData | undefined
): DropResult {
  if (!drag || !over) return IGNORE
  if (drag.kind === 'task') return dropTask(project, activeTab, drag, over)
  return dropStructure(project, drag, over)
}
