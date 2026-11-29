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
import type { ActiveTab, Card } from '../../shared/schema'
import { TaskCardOverlay } from '../components/TaskCard'
import { useProjectStore } from '../store/projectStore'
import { appCollisionDetection } from './collision'
import { resolveDrop } from './resolveDrop'
import type { DragData, OverData } from './types'
import { isCardDrag } from './types'

function getDragData(event: DragStartEvent | DragEndEvent): DragData | undefined {
  return event.active.data.current as DragData | undefined
}

export function AppDndProvider({ children }: { children: ReactNode }) {
  const [activeCardDrag, setActiveCardDrag] = useState<{
    card: Card
    source: ActiveTab
  } | null>(null)
  const [hasTarget, setHasTarget] = useState(true)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  )

  const onDragStart = (event: DragStartEvent) => {
    const data = getDragData(event)
    setHasTarget(true)
    if (data && isCardDrag(data)) {
      const card = useProjectStore.getState().project.cards.find((c) => c.id === data.cardId)
      if (card) setActiveCardDrag({ card, source: data.source })
    }
  }

  const onDragOver = (event: DragOverEvent) => {
    setHasTarget(event.over !== null)
  }

  const onDragCancel = () => setActiveCardDrag(null)

  const onDragEnd = (event: DragEndEvent) => {
    setActiveCardDrag(null)
    const state = useProjectStore.getState()
    const result = resolveDrop(
      state.project,
      state.activeTab,
      getDragData(event),
      event.over?.data.current as OverData | undefined,
      state.decksGroupBy
    )
    if (result.warning) {
      state.setBlockerWarning(result.warning)
    } else if (result.project) {
      state.commitProject(result.project)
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
        {activeCardDrag ? (
          <TaskCardOverlay
            card={activeCardDrag.card}
            source={activeCardDrag.source}
            noDrop={!hasTarget}
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
