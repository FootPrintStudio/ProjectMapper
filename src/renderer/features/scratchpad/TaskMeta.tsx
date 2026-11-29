import { useEffect, useMemo, useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import {
  CARD_TYPES,
  CARD_TYPE_LABELS,
  type CardPriority,
  type CardType
} from '../../../shared/schema'
import {
  getDownstreamBlockedTasks,
  getDueDateStatus,
  getIncompleteBlockers,
  getRelatedCards,
  getRelatedTaskRollup,
  getUsedCategories,
  isCardComplete,
  isCardOnRoadmap
} from '../../../shared/projectModel'
import type { BlockerDropData, RelatedDropData } from '../../dnd/types'
import { CardTypeBadge } from '../../components/CardTypeBadge'
import { getScratchpadChecklistProgress } from '../../lib/taskLists'
import { requestConfirm } from '../../store/confirmStore'
import { useProjectStore } from '../../store/projectStore'

interface TaskMetaProps {
  cardId: string
  mode?: 'panel' | 'page'
}

function parseTagsInput(raw: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of raw.split(',')) {
    const t = part.trim()
    if (t && !seen.has(t)) {
      seen.add(t)
      out.push(t)
    }
  }
  return out
}

export function TaskMeta({ cardId, mode = 'panel' }: TaskMetaProps) {
  const project = useProjectStore((s) => s.project)
  const updateCard = useProjectStore((s) => s.updateCard)
  const changeCardType = useProjectStore((s) => s.changeCardType)
  const addCard = useProjectStore((s) => s.addCard)
  const removeCard = useProjectStore((s) => s.removeCard)
  const clearRoadmap = useProjectStore((s) => s.clearRoadmap)
  const toggleTaskComplete = useProjectStore((s) => s.toggleTaskComplete)
  const duplicateCard = useProjectStore((s) => s.duplicateCard)
  const linkRelated = useProjectStore((s) => s.linkRelated)
  const unlinkRelated = useProjectStore((s) => s.unlinkRelated)
  const toggleBlocker = useProjectStore((s) => s.toggleBlocker)
  const moveTaskState = useProjectStore((s) => s.moveTaskState)
  const selectCard = useProjectStore((s) => s.selectCard)
  const openCardPage = useProjectStore((s) => s.openCardPage)
  const navigateToRoadmapCell = useProjectStore((s) => s.navigateToRoadmapCell)
  const navigateToTaskState = useProjectStore((s) => s.navigateToTaskState)
  const navigateToDeck = useProjectStore((s) => s.navigateToDeck)
  const activeTab = useProjectStore((s) => s.activeTab)

  const card = project.cards.find((c) => c.id === cardId)
  const [titleInput, setTitleInput] = useState('')
  const [tagsInput, setTagsInput] = useState('')
  const [categoryInput, setCategoryInput] = useState('')
  const [relatedSearch, setRelatedSearch] = useState('')
  const [showRelatedPicker, setShowRelatedPicker] = useState(false)
  const [blockerSearch, setBlockerSearch] = useState('')

  const relatedDropData: RelatedDropData = { kind: 'related-drop', targetCardId: cardId }
  const { setNodeRef: setRelatedDropRef, isOver: isOverRelated } = useDroppable({
    id: `related-drop-${mode}-${cardId}`,
    data: relatedDropData
  })

  const blockerDropData: BlockerDropData = { kind: 'blocker-drop', targetCardId: cardId }
  const { setNodeRef: setBlockerDropRef, isOver: isOverBlocker } = useDroppable({
    id: `blocker-drop-${mode}-${cardId}`,
    data: blockerDropData,
    disabled: card?.card_type !== 'task'
  })

  useEffect(() => {
    if (!card) return
    setTitleInput(card.title)
    setTagsInput(card.tags.join(', '))
    setCategoryInput(card.category ?? '')
    setRelatedSearch('')
    setBlockerSearch('')
  }, [cardId, card?.title, card?.category, card?.tags.join('|')])

  const usedCategories = useMemo(() => getUsedCategories(project), [project])

  const otherCards = useMemo(
    () => project.cards.filter((c) => c.id !== cardId),
    [project.cards, cardId]
  )

  const otherTaskCards = useMemo(
    () => otherCards.filter((c) => c.card_type === 'task'),
    [otherCards]
  )

  const filteredRelatedCandidates = useMemo(() => {
    const q = relatedSearch.trim().toLowerCase()
    if (!q) return otherCards
    return otherCards.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        CARD_TYPE_LABELS[c.card_type].toLowerCase().includes(q) ||
        (c.category?.toLowerCase().includes(q) ?? false)
    )
  }, [otherCards, relatedSearch])

  const filteredBlockerTasks = useMemo(() => {
    const q = blockerSearch.trim().toLowerCase()
    if (!q) return otherTaskCards
    return otherTaskCards.filter((t) => t.title.toLowerCase().includes(q))
  }, [otherTaskCards, blockerSearch])

  if (!card) return null

  const isTask = card.card_type === 'task'
  const blockers = isTask ? getIncompleteBlockers(project, cardId) : []
  const downstream = isTask ? getDownstreamBlockedTasks(project, cardId) : []
  const relatedCards = getRelatedCards(project, cardId)
  const taskRollup = getRelatedTaskRollup(project, cardId)
  const onRoadmap = isCardOnRoadmap(card)
  const complete = isCardComplete(project, card)
  const dueStatus = getDueDateStatus(card.due_date)
  const checklist = getScratchpadChecklistProgress(card.scratchpad)
  const categoryListId = `category-suggestions-${mode}-${cardId}`

  const commitTitle = () => {
    const trimmed = titleInput.trim() || 'Untitled card'
    setTitleInput(trimmed)
    if (trimmed !== card.title) {
      updateCard(cardId, { title: trimmed })
    }
  }

  const commitTags = () => {
    const parsed = parseTagsInput(tagsInput)
    if (parsed.join('|') !== card.tags.join('|')) {
      updateCard(cardId, { tags: parsed })
    }
  }

  const applyCategoryInput = () => {
    const trimmed = categoryInput.trim()
    const next = trimmed || null
    if (next !== card.category) {
      updateCard(cardId, { category: next })
    }
  }

  const changeTaskState = (stateId: string) => {
    if (!isTask || stateId === card.task_state_id) return
    const maxOrder = Math.max(
      -1,
      ...project.cards
        .filter((c) => c.card_type === 'task' && c.task_state_id === stateId)
        .map((c) => c.task_state_order)
    )
    moveTaskState(cardId, stateId, maxOrder + 1)
  }

  const dueDateClass =
    dueStatus === 'overdue'
      ? 'task-meta__due--overdue'
      : dueStatus === 'due-soon'
        ? 'task-meta__due--soon'
        : ''

  return (
    <div className={`task-meta ${mode === 'page' ? 'task-meta--page' : ''}`}>
      {mode === 'panel' && (
        <label className="field">
          <span className="field__label">Title</span>
          <input
            className="field__control"
            value={titleInput}
            onChange={(e) => {
              setTitleInput(e.target.value)
              if (e.target.value.trim()) {
                updateCard(cardId, { title: e.target.value })
              }
            }}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                commitTitle()
                ;(e.target as HTMLInputElement).blur()
              }
            }}
          />
        </label>
      )}

      <div className="task-meta__row">
        <label className="field">
          <span className="field__label">Card Type</span>
          <select
            className="field__control"
            value={card.card_type}
            onChange={(e) => changeCardType(cardId, e.target.value as CardType)}
          >
            {CARD_TYPES.map((t) => (
              <option key={t} value={t}>
                {CARD_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Priority</span>
          <select
            className="field__control"
            value={card.priority}
            onChange={(e) =>
              updateCard(cardId, { priority: e.target.value as CardPriority })
            }
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </label>
      </div>

      <div className="task-meta__row">
        {isTask && (
          <label className="field">
            <span className="field__label">Task State</span>
            <select
              className="field__control"
              value={card.task_state_id ?? ''}
              onChange={(e) => changeTaskState(e.target.value)}
            >
              {project.task_states.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                  {s.is_active ? ' (Active)' : ''}
                  {s.is_complete ? ' (Complete)' : ''}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={`field ${dueDateClass}`}>
          <span className="field__label">Due date</span>
          <input
            className="field__control"
            type="date"
            value={card.due_date ?? ''}
            onChange={(e) =>
              updateCard(cardId, { due_date: e.target.value || null })
            }
          />
        </label>
      </div>

      <div className="task-meta__roadmap-row">
        <label className="field">
          <span className="field__label">Dev Channel</span>
          <select
            className="field__control"
            value={card.dev_channel_id ?? ''}
            onChange={(e) => {
              const channelId = e.target.value || null
              updateCard(cardId, { dev_channel_id: channelId })
            }}
          >
            <option value="">— None —</option>
            {project.dev_channels.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Dev Stage</span>
          <select
            className="field__control"
            value={card.dev_stage_id ?? ''}
            onChange={(e) => {
              const stageId = e.target.value || null
              updateCard(cardId, { dev_stage_id: stageId })
            }}
          >
            <option value="">— None —</option>
            {project.dev_stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </label>
        {onRoadmap && (
          <button
            type="button"
            className="btn task-meta__remove-roadmap"
            onClick={() => clearRoadmap(cardId)}
          >
            Clear roadmap
          </button>
        )}
      </div>

      <div className="task-meta__row">
        <label className="field">
          <span className="field__label">Category</span>
          <input
            type="text"
            className="field__control"
            value={categoryInput}
            onChange={(e) => setCategoryInput(e.target.value)}
            onBlur={applyCategoryInput}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                applyCategoryInput()
                ;(e.target as HTMLInputElement).blur()
              }
            }}
            placeholder="Category…"
            list={categoryListId}
          />
          <datalist id={categoryListId}>
            {usedCategories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label className="field">
          <span className="field__label">Tags (comma-separated)</span>
          <input
            className="field__control"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            onBlur={commitTags}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                commitTags()
                ;(e.target as HTMLInputElement).blur()
              }
            }}
            placeholder="e.g. vfx, ui, boss"
          />
        </label>
      </div>

      <label className="field">
        <span className="field__label">Short Description</span>
        <textarea
          className="field__control"
          value={card.description}
          onChange={(e) => updateCard(cardId, { description: e.target.value })}
          rows={2}
        />
      </label>

      {(checklist || taskRollup) && (
        <div className="task-meta__checklist">
          {checklist && (
            <>
              <span className="field__label">Checklist</span>
              <span
                className={
                  checklist.done === checklist.total
                    ? 'kanban-card__checklist kanban-card__checklist--done'
                    : 'kanban-card__checklist'
                }
              >
                ☑ {checklist.done}/{checklist.total}
              </span>
            </>
          )}
          {taskRollup && (
            <>
              <span className="field__label">Linked Tasks</span>
              <span
                className={
                  taskRollup.complete === taskRollup.total
                    ? 'kanban-card__checklist kanban-card__checklist--done'
                    : 'kanban-card__checklist'
                }
              >
                {taskRollup.complete}/{taskRollup.total}
              </span>
            </>
          )}
        </div>
      )}

      {/* Related Cards (all card types — supports drag-and-drop) */}
      <div
        ref={setRelatedDropRef}
        className={`field meta-drop-section ${isOverRelated ? 'drop-target--over' : ''}`}
      >
        <div className="meta-section-header">
          <span className="field__label">
            Related Cards ({relatedCards.length}) · drop cards here
          </span>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => setShowRelatedPicker((v) => !v)}
          >
            {showRelatedPicker ? 'Done' : '+ Link / Create'}
          </button>
        </div>

        {relatedCards.length > 0 && (
          <ul className="task-meta__blocker-list task-meta__related-list" role="list">
            {relatedCards.map((rel) => {
              const relDone = isCardComplete(project, rel)
              const relCheck = getScratchpadChecklistProgress(rel.scratchpad)
              return (
                <li key={rel.id} className="task-meta__blocker-row">
                  <CardTypeBadge type={rel.card_type} compact />
                  <button
                    type="button"
                    className={`task-meta__link-title ${relDone ? 'task-meta__link-title--done' : ''}`}
                    title={
                      mode === 'page'
                        ? 'Click to open · Alt+Click to inspect in Side Panel'
                        : 'Click to inspect · Ctrl+Click to open Card Page'
                    }
                    onClick={(e) => {
                      if (mode === 'page') {
                        if (e.altKey) selectCard(rel.id)
                        else openCardPage(rel.id)
                      } else if (e.ctrlKey || e.metaKey) {
                        openCardPage(rel.id)
                      } else {
                        selectCard(rel.id)
                      }
                    }}
                  >
                    {rel.title}
                  </button>
                  {relCheck && (
                    <span className="kanban-card__checklist">
                      {relCheck.done}/{relCheck.total}
                    </span>
                  )}
                  {mode === 'page' && (
                    <button
                      type="button"
                      className="icon-btn"
                      title="Inspect side-by-side in Side Panel"
                      onClick={() => selectCard(rel.id)}
                    >
                      ◫
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-btn"
                    title="Open Card Page"
                    onClick={() => openCardPage(rel.id)}
                  >
                    ↗
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn--danger"
                    title="Unlink card"
                    onClick={() => unlinkRelated(cardId, rel.id)}
                  >
                    ×
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {showRelatedPicker && (
          <div className="meta-related-picker">
            <div className="meta-quick-create">
              <span className="field__label">Create &amp; link:</span>
              {CARD_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  className="btn btn--sm"
                  onClick={() =>
                    addCard({
                      cardType: t,
                      devChannelId: card.dev_channel_id,
                      devStageId: card.dev_stage_id,
                      category: card.category,
                      relatedToCardId: cardId
                    })
                  }
                >
                  + {CARD_TYPE_LABELS[t]}
                </button>
              ))}
            </div>
            <input
              type="search"
              className="field__control task-meta__blocker-search"
              value={relatedSearch}
              onChange={(e) => setRelatedSearch(e.target.value)}
              placeholder="Search cards to link…"
            />
            <ul className="task-meta__blocker-list" role="list">
              {filteredRelatedCandidates.length === 0 ? (
                <li className="task-meta__blocker-empty">
                  {otherCards.length === 0 ? 'No other cards' : 'No matching cards'}
                </li>
              ) : (
                filteredRelatedCandidates.map((c) => {
                  const linked = card.related_card_ids.includes(c.id)
                  return (
                    <li key={c.id} className="task-meta__blocker-row">
                      <CardTypeBadge type={c.card_type} compact />
                      <span className="task-meta__blocker-title">{c.title}</span>
                      <input
                        type="checkbox"
                        className="task-meta__blocker-check"
                        checked={linked}
                        onChange={() =>
                          linked ? unlinkRelated(cardId, c.id) : linkRelated(cardId, c.id)
                        }
                        aria-label={`Relate ${c.title}`}
                      />
                    </li>
                  )
                })
              )}
            </ul>
          </div>
        )}
      </div>

      {/* Dependencies (Task cards only — supports drag-and-drop) */}
      {isTask && (
        <div
          ref={setBlockerDropRef}
          className={`field meta-drop-section ${isOverBlocker ? 'drop-target--over' : ''}`}
        >
          <span className="field__label">
            Blocking Tasks ({card.blocking_card_ids.length}) · drop Task cards here
          </span>
          <input
            type="search"
            className="field__control task-meta__blocker-search"
            value={blockerSearch}
            onChange={(e) => setBlockerSearch(e.target.value)}
            placeholder="Search Task cards…"
          />
          <ul className="task-meta__blocker-list" role="list">
            {filteredBlockerTasks.length === 0 ? (
              <li className="task-meta__blocker-empty">
                {otherTaskCards.length === 0 ? 'No other Task cards' : 'No matching Task cards'}
              </li>
            ) : (
              filteredBlockerTasks.map((t) => (
                <li key={t.id} className="task-meta__blocker-row">
                  <button
                    type="button"
                    className="task-meta__link-title"
                    onClick={() =>
                      mode === 'page' ? openCardPage(t.id) : selectCard(t.id)
                    }
                  >
                    {t.title}
                  </button>
                  <input
                    type="checkbox"
                    className="task-meta__blocker-check"
                    checked={card.blocking_card_ids.includes(t.id)}
                    onChange={() => toggleBlocker(cardId, t.id)}
                    aria-label={`Block on ${t.title}`}
                  />
                </li>
              ))
            )}
          </ul>
          {blockers.length > 0 && (
            <div className="task-meta__blockers-warn">
              Incomplete blockers: {blockers.map((b) => b.title).join(', ')}
            </div>
          )}
          {downstream.length > 0 && (
            <div className="task-meta__downstream-info">
              Blocks ({downstream.length}):{' '}
              {downstream.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className="kanban-card__nav-link"
                  onClick={() => (mode === 'page' ? openCardPage(d.id) : selectCard(d.id))}
                >
                  {d.title}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {mode === 'panel' && (
        <div className="task-meta__actions">
          {isTask && (
            <button type="button" className="btn" onClick={() => toggleTaskComplete(cardId)}>
              {complete ? 'Mark incomplete' : 'Mark complete'}
            </button>
          )}
          <button type="button" className="btn" onClick={() => duplicateCard(cardId)}>
            Duplicate
          </button>
          {onRoadmap && card.dev_channel_id && card.dev_stage_id && activeTab !== 'roadmap' && (
            <button
              type="button"
              className="btn"
              onClick={() =>
                navigateToRoadmapCell(cardId, card.dev_channel_id!, card.dev_stage_id!)
              }
            >
              Show on Roadmap
            </button>
          )}
          {isTask && card.task_state_id && activeTab !== 'kanban' && (
            <button
              type="button"
              className="btn"
              onClick={() => navigateToTaskState(cardId, card.task_state_id!)}
            >
              Show on Kanban
            </button>
          )}
          {activeTab !== 'decks' && (
            <button
              type="button"
              className="btn"
              onClick={() => navigateToDeck(cardId)}
            >
              Show in Decks
            </button>
          )}
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => {
              void requestConfirm('Delete this card?').then((ok) => {
                if (ok) removeCard(cardId)
              })
            }}
          >
            Delete card
          </button>
        </div>
      )}
    </div>
  )
}
