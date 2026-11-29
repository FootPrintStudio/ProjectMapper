import type { CSSProperties } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { CARD_TYPE_HUES, type ActiveTab, type Card } from '../../shared/schema'
import { kanbanColumnAccent } from '../../shared/roadmapColors'
import { useTaskContextMenu } from '../hooks/useTaskContextMenu'
import { isCardComplete, isCardOnRoadmap } from '../../shared/projectModel'
import { cardDragIdForSurface } from '../dnd/taskDragId'
import { useTabActive } from '../dnd/useTabActive'
import { cardDomId } from '../lib/navigation'
import { useProjectStore } from '../store/projectStore'
import type { CardDragData, CardSurface } from '../dnd/types'
import { TaskCardContent } from './TaskCardContent'

interface TaskCardProps {
  card: Card
  source?: ActiveTab
  surface?: CardSurface
  deckBucketKey?: string
  sequenceTier?: 'active' | 'ready' | 'blocked'
  scopeKey?: string
}

export function TaskCard({
  card,
  source = 'kanban',
  surface,
  deckBucketKey,
  sequenceTier,
  scopeKey
}: TaskCardProps) {
  const project = useProjectStore((s) => s.project)
  const selectedCardId = useProjectStore((s) => s.selectedCardId)
  const selectCard = useProjectStore((s) => s.selectCard)
  const openCardPage = useProjectStore((s) => s.openCardPage)
  const toggleTaskComplete = useProjectStore((s) => s.toggleTaskComplete)
  const navigateToRoadmapCell = useProjectStore((s) => s.navigateToRoadmapCell)
  const navigateToTaskState = useProjectStore((s) => s.navigateToTaskState)

  const defaultSurface: CardSurface =
    source === 'roadmap'
      ? 'roadmap'
      : source === 'decks'
        ? 'decks'
        : source === 'sequence'
          ? 'sequence'
          : source === 'card'
            ? 'relation'
            : 'kanban'
  const resolvedSurface: CardSurface = surface ?? defaultSurface
  const nonDroppableCard =
    resolvedSurface.startsWith('unplaced-') || resolvedSurface === 'relation'
  const tabActive = useTabActive(source)

  const isTask = card.card_type === 'task'
  const complete = isCardComplete(project, card)

  const dragData: CardDragData = {
    kind: 'card',
    cardId: card.id,
    source,
    surface: resolvedSurface,
    deckBucketKey,
    sequenceTier
  }
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: cardDragIdForSurface(resolvedSurface, card.id, scopeKey),
    data: dragData,
    disabled: tabActive ? (nonDroppableCard ? { droppable: true } : false) : true
  })

  const { onContextMenu, overlays } = useTaskContextMenu(card.id, card.title, source)

  const stopBubble = (e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation()
  }

  const onRoadmapNavigate =
    source !== 'roadmap' && isCardOnRoadmap(card)
      ? () => {
          if (card.dev_channel_id && card.dev_stage_id) {
            navigateToRoadmapCell(card.id, card.dev_channel_id, card.dev_stage_id)
          }
        }
      : undefined

  const onKanbanNavigate =
    isTask && source !== 'kanban' && card.task_state_id
      ? () => navigateToTaskState(card.id, card.task_state_id!)
      : undefined

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    '--card-type-accent': kanbanColumnAccent(CARD_TYPE_HUES[card.card_type])
  } as CSSProperties

  return (
    <>
      <div
        id={cardDomId(resolvedSurface, card.id)}
        ref={setNodeRef}
        style={style}
        data-card-type={card.card_type}
        className={`kanban-card kanban-card--type-${card.card_type} ${complete ? 'kanban-card--complete' : ''} ${selectedCardId === card.id ? 'selected' : ''} ${isDragging ? 'is-dragging' : ''}`}
        onClick={() => selectCard(card.id)}
        onDoubleClick={() => openCardPage(card.id)}
        onContextMenu={onContextMenu}
        {...listeners}
        {...attributes}
      >
        <div className="kanban-card__layout">
          {isTask && (
            <label
              className="kanban-card__complete-check"
              title={complete ? 'Mark incomplete' : 'Mark complete'}
              onClick={stopBubble}
              onPointerDown={stopBubble}
            >
              <input
                type="checkbox"
                checked={complete}
                onChange={() => toggleTaskComplete(card.id)}
                onClick={stopBubble}
                onPointerDown={stopBubble}
              />
            </label>
          )}
          <div className="kanban-card__body">
            <TaskCardContent
              card={card}
              project={project}
              source={source}
              onRoadmapNavigate={onRoadmapNavigate}
              onKanbanNavigate={onKanbanNavigate}
              onOpenCardPage={() => openCardPage(card.id)}
            />
          </div>
        </div>
      </div>
      {overlays}
    </>
  )
}

interface TaskCardOverlayProps {
  card: Card
  source?: ActiveTab
  noDrop?: boolean
}

export function TaskCardOverlay({
  card,
  source = 'kanban',
  noDrop = false
}: TaskCardOverlayProps) {
  const project = useProjectStore((s) => s.project)
  const complete = isCardComplete(project, card)
  const style: CSSProperties = {
    '--card-type-accent': kanbanColumnAccent(CARD_TYPE_HUES[card.card_type])
  } as CSSProperties

  return (
    <div
      style={style}
      data-card-type={card.card_type}
      className={`kanban-card kanban-card--type-${card.card_type} drag-overlay-card ${complete ? 'kanban-card--complete' : ''} ${noDrop ? 'drag-overlay-card--no-drop' : ''}`}
    >
      <TaskCardContent card={card} project={project} source={source} />
    </div>
  )
}
