import { useEffect } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent
} from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import { useState, type ReactNode } from 'react'
import type { Task } from '../../shared/schema'
import { getIncompleteBlockers, getTasksInKanbanColumn } from '../../shared/projectModel'
import { TaskCardOverlay } from '../components/TaskCard'
import { useProjectStore } from '../store/projectStore'
import type { DragData } from './types'
import { isTaskDrag } from './types'
import { taskIdFromDragId } from './taskDragId'

function getDragData(event: DragStartEvent | DragEndEvent): DragData | undefined {
  return event.active.data.current as DragData | undefined
}

export function AppDndProvider({ children }: { children: ReactNode }) {
  const [activeTaskDrag, setActiveTaskDrag] = useState<{
    task: Task
    source: 'kanban' | 'roadmap'
  } | null>(null)
  const project = useProjectStore((s) => s.project)
  const moveTaskKanban = useProjectStore((s) => s.moveTaskKanban)
  const placeOnRoadmap = useProjectStore((s) => s.placeOnRoadmap)
  const clearRoadmap = useProjectStore((s) => s.clearRoadmap)
  const reorderKanbanColumn = useProjectStore((s) => s.reorderKanbanColumn)
  const reorderRoadmapColumn = useProjectStore((s) => s.reorderRoadmapColumn)
  const reorderRoadmapRow = useProjectStore((s) => s.reorderRoadmapRow)
  const reorderRoadmapTasksInCell = useProjectStore((s) => s.reorderRoadmapTasksInCell)
  const setBlockerWarning = useProjectStore((s) => s.setBlockerWarning)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  )

  const onDragStart = (event: DragStartEvent) => {
    const data = getDragData(event)
    if (data && isTaskDrag(data)) {
      const task = project.tasks.find((t) => t.id === data.taskId)
      if (task) setActiveTaskDrag({ task, source: data.source })
    }
  }

  const onDragCancel = () => setActiveTaskDrag(null)

  const onDragEnd = (event: DragEndEvent) => {
    setActiveTaskDrag(null)
    const data = getDragData(event)
    if (!data) return

    const { over } = event
    if (!over) return

    if (data.kind === 'kanban-col') {
      const cols = project.kanban_columns
      const oldIndex = cols.findIndex((c) => c.id === data.colId)
      const newIndex = cols.findIndex((c) => `kcol-${c.id}` === over.id || c.id === over.id)
      if (oldIndex >= 0 && newIndex >= 0 && oldIndex !== newIndex) {
        reorderKanbanColumn(data.colId, newIndex)
      }
      return
    }

    if (data.kind === 'roadmap-col') {
      const cols = project.roadmap_columns
      const oldIndex = cols.findIndex((c) => c.id === data.colId)
      const newIndex = cols.findIndex((c) => `rcol-${c.id}` === over.id)
      if (oldIndex >= 0 && newIndex >= 0 && oldIndex !== newIndex) {
        reorderRoadmapColumn(data.colId, newIndex)
      }
      return
    }

    if (data.kind === 'roadmap-row') {
      const rows = project.roadmap_rows
      const oldIndex = rows.findIndex((r) => r.id === data.rowId)
      const newIndex = rows.findIndex((r) => `rrow-${r.id}` === over.id)
      if (oldIndex >= 0 && newIndex >= 0 && oldIndex !== newIndex) {
        reorderRoadmapRow(data.rowId, newIndex)
      }
      return
    }

    if (!isTaskDrag(data)) return

    const taskId = data.taskId
    const overData = over.data.current as Record<string, unknown> | undefined

    if (overData?.type === 'unplaced-zone') {
      clearRoadmap(taskId)
      return
    }

    if (overData?.type === 'roadmap-cell') {
      placeOnRoadmap(
        taskId,
        overData.rowId as string,
        overData.colId as string,
        project.tasks.find((t) => t.id === taskId)?.category
      )
      return
    }

    if (overData?.type === 'kanban-column') {
      const columnId = overData.columnId as string
      const col = project.kanban_columns.find((c) => c.id === columnId)
      if (col?.is_complete) {
        const blockers = getIncompleteBlockers(project, taskId)
        if (blockers.length > 0) {
          setBlockerWarning(`Blocked by: ${blockers.map((t) => t.title).join(', ')}`)
          return
        }
      }
      const inCol = getTasksInKanbanColumn(project, columnId).filter((t) => t.id !== taskId)
      moveTaskKanban(taskId, columnId, inCol.length)
      return
    }

    const overTaskId = taskIdFromDragId(over.id)
    if (overTaskId) {
      const activeTask = project.tasks.find((t) => t.id === taskId)
      const overTask = project.tasks.find((t) => t.id === overTaskId)
      if (activeTask && overTask?.roadmap_row_id && overTask.roadmap_column_id) {
        const sameCell =
          activeTask.roadmap_row_id === overTask.roadmap_row_id &&
          activeTask.roadmap_column_id === overTask.roadmap_column_id
        if (sameCell) {
          reorderRoadmapTasksInCell(
            overTask.roadmap_row_id,
            overTask.roadmap_column_id,
            overTask.category,
            taskId,
            overTaskId
          )
          return
        }
        placeOnRoadmap(
          taskId,
          overTask.roadmap_row_id,
          overTask.roadmap_column_id,
          overTask.category
        )
        return
      }

      if (overTask) {
        const colId = overTask.kanban_column_id
        const tasks = getTasksInKanbanColumn(project, colId)
        const overIndex = tasks.findIndex((t) => t.id === overTaskId)
        const activeIndex = tasks.findIndex((t) => t.id === taskId)
        if (activeIndex >= 0 && overIndex >= 0 && activeIndex !== overIndex) {
          const reordered = arrayMove(tasks, activeIndex, overIndex)
          reordered.forEach((t, i) => moveTaskKanban(t.id, colId, i))
        } else if (activeIndex < 0) {
          moveTaskKanban(taskId, colId, overIndex)
        }
      }
    }
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
    >
      {children}
      <DragOverlay dropAnimation={null}>
        {activeTaskDrag ? (
          <TaskCardOverlay task={activeTaskDrag.task} source={activeTaskDrag.source} />
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
