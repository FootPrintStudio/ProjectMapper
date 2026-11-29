import { useMemo, useState, type CSSProperties } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import type { CardPriority } from '../../../shared/schema'
import { kanbanColumnAccent } from '../../../shared/roadmapColors'
import {
  getDevLocationLabel,
  getSequenceTiers,
  getUsedCategories,
  type SequenceEntry
} from '../../../shared/projectModel'
import type { SequenceTierDropData } from '../../dnd/types'
import { sequenceCardDragId } from '../../dnd/taskDragId'
import { useTabActive } from '../../dnd/useTabActive'
import { HeaderSummary } from '../../components/HeaderSummary'
import { PriorityBadge } from '../../components/PriorityBadge'
import { TaskCard } from '../../components/TaskCard'
import { getScratchpadChecklistProgress } from '../../lib/taskLists'
import { useProjectStore } from '../../store/projectStore'

const PRIORITIES: { id: CardPriority; label: string }[] = [
  { id: 'critical', label: 'Critical' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' }
]

interface SequenceTierColumnProps {
  tier: 'active' | 'ready' | 'blocked'
  title: string
  subtitle: string
  hue: number
  entries: SequenceEntry[]
  rankStart?: number
}

function SequenceTierColumn({
  tier,
  title,
  subtitle,
  hue,
  entries,
  rankStart = 1
}: SequenceTierColumnProps) {
  const tabActive = useTabActive('sequence')
  const droppableEnabled = tabActive && (tier === 'active' || tier === 'ready')
  const dropData: SequenceTierDropData | undefined =
    tier === 'active' || tier === 'ready'
      ? { kind: 'sequence-tier', tier, tab: 'sequence' }
      : undefined

  const { setNodeRef, isOver } = useDroppable({
    id: `sequence-tier-${tier}`,
    data: dropData,
    disabled: !droppableEnabled
  })

  const sortIds = entries.map((e) => sequenceCardDragId(e.card.id))
  const style: CSSProperties = {
    '--kanban-accent': kanbanColumnAccent(hue)
  } as CSSProperties

  return (
    <div className={`kanban-column sequence-column sequence-column--${tier}`} style={style}>
      <div className="kanban-column__header-wrap">
        <div className="kanban-column__header header-surface">
          <div className="kanban-column__title-banner">
            <span className="header-title">{title}</span>
          </div>
          <span className="header-desc">{subtitle}</span>
          <div className="kanban-column__header-meta">
            <HeaderSummary
              label={String(entries.length)}
              title={`${entries.length} Task card${entries.length === 1 ? '' : 's'} in ${title}`}
            />
          </div>
        </div>
      </div>

      <SortableContext items={sortIds} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={`kanban-column__cards ${isOver ? 'drop-target--over' : ''}`}
        >
          {entries.length === 0 ? (
            <div className="deck-column__empty">
              {tier === 'active'
                ? 'No unblocked tasks in Active states. Drag a task here from Up Next to start working on it.'
                : tier === 'ready'
                  ? 'No queued unblocked tasks.'
                  : 'No blocked tasks — all dependencies are clear.'}
            </div>
          ) : (
            entries.map((entry, idx) => (
              <div key={entry.card.id} className="sequence-item">
                <div className="sequence-item__bar">
                  <span className="sequence-item__rank">
                    {tier === 'blocked' ? '⏸ Blocked' : `#${rankStart + idx}`}
                  </span>
                  <span className="sequence-item__state">{entry.state.title}</span>
                  {entry.unblocksCount > 0 && (
                    <span
                      className="sequence-item__unblocks"
                      title={`Completing this task unblocks ${entry.unblocksCount} downstream task${entry.unblocksCount === 1 ? '' : 's'}`}
                    >
                      Unblocks {entry.unblocksCount}
                    </span>
                  )}
                </div>
                <TaskCard
                  card={entry.card}
                  source="sequence"
                  surface="sequence"
                  sequenceTier={tier}
                />
              </div>
            ))
          )}
        </div>
      </SortableContext>
    </div>
  )
}

export function SequenceView() {
  const project = useProjectStore((s) => s.project)
  const addCard = useProjectStore((s) => s.addCard)
  const selectCard = useProjectStore((s) => s.selectCard)
  const openCardPage = useProjectStore((s) => s.openCardPage)
  const toggleTaskComplete = useProjectStore((s) => s.toggleTaskComplete)
  const moveTaskState = useProjectStore((s) => s.moveTaskState)

  const [devChannelId, setDevChannelId] = useState<string>('')
  const [devStageId, setDevStageId] = useState<string>('')
  const [category, setCategory] = useState<string>('')
  const [priorities, setPriorities] = useState<CardPriority[]>([])
  const [tagQuery, setTagQuery] = useState('')

  const categories = useMemo(() => getUsedCategories(project), [project])

  const tiers = useMemo(
    () =>
      getSequenceTiers(project, {
        devChannelId: devChannelId || null,
        devStageId: devStageId || null,
        category: category || null,
        priorities,
        tagQuery
      }),
    [project, devChannelId, devStageId, category, priorities, tagQuery]
  )

  const recommended = tiers.active[0] ?? tiers.ready[0] ?? null
  const recommendedIsActive = Boolean(tiers.active[0])
  const activeState = project.task_states.find((s) => s.is_active && !s.is_complete)

  const togglePriority = (p: CardPriority) => {
    setPriorities((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
    )
  }

  const hasFilters =
    devChannelId !== '' ||
    devStageId !== '' ||
    category !== '' ||
    priorities.length > 0 ||
    tagQuery.trim() !== ''

  const resetFilters = () => {
    setDevChannelId('')
    setDevStageId('')
    setCategory('')
    setPriorities([])
    setTagQuery('')
  }

  const promoteToActive = (cardId: string) => {
    if (!activeState) return
    const maxOrder = Math.max(
      -1,
      ...project.cards
        .filter((c) => c.card_type === 'task' && c.task_state_id === activeState.id)
        .map((c) => c.task_state_order)
    )
    moveTaskState(cardId, activeState.id, maxOrder + 1)
  }

  const recommendedChecklist = recommended
    ? getScratchpadChecklistProgress(recommended.card.scratchpad)
    : null
  const recommendedLoc = recommended
    ? getDevLocationLabel(project, recommended.card)
    : null

  return (
    <div className="sequence-view">
      <div className="view-toolbar">
        <div className="view-toolbar__group">
          {activeState && (
            <button
              type="button"
              className="btn btn--sm btn--primary"
              onClick={() => addCard({ cardType: 'task', taskStateId: activeState.id })}
            >
              + Active Task ({activeState.title})
            </button>
          )}
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => addCard({ cardType: 'task' })}
          >
            + Queued Task
          </button>
        </div>

        <div className="view-toolbar__group">
          <span className="view-toolbar__label">Scope</span>
          <select
            className="field__control field__control--sm"
            value={devChannelId}
            onChange={(e) => setDevChannelId(e.target.value)}
          >
            <option value="">All Dev Channels</option>
            {project.dev_channels.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <select
            className="field__control field__control--sm"
            value={devStageId}
            onChange={(e) => setDevStageId(e.target.value)}
          >
            <option value="">All Dev Stages</option>
            {project.dev_stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
          {categories.length > 0 && (
            <select
              className="field__control field__control--sm"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="view-toolbar__group">
          <span className="view-toolbar__label">Priority</span>
          {PRIORITIES.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`btn btn--sm ${priorities.includes(p.id) ? 'btn--active' : ''}`}
              onClick={() => togglePriority(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="view-toolbar__group">
          <input
            type="search"
            className="field__control field__control--sm decks-filter-input"
            value={tagQuery}
            onChange={(e) => setTagQuery(e.target.value)}
            placeholder="Filter tag or title…"
          />
          {hasFilters && (
            <button type="button" className="btn btn--sm" onClick={resetFilters}>
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Recommended Next Task Spotlight */}
      {recommended && (
        <div className="sequence-spotlight">
          <div className="sequence-spotlight__lead">
            <span className="sequence-spotlight__eyebrow">
              {recommendedIsActive ? 'NEXT TASK TO TACKLE (ACTIVE)' : 'NEXT READY TASK TO START'}
            </span>
            <strong className="sequence-spotlight__title">{recommended.card.title}</strong>
            <div className="sequence-spotlight__meta">
              <PriorityBadge priority={recommended.card.priority} />
              <span className="kanban-card__state-pill">{recommended.state.title}</span>
              {recommended.unblocksCount > 0 && (
                <span className="sequence-item__unblocks">
                  Unblocks {recommended.unblocksCount} task
                  {recommended.unblocksCount === 1 ? '' : 's'}
                </span>
              )}
              {recommendedChecklist && (
                <span className="kanban-card__checklist">
                  ☑ {recommendedChecklist.done}/{recommendedChecklist.total}
                </span>
              )}
              {recommendedLoc && (
                <span className="sequence-spotlight__loc">{recommendedLoc}</span>
              )}
            </div>
          </div>
          <div className="sequence-spotlight__actions">
            {!recommendedIsActive && activeState && (
              <button
                type="button"
                className="btn btn--sm btn--primary"
                onClick={() => promoteToActive(recommended.card.id)}
              >
                Move to {activeState.title}
              </button>
            )}
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => selectCard(recommended.card.id)}
            >
              Inspect Panel
            </button>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => openCardPage(recommended.card.id)}
            >
              Open Card Page ↗
            </button>
            <button
              type="button"
              className="btn btn--sm btn--primary"
              onClick={() => toggleTaskComplete(recommended.card.id)}
            >
              Mark Complete
            </button>
          </div>
        </div>
      )}

      <div className="kanban-columns sequence-columns">
        <SequenceTierColumn
          tier="active"
          title="1. Active Now"
          subtitle="Unblocked tasks in Active states · ordered by State, Priority & Downstream Unblocks"
          hue={32}
          entries={tiers.active}
          rankStart={1}
        />
        <SequenceTierColumn
          tier="ready"
          title="2. Up Next (Queued)"
          subtitle="Unblocked queued tasks ready to pull into Active Now"
          hue={210}
          entries={tiers.ready}
          rankStart={tiers.active.length + 1}
        />
        <SequenceTierColumn
          tier="blocked"
          title="3. Blocked"
          subtitle="Waiting on incomplete upstream blocking tasks"
          hue={6}
          entries={tiers.blocked}
        />
      </div>
    </div>
  )
}
