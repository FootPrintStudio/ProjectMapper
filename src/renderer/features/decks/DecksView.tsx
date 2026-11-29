import { useMemo, useState, type CSSProperties } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import {
  CARD_TYPES,
  CARD_TYPE_HUES,
  CARD_TYPE_LABELS,
  CARD_TYPE_SHORT_LABELS,
  type Card,
  type CardPriority,
  type CardType,
  type DeckGroupBy
} from '../../../shared/schema'
import { kanbanColumnAccent, roadmapColumnAccent } from '../../../shared/roadmapColors'
import {
  UNASSIGNED_DECK_KEY,
  getCardsInDeckBucket,
  isCardComplete
} from '../../../shared/projectModel'
import type { DeckDropData } from '../../dnd/types'
import { deckCardDragId } from '../../dnd/taskDragId'
import { useTabActive } from '../../dnd/useTabActive'
import { HeaderSummary } from '../../components/HeaderSummary'
import { TaskCard } from '../../components/TaskCard'
import { ContextMenu } from '../../ui/ContextMenu'
import { deckBucketDomId } from '../../lib/navigation'
import { useDeckNavHighlightScroll } from '../../lib/useNavHighlightScroll'
import { useProjectStore } from '../../store/projectStore'

interface DeckDescriptor {
  key: string
  title: string
  subtitle?: string
  accent: string
  unassigned?: boolean
}

function hashCategoryHue(name: string): number {
  let h = 0
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) % 360
  }
  return h
}

const PRIORITIES: { id: CardPriority; label: string }[] = [
  { id: 'critical', label: 'Critical' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' }
]

interface DeckColumnProps {
  deck: DeckDescriptor
  groupBy: DeckGroupBy
  cards: Card[]
  totalInBucket: number
  onQuickCreate: (cardType: CardType) => void
}

function DeckColumn({
  deck,
  groupBy,
  cards,
  totalInBucket,
  onQuickCreate
}: DeckColumnProps) {
  const project = useProjectStore((s) => s.project)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const tabActive = useTabActive('decks')

  const dropData: DeckDropData = {
    kind: 'deck-drop',
    groupBy,
    bucketKey: deck.key,
    tab: 'decks'
  }
  const { setNodeRef, isOver } = useDroppable({
    id: `deck-drop-${groupBy}-${deck.key}`,
    data: dropData,
    disabled: !tabActive
  })

  const sortIds = cards.map((c) => deckCardDragId(c.id))
  const style: CSSProperties = {
    '--kanban-accent': deck.accent
  } as CSSProperties

  const taskCards = cards.filter((c) => c.card_type === 'task')
  const doneTasks = taskCards.filter((c) => isCardComplete(project, c)).length
  const summaryLabel =
    taskCards.length > 0
      ? cards.length > taskCards.length
        ? `${doneTasks}/${taskCards.length} · ${cards.length}`
        : `${doneTasks}/${taskCards.length}`
      : String(cards.length)
  const summaryTitle =
    totalInBucket !== cards.length
      ? `Showing ${cards.length} of ${totalInBucket} cards in deck`
      : `${cards.length} card${cards.length === 1 ? '' : 's'} in deck`

  const defaultCreateType: CardType =
    groupBy === 'type' && (deck.key as CardType) ? (deck.key as CardType) : 'task'

  return (
    <div
      id={deckBucketDomId(deck.key)}
      className={`kanban-column deck-column ${deck.unassigned ? 'deck-column--unassigned' : ''}`}
      style={style}
    >
      <div className="kanban-column__header-wrap">
        <div className="kanban-column__header header-surface">
          <div className="kanban-column__title-banner deck-column__banner">
            <span className="header-title">{deck.title}</span>
          </div>
          {deck.subtitle && <span className="header-desc">{deck.subtitle}</span>}
          <div className="kanban-column__header-meta">
            <HeaderSummary label={summaryLabel} title={summaryTitle} />
            <div className="header-actions">
              <button
                type="button"
                className="icon-btn"
                title={
                  groupBy === 'type'
                    ? `Add ${CARD_TYPE_LABELS[defaultCreateType]} card`
                    : 'Add card to this deck (right-click deck for other types)'
                }
                onClick={() => onQuickCreate(defaultCreateType)}
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>

      <SortableContext items={sortIds} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={`kanban-column__cards ${isOver ? 'drop-target--over' : ''}`}
          onContextMenu={(e) => {
            if ((e.target as HTMLElement).closest('.kanban-card')) return
            e.preventDefault()
            setMenu({ x: e.clientX, y: e.clientY })
          }}
        >
          {cards.length === 0 ? (
            <div className="deck-column__empty">
              Drop cards here or click + to add to <strong>{deck.title}</strong>
            </div>
          ) : (
            cards.map((card) => (
              <TaskCard
                key={card.id}
                card={card}
                source="decks"
                surface="decks"
                deckBucketKey={deck.key}
              />
            ))
          )}
        </div>
      </SortableContext>

      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={
            groupBy === 'type'
              ? [
                  {
                    label: `New ${CARD_TYPE_LABELS[defaultCreateType]}`,
                    onClick: () => onQuickCreate(defaultCreateType)
                  }
                ]
              : CARD_TYPES.map((t) => ({
                  label: `New ${CARD_TYPE_LABELS[t]} in "${deck.title}"`,
                  onClick: () => onQuickCreate(t)
                }))
          }
        />
      )}
    </div>
  )
}

export function DecksView() {
  const project = useProjectStore((s) => s.project)
  const groupBy = useProjectStore((s) => s.decksGroupBy)
  const setGroupBy = useProjectStore((s) => s.setDecksGroupBy)
  const navHighlight = useProjectStore((s) => s.navHighlight)
  const addCard = useProjectStore((s) => s.addCard)
  const addCategory = useProjectStore((s) => s.addCategory)
  const addDevChannel = useProjectStore((s) => s.addDevChannel)
  const addDevStage = useProjectStore((s) => s.addDevStage)

  const [selectedPriorities, setSelectedPriorities] = useState<CardPriority[]>([])
  const [selectedTypes, setSelectedTypes] = useState<CardType[]>([])
  const [selectedTag, setSelectedTag] = useState<string>('')
  const [tagQuery, setTagQuery] = useState('')
  const [hideComplete, setHideComplete] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [addingCategory, setAddingCategory] = useState(false)

  const deckNavTarget = navHighlight?.kind === 'deck-bucket' ? navHighlight : null
  useDeckNavHighlightScroll(deckNavTarget)

  const allTags = useMemo(() => {
    const s = new Set<string>()
    for (const c of project.cards) {
      for (const t of c.tags) s.add(t)
    }
    return [...s].sort((a, b) => a.localeCompare(b))
  }, [project.cards])

  const decks: DeckDescriptor[] = useMemo(() => {
    if (groupBy === 'type') {
      return CARD_TYPES.map((t) => ({
        key: t,
        title: CARD_TYPE_LABELS[t],
        subtitle:
          t === 'task'
            ? 'Actionable Kanban & Sequence items'
            : t === 'asset'
              ? 'Pipeline & subtracker assets'
              : t === 'design'
                ? 'System rules & design specs'
                : 'High-level feature hubs',
        accent: kanbanColumnAccent(CARD_TYPE_HUES[t])
      }))
    }
    if (groupBy === 'channel') {
      return [
        ...project.dev_channels.map((c) => ({
          key: c.id,
          title: c.title,
          subtitle: c.description || undefined,
          accent: kanbanColumnAccent(c.hue)
        })),
        {
          key: UNASSIGNED_DECK_KEY,
          title: 'Unassigned Channel',
          accent: roadmapColumnAccent(68),
          unassigned: true
        }
      ]
    }
    if (groupBy === 'stage') {
      return [
        ...project.dev_stages.map((s) => ({
          key: s.id,
          title: s.title,
          subtitle: s.description || undefined,
          accent: roadmapColumnAccent(s.value)
        })),
        {
          key: UNASSIGNED_DECK_KEY,
          title: 'Unassigned Stage',
          accent: roadmapColumnAccent(68),
          unassigned: true
        }
      ]
    }

    // Category grouping
    const cats = new Set<string>(project.categories)
    for (const c of project.cards) {
      if (c.category) cats.add(c.category)
    }
    const sortedCats = [...cats].sort((a, b) => a.localeCompare(b))
    return [
      ...sortedCats.map((cat) => ({
        key: cat,
        title: cat,
        accent: kanbanColumnAccent(hashCategoryHue(cat))
      })),
      {
        key: UNASSIGNED_DECK_KEY,
        title: 'Uncategorized',
        accent: roadmapColumnAccent(68),
        unassigned: true
      }
    ]
  }, [groupBy, project.categories, project.cards, project.dev_channels, project.dev_stages])

  const togglePriority = (p: CardPriority) => {
    setSelectedPriorities((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
    )
  }

  const toggleType = (t: CardType) => {
    setSelectedTypes((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
    )
  }

  const hasActiveFilters =
    selectedPriorities.length > 0 ||
    selectedTypes.length > 0 ||
    selectedTag !== '' ||
    tagQuery.trim() !== '' ||
    hideComplete

  const resetFilters = () => {
    setSelectedPriorities([])
    setSelectedTypes([])
    setSelectedTag('')
    setTagQuery('')
    setHideComplete(false)
  }

  const filterCard = (card: Card): boolean => {
    if (hideComplete && isCardComplete(project, card)) return false
    if (selectedPriorities.length > 0 && !selectedPriorities.includes(card.priority)) {
      return false
    }
    if (groupBy !== 'type' && selectedTypes.length > 0 && !selectedTypes.includes(card.card_type)) {
      return false
    }
    if (selectedTag && !card.tags.includes(selectedTag)) return false
    const q = tagQuery.trim().toLowerCase()
    if (q) {
      const inTags = card.tags.some((t) => t.toLowerCase().includes(q))
      const inTitle = card.title.toLowerCase().includes(q)
      if (!inTags && !inTitle) return false
    }
    return true
  }

  const createInDeck = (deckKey: string, cardType: CardType) => {
    if (groupBy === 'category') {
      addCard({
        cardType,
        category: deckKey === UNASSIGNED_DECK_KEY ? null : deckKey
      })
    } else if (groupBy === 'channel') {
      addCard({
        cardType,
        devChannelId: deckKey === UNASSIGNED_DECK_KEY ? null : deckKey
      })
    } else if (groupBy === 'stage') {
      addCard({
        cardType,
        devStageId: deckKey === UNASSIGNED_DECK_KEY ? null : deckKey
      })
    } else {
      addCard({ cardType: deckKey as CardType })
    }
  }

  const submitNewCategory = () => {
    const trimmed = newCategoryName.trim()
    if (trimmed) {
      addCategory(trimmed)
      addCard({ cardType: 'task', category: trimmed })
    }
    setNewCategoryName('')
    setAddingCategory(false)
  }

  return (
    <div className="decks-view">
      <div className="view-toolbar decks-toolbar">
        <div className="view-toolbar__group">
          <span className="view-toolbar__label">Organize Decks</span>
          {(
            [
              ['category', 'Category'],
              ['channel', 'Dev Channel'],
              ['stage', 'Dev Stage'],
              ['type', 'Card Type']
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`btn btn--sm ${groupBy === id ? 'btn--active' : ''}`}
              onClick={() => setGroupBy(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="view-toolbar__group">
          {groupBy === 'category' &&
            (addingCategory ? (
              <span className="decks-inline-create">
                <input
                  className="field__control field__control--sm"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Category name…"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submitNewCategory()
                    if (e.key === 'Escape') setAddingCategory(false)
                  }}
                />
                <button
                  type="button"
                  className="btn btn--sm btn--primary"
                  onClick={submitNewCategory}
                >
                  Create
                </button>
              </span>
            ) : (
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => setAddingCategory(true)}
              >
                + Category Deck
              </button>
            ))}
          {groupBy === 'channel' && (
            <button type="button" className="btn btn--sm" onClick={() => addDevChannel()}>
              + Dev Channel
            </button>
          )}
          {groupBy === 'stage' && (
            <button type="button" className="btn btn--sm" onClick={() => addDevStage()}>
              + Dev Stage
            </button>
          )}
          <button type="button" className="btn btn--sm btn--primary" onClick={() => addCard()}>
            + Card
          </button>
        </div>

        <div className="view-toolbar__group">
          <span className="view-toolbar__label">Priority</span>
          {PRIORITIES.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`btn btn--sm ${selectedPriorities.includes(p.id) ? 'btn--active' : ''}`}
              onClick={() => togglePriority(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        {groupBy !== 'type' && (
          <div className="view-toolbar__group">
            <span className="view-toolbar__label">Type</span>
            {CARD_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                className={`btn btn--sm ${selectedTypes.includes(t) ? 'btn--active' : ''}`}
                onClick={() => toggleType(t)}
              >
                {CARD_TYPE_SHORT_LABELS[t]}
              </button>
            ))}
          </div>
        )}

        <div className="view-toolbar__group">
          <span className="view-toolbar__label">Tag / Search</span>
          <input
            type="search"
            className="field__control field__control--sm decks-filter-input"
            value={tagQuery}
            onChange={(e) => setTagQuery(e.target.value)}
            placeholder="Filter tags or title…"
          />
          {allTags.length > 0 && (
            <select
              className="field__control field__control--sm decks-tag-select"
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
            >
              <option value="">All tags ({allTags.length})</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  #{t}
                </option>
              ))}
            </select>
          )}
          <label className="panel-bar__toggle">
            <input
              type="checkbox"
              checked={hideComplete}
              onChange={(e) => setHideComplete(e.target.checked)}
            />
            Hide completed
          </label>
          {hasActiveFilters && (
            <button type="button" className="btn btn--sm" onClick={resetFilters}>
              Reset filters
            </button>
          )}
        </div>
      </div>

      <div className="kanban-columns decks-columns">
        {decks.map((deck) => {
          const bucketCards = getCardsInDeckBucket(project, groupBy, deck.key)
          const visible = bucketCards.filter(filterCard)
          return (
            <DeckColumn
              key={`${groupBy}-${deck.key}`}
              deck={deck}
              groupBy={groupBy}
              cards={visible}
              totalInBucket={bucketCards.length}
              onQuickCreate={(cardType) => createInDeck(deck.key, cardType)}
            />
          )
        })}
      </div>
    </div>
  )
}
