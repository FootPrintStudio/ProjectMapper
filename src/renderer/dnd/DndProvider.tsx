import { useState, type ReactNode } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent
} from '@dnd-kit/core'
import type { Task } from '../../shared/schema'
import { TaskCardOverlay } from '../components/TaskCard'
import { useProjectStore } from '../store/projectStore'
import { appCollisionDetection } from './collision'
import { resolveDrop } from './resolveDrop'
import type { DragData, OverData } from './types'
import { isTaskDrag } from './types'

function getDragData(event: DragStartEvent | DragEndEvent): DragData | undefined {
  return event.active.data.current as DragData | undefined
}

export function AppDndProvider({ children }: { children: ReactNode }) {
  const [activeTaskDrag, setActiveTaskDrag] = useState<{
    task: Task
    source: 'kanban' | 'roadmap'
  } | null>(null)
  const [hasTarget, setHasTarget] = useState(true)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  )

  const onDragStart = (event: DragStartEvent) => {
    const data = getDragData(event)
    setHasTarget(true)
    if (data && isTaskDrag(data)) {
      const task = useProjectStore.getState().project.tasks.find((t) => t.id === data.taskId)
      if (task) setActiveTaskDrag({ task, source: data.source })
    }
  }

  const onDragOver = (event: DragOverEvent) => {
    setHasTarget(event.over !== null)
  }

  const onDragCancel = () => setActiveTaskDrag(null)

  const onDragEnd = (event: DragEndEvent) => {
    setActiveTaskDrag(null)
    const state = useProjectStore.getState()
    const result = resolveDrop(
      state.project,
      state.activeTab,
      getDragData(event),
      event.over?.data.current as OverData | undefined
    )
    if (result.warning) {
      state.setBlockerWarning(result.warning)
    } else if (result.project) {
      state.commitProject(result.project, 'Move')
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={appCollisionDetection}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
    >
      {children}
      <DragOverlay dropAnimation={null}>
        {activeTaskDrag ? (
          <TaskCardOverlay
            task={activeTaskDrag.task}
            source={activeTaskDrag.source}
            noDrop={!hasTarget}
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
