import { useEffect, useState, type CSSProperties } from 'react'
import {
  CARD_TYPES,
  CARD_TYPE_HUES,
  CARD_TYPE_LABELS,
  CARD_TYPE_SHORT_LABELS
} from '../../../shared/schema'
import { kanbanColumnAccent } from '../../../shared/roadmapColors'
import {
  getDevLocationLabel,
  getRelatedCards,
  getTaskStateForCard,
  isCardComplete,
  isCardOnRoadmap
} from '../../../shared/projectModel'
import { CardTypeBadge } from '../../components/CardTypeBadge'
import { PriorityBadge } from '../../components/PriorityBadge'
import { TaskCard } from '../../components/TaskCard'
import { Scratchpad } from '../scratchpad/Scratchpad'
import { TaskMeta } from '../scratchpad/TaskMeta'
import { requestConfirm } from '../../store/confirmStore'
import { useProjectStore } from '../../store/projectStore'

export function CardPageView() {
  const project = useProjectStore((s) => s.project)
  const focusedCardId = useProjectStore((s) => s.focusedCardId)
  const recentCardIds = useProjectStore((s) => s.recentCardIds)
  const openCardPage = useProjectStore((s) => s.openCardPage)
  const closeRecentCard = useProjectStore((s) => s.closeRecentCard)
  const addCard = useProjectStore((s) => s.addCard)
  const updateCard = useProjectStore((s) => s.updateCard)
  const duplicateCard = useProjectStore((s) => s.duplicateCard)
  const removeCard = useProjectStore((s) => s.removeCard)
  const toggleTaskComplete = useProjectStore((s) => s.toggleTaskComplete)
  const navigateToRoadmapCell = useProjectStore((s) => s.navigateToRoadmapCell)
  const navigateToTaskState = useProjectStore((s) => s.navigateToTaskState)
  const navigateToDeck = useProjectStore((s) => s.navigateToDeck)

  const card =
    project.cards.find((c) => c.id === focusedCardId) ?? project.cards[0] ?? null

  const [titleInput, setTitleInput] = useState(card?.title ?? '')

  useEffect(() => {
    setTitleInput(card?.title ?? '')
  }, [card?.id, card?.title])

  const recentCards = recentCardIds
    .map((id) => project.cards.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c))

  if (!card) {
    return (
      <div className="card-page card-page--empty">
        <div className="card-page__empty-box">
          <h2>No Cards in Project Yet</h2>
          <p>
            Create a Card to open its dedicated planning workspace, Markdown subtrackers, and
            linked relationships:
          </p>
          <div className="card-page__create-row">
            {CARD_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                className="btn btn--primary"
                onClick={() => addCard({ cardType: t })}
              >
                + {CARD_TYPE_LABELS[t]}
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  const isTask = card.card_type === 'task'
  const complete = isCardComplete(project, card)
  const onRoadmap = isCardOnRoadmap(card)
  const devLabel = getDevLocationLabel(project, card)
  const state = getTaskStateForCard(project, card)
  const relatedCards = getRelatedCards(project, card.id)

  const accentStyle: CSSProperties = {
    '--card-type-accent': kanbanColumnAccent(CARD_TYPE_HUES[card.card_type])
  } as CSSProperties

  const commitTitle = () => {
    const trimmed = titleInput.trim() || 'Untitled card'
    setTitleInput(trimmed)
    if (trimmed !== card.title) {
      updateCard(card.id, { title: trimmed })
    }
  }

  return (
    <div className="card-page" style={accentStyle}>
      {/* Recent / Open Card Sub-Tabs + Quick Switcher */}
      <div className="card-page__tabs-bar">
        <div className="card-page__tabs" role="tablist" aria-label="Recent cards">
          {recentCards.map((rc) => {
            const active = rc.id === card.id
            return (
              <div
                key={rc.id}
                className={`card-page__tab ${active ? 'card-page__tab--active' : ''}`}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className="card-page__tab-btn"
                  onClick={() => openCardPage(rc.id)}
                >
                  <span className="card-page__tab-type">
                    {CARD_TYPE_SHORT_LABELS[rc.card_type]}
                  </span>
                  <span className="card-page__tab-title">{rc.title}</span>
                </button>
                {recentCards.length > 1 && (
                  <button
                    type="button"
                    className="icon-btn card-page__tab-close"
                    title="Remove from recent strip"
                    onClick={() => closeRecentCard(rc.id)}
                  >
                    ×
                  </button>
                )}
              </div>
            )
          })}
        </div>

        <div className="card-page__switcher">
          <select
            className="field__control field__control--sm"
            value={card.id}
            onChange={(e) => openCardPage(e.target.value)}
            aria-label="Jump to card"
          >
            {project.cards.map((c) => (
              <option key={c.id} value={c.id}>
                [{CARD_TYPE_SHORT_LABELS[c.card_type]}] {c.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn--sm btn--primary"
            onClick={() => addCard({ cardType: card.card_type })}
          >
            + {CARD_TYPE_SHORT_LABELS[card.card_type]}
          </button>
        </div>
      </div>

      {/* Card Banner Header */}
      <header className="card-page__header">
        <div className="card-page__header-main">
          <CardTypeBadge type={card.card_type} />
          <input
            className="card-page__title-input"
            value={titleInput}
            onChange={(e) => {
              setTitleInput(e.target.value)
              if (e.target.value.trim()) updateCard(card.id, { title: e.target.value })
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
          <PriorityBadge priority={card.priority} />
          {state && (
            <span
              className={`kanban-card__state-pill ${state.is_active ? 'kanban-card__state-pill--active' : ''} ${state.is_complete ? 'kanban-card__state-pill--complete' : ''}`}
            >
              {state.is_active ? '● ' : ''}
              {state.title}
            </span>
          )}
          {devLabel && <span className="card-page__crumb">{devLabel}</span>}
          {card.category && <span className="tag-chip kanban-card__category">{card.category}</span>}
        </div>

        <div className="card-page__header-actions">
          {isTask && (
            <button
              type="button"
              className={`btn btn--sm ${complete ? '' : 'btn--primary'}`}
              onClick={() => toggleTaskComplete(card.id)}
            >
              {complete ? 'Mark Incomplete' : 'Mark Complete'}
            </button>
          )}
          {onRoadmap && card.dev_channel_id && card.dev_stage_id && (
            <button
              type="button"
              className="btn btn--sm"
              onClick={() =>
                navigateToRoadmapCell(card.id, card.dev_channel_id!, card.dev_stage_id!)
              }
            >
              Roadmap
            </button>
          )}
          {isTask && card.task_state_id && (
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => navigateToTaskState(card.id, card.task_state_id!)}
            >
              Kanban
            </button>
          )}
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => navigateToDeck(card.id)}
          >
            Decks
          </button>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => duplicateCard(card.id)}
          >
            Duplicate
          </button>
          <button
            type="button"
            className="btn btn--sm btn--danger"
            onClick={() => {
              void requestConfirm('Delete this card?').then((ok) => {
                if (ok) removeCard(card.id)
              })
            }}
          >
            Delete
          </button>
        </div>
      </header>

      {/* Main Workspace: Elevated Scratchpad + Right Metadata & Relations Rail */}
      <div className="card-page__body">
        <div className="card-page__scratchpad-col">
          <Scratchpad cardId={card.id} scope="page" />
        </div>
        <aside className="card-page__meta-col">
          <TaskMeta cardId={card.id} mode="page" />
          {relatedCards.length > 0 && (
            <div className="card-page__related-cards-tray">
              <div className="card-page__tray-title overline">
                Linked Cards — drag into Scratchpad to embed
              </div>
              <div className="card-page__tray-list">
                {relatedCards.map((rc) => (
                  <TaskCard
                    key={rc.id}
                    card={rc}
                    source="card"
                    surface="relation"
                    scopeKey="page"
                  />
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
