import type { ActiveTab, Card, ProjectFile } from '../../shared/schema'
import {
  getDevLocationLabel,
  getDueDateStatus,
  getRelatedTaskRollup,
  getTaskStateForCard,
  isCardOnRoadmap
} from '../../shared/projectModel'
import { getScratchpadChecklistProgress, getScratchpadSubtrackers } from '../lib/taskLists'
import { BlockingTaskLinks } from './BlockingTaskLinks'
import { CardTypeBadge } from './CardTypeBadge'
import { PriorityBadge } from './PriorityBadge'

interface TaskCardContentProps {
  card: Card
  project: ProjectFile
  source?: ActiveTab
  onRoadmapNavigate?: () => void
  onKanbanNavigate?: () => void
  onOpenCardPage?: () => void
}

export function TaskCardContent({
  card,
  project,
  source = 'kanban',
  onRoadmapNavigate,
  onKanbanNavigate,
  onOpenCardPage
}: TaskCardContentProps) {
  const devLabel = source !== 'roadmap' ? getDevLocationLabel(project, card) : null
  const onRoadmap = isCardOnRoadmap(card)
  const dueStatus = getDueDateStatus(card.due_date)
  const checklist = getScratchpadChecklistProgress(card.scratchpad)
  const subtrackers = getScratchpadSubtrackers(card.scratchpad)
  const taskRollup =
    card.card_type !== 'task' ? getRelatedTaskRollup(project, card.id) : null
  const taskState =
    card.card_type === 'task' && source !== 'kanban'
      ? getTaskStateForCard(project, card)
      : undefined

  const stopNav = (e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation()
  }

  return (
    <>
      <div className="kanban-card__top-row">
        <CardTypeBadge type={card.card_type} compact />
        {taskState &&
          (onKanbanNavigate ? (
            <button
              type="button"
              className={`kanban-card__state-pill ${taskState.is_active ? 'kanban-card__state-pill--active' : ''} ${taskState.is_complete ? 'kanban-card__state-pill--complete' : ''}`}
              title="Show on Kanban board"
              onClick={(e) => {
                stopNav(e)
                onKanbanNavigate()
              }}
              onPointerDown={stopNav}
            >
              {taskState.is_active ? '● ' : ''}
              {taskState.title}
            </button>
          ) : (
            <span className="kanban-card__state-pill">{taskState.title}</span>
          ))}
        {onOpenCardPage && (
          <button
            type="button"
            className="icon-btn kanban-card__open-page"
            title="Open Card Page (or double-click card)"
            onClick={(e) => {
              stopNav(e)
              onOpenCardPage()
            }}
            onPointerDown={stopNav}
          >
            ↗
          </button>
        )}
      </div>

      <div className="kanban-card__title">{card.title}</div>
      {card.description.trim() && (
        <div className="kanban-card__description">{card.description}</div>
      )}

      <div className="kanban-card__meta">
        <PriorityBadge priority={card.priority} />
        {checklist && (
          <span
            className={
              checklist.done === checklist.total
                ? 'kanban-card__checklist kanban-card__checklist--done'
                : 'kanban-card__checklist'
            }
            title={
              subtrackers.length > 0
                ? `Scratchpad checklist (${subtrackers.length} subtracker section${subtrackers.length === 1 ? '' : 's'})`
                : 'Scratchpad checklist progress'
            }
          >
            ☑ {checklist.done}/{checklist.total}
          </span>
        )}
        {taskRollup && (
          <span
            className={
              taskRollup.complete === taskRollup.total
                ? 'kanban-card__checklist kanban-card__checklist--done'
                : 'kanban-card__checklist'
            }
            title="Related Task cards completed"
          >
            Tasks {taskRollup.complete}/{taskRollup.total}
          </span>
        )}
        {card.due_date && (
          <span
            className={
              dueStatus === 'overdue'
                ? 'kanban-card__due kanban-card__due--overdue'
                : dueStatus === 'due-soon'
                  ? 'kanban-card__due kanban-card__due--soon'
                  : 'kanban-card__due'
            }
          >
            {card.due_date}
          </span>
        )}
      </div>

      <BlockingTaskLinks cardId={card.id} />

      {devLabel &&
        (onRoadmapNavigate && onRoadmap ? (
          <button
            type="button"
            className="kanban-card__roadmap kanban-card__nav-link"
            title="Show on Roadmap"
            onClick={(e) => {
              stopNav(e)
              onRoadmapNavigate()
            }}
            onPointerDown={stopNav}
          >
            {devLabel}
          </button>
        ) : (
          <div className="kanban-card__roadmap">{devLabel}</div>
        ))}

      {(card.category || card.tags.length > 0) && (
        <div className="kanban-card__tags">
          {card.category && (
            <span className="tag-chip kanban-card__category" title="Category">
              {card.category}
            </span>
          )}
          {card.tags.map((tag) => (
            <span key={tag} className="tag-chip">
              {tag}
            </span>
          ))}
        </div>
      )}

      {source === 'kanban' && !onRoadmap && (
        <div className="kanban-card__not-on-roadmap">
          {devLabel ? `Partial stage/channel (${devLabel})` : 'Not on roadmap'}
        </div>
      )}
    </>
  )
}
