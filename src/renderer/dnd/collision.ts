import { closestCenter, pointerWithin, type CollisionDetection } from '@dnd-kit/core'
import type { DragData, OverData } from './types'

const INNER_TARGET_PRIORITY: Record<string, number> = {
  'related-drop': 0,
  'blocker-drop': 0,
  'scratchpad-drop': 0,
  card: 1,
  'kanban-drop': 2,
  'roadmap-cell': 2,
  'deck-drop': 2,
  'sequence-tier': 2,
  'unplaced-zone': 2
}

/**
 * Card drags only collide with droppables the pointer is actually inside — releasing
 * over empty space yields no target. Inner targets (panel dropzones, individual cards)
 * take priority over their enclosing column/cell/deck containers.
 */
export const appCollisionDetection: CollisionDetection = (args) => {
  const active = args.active.data.current as DragData | undefined
  if (!active) return []

  if (active.kind === 'card') {
    const droppableContainers = args.droppableContainers.filter((c) => {
      if (c.id === args.active.id) return false
      const kind = (c.data.current as OverData | undefined)?.kind
      return kind !== undefined && kind in INNER_TARGET_PRIORITY
    })
    const hits = pointerWithin({ ...args, droppableContainers })
    const byId = new Map(droppableContainers.map((c) => [c.id, c]))
    return [...hits].sort((a, b) => {
      const ka = (byId.get(a.id)?.data.current as OverData | undefined)?.kind ?? ''
      const kb = (byId.get(b.id)?.data.current as OverData | undefined)?.kind ?? ''
      const pa = INNER_TARGET_PRIORITY[ka] ?? 9
      const pb = INNER_TARGET_PRIORITY[kb] ?? 9
      return pa - pb
    })
  }

  const droppableContainers = args.droppableContainers.filter(
    (c) => (c.data.current as OverData | undefined)?.kind === active.kind
  )
  return closestCenter({ ...args, droppableContainers })
}
