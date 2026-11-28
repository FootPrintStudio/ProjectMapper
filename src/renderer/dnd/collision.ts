import { closestCenter, pointerWithin, type CollisionDetection } from '@dnd-kit/core'
import type { DragData, OverData } from './types'

/**
 * Task drags only collide with the droppable the pointer is actually inside — a release
 * over empty space yields no target (and therefore no change). Column/row reordering
 * only considers siblings of the same kind, so it can never land on a task or cell.
 */
export const appCollisionDetection: CollisionDetection = (args) => {
  const active = args.active.data.current as DragData | undefined
  if (!active) return []

  if (active.kind === 'task') {
    const droppableContainers = args.droppableContainers.filter((c) => {
      const kind = (c.data.current as OverData | undefined)?.kind
      return kind === 'task' || kind === 'kanban-drop' || kind === 'roadmap-cell' || kind === 'unplaced-zone'
    })
    return pointerWithin({ ...args, droppableContainers })
  }

  const droppableContainers = args.droppableContainers.filter(
    (c) => (c.data.current as OverData | undefined)?.kind === active.kind
  )
  return closestCenter({ ...args, droppableContainers })
}
