import { useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { getUnplacedRoadmapCards } from '../../shared/projectModel'
import type { ActiveTab, CardType } from '../../shared/schema'
import type { UnplacedZoneDropData } from '../dnd/types'
import { useTabActive } from '../dnd/useTabActive'
import { useProjectStore } from '../store/projectStore'
import { TaskCard } from './TaskCard'

interface UnplacedTasksZoneProps {
  view: 'roadmap' | 'kanban'
  typeFilter?: CardType | 'all'
}

export function UnplacedTasksZone({ view, typeFilter = 'all' }: UnplacedTasksZoneProps) {
  const project = useProjectStore((s) => s.project)
  const rawCards = getUnplacedRoadmapCards(project)
  const cards = rawCards.filter((c) => {
    if (view === 'kanban' && c.card_type !== 'task') return false
    if (typeFilter !== 'all' && c.card_type !== typeFilter) return false
    return true
  })
  const [collapsed, setCollapsed] = useState(cards.length > 8)
  const tabActive = useTabActive(view as ActiveTab)
  const dropData: UnplacedZoneDropData = { kind: 'unplaced-zone', tab: view }
  const { setNodeRef, isOver } = useDroppable({
    id: `unplaced-zone-${view}`,
    data: dropData,
    disabled: !tabActive
  })

  return (
    <div
      ref={setNodeRef}
      className={`unplaced-zone ${isOver ? 'drop-target--over' : ''} ${cards.length === 0 ? 'unplaced-zone--empty' : ''}`}
    >
      <div className="unplaced-zone__header">
        <button
          type="button"
          className="unplaced-zone__toggle btn btn--ghost"
          onClick={() => setCollapsed((c) => !c)}
          aria-expanded={!collapsed}
          disabled={cards.length === 0}
        >
          {view === 'kanban'
            ? `Tasks not on roadmap (${cards.length})`
            : `Not on roadmap (${cards.length})`}
          {cards.length > 0 && (
            <span className="unplaced-zone__chevron">{collapsed ? '▸' : '▾'}</span>
          )}
        </button>
        <span className="unplaced-zone__hint">
          {view === 'roadmap'
            ? 'Drag a card onto a Dev Channel × Dev Stage cell to place it · drop a placed card here to remove it'
            : cards.length === 0
              ? 'Drop cards here to clear Dev Channel & Dev Stage'
              : 'Drag cards onto Roadmap or drop placed cards here'}
        </span>
      </div>
      {!collapsed && cards.length > 0 && (
        <div className="unplaced-zone__cards">
          {cards.map((card) => (
            <TaskCard
              key={card.id}
              card={card}
              source={view}
              surface={view === 'roadmap' ? 'unplaced-roadmap' : 'unplaced-kanban'}
            />
          ))}
        </div>
      )}
    </div>
  )
}
