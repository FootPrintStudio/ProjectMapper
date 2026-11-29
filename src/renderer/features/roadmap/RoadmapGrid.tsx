import { useState, type MouseEvent, type CSSProperties } from 'react'
import { useDroppable } from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  horizontalListSortingStrategy,
  verticalListSortingStrategy
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  CARD_TYPES,
  CARD_TYPE_LABELS,
  CARD_TYPE_SHORT_LABELS,
  type CardType
} from '../../../shared/schema'
import {
  roadmapCellAccent,
  roadmapColumnAccent,
  roadmapRowAccent
} from '../../../shared/roadmapColors'
import {
  countCardsInDevChannel,
  getCardsInRoadmapCell,
  getDevStageProgress,
  groupCardsByCategory,
  isDevStageComplete
} from '../../../shared/projectModel'
import { requestConfirm } from '../../store/confirmStore'
import { useProjectStore } from '../../store/projectStore'
import { HeaderSummary } from '../../components/HeaderSummary'
import {
  RoadmapLabelModal,
  type ColumnEditResult,
  type RowEditResult
} from '../../ui/RoadmapLabelModal'
import type {
  DevChannelDragData,
  DevStageDragData,
  RoadmapCellDropData
} from '../../dnd/types'
import { useTabActive } from '../../dnd/useTabActive'
import { TaskCard } from '../../components/TaskCard'
import { UnplacedTasksZone } from '../../components/UnplacedTasksZone'
import { ContextMenu } from '../../ui/ContextMenu'
import { roadmapCellDomId } from '../../lib/navigation'
import { useRoadmapNavHighlightScroll } from '../../lib/useNavHighlightScroll'
import { roadmapCardDragId } from '../../dnd/taskDragId'

function RoadmapCell({
  channelId,
  stageId,
  typeFilter
}: {
  channelId: string
  stageId: string
  typeFilter: CardType | 'all'
}) {
  const project = useProjectStore((s) => s.project)
  const channel = project.dev_channels.find((c) => c.id === channelId)
  const stage = project.dev_stages.find((s) => s.id === stageId)
  const allCards = getCardsInRoadmapCell(project, channelId, stageId)
  const cards =
    typeFilter === 'all' ? allCards : allCards.filter((c) => c.card_type === typeFilter)
  const grouped = groupCardsByCategory(cards)
  const addCardInRoadmapCell = useProjectStore((s) => s.addCardInRoadmapCell)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)

  const tabActive = useTabActive('roadmap')
  const dropData: RoadmapCellDropData = {
    kind: 'roadmap-cell',
    channelId,
    stageId,
    tab: 'roadmap'
  }
  const { setNodeRef, isOver } = useDroppable({
    id: `cell-${channelId}-${stageId}`,
    data: dropData,
    disabled: !tabActive
  })

  const hue = channel?.hue ?? 210
  const value = stage?.value ?? 92
  const stageComplete = isDevStageComplete(project, stageId)
  const cellStyle: CSSProperties = {
    '--roadmap-accent': roadmapCellAccent(hue, value)
  } as CSSProperties

  const categories = [...grouped.keys()].sort((a, b) => {
    if (a === null) return 1
    if (b === null) return -1
    return a.localeCompare(b)
  })

  const onContextMenu = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('.kanban-card')) return
    e.preventDefault()
    setMenu({ x: e.clientX, y: e.clientY })
  }

  return (
    <div
      id={roadmapCellDomId(channelId, stageId)}
      ref={setNodeRef}
      style={cellStyle}
      className={`roadmap-grid__cell ${isOver ? 'drop-target--over' : ''} ${stageComplete ? 'roadmap-grid__cell--column-complete' : ''}`}
      onContextMenu={onContextMenu}
    >
      {categories.map((cat) => {
        const catCards = grouped.get(cat)!
        const sortIds = catCards.map((c) => roadmapCardDragId(c.id))
        return (
          <div key={cat ?? '__none'}>
            {cat && <div className="roadmap-grid__category-banner overline">{cat}</div>}
            <SortableContext items={sortIds} strategy={verticalListSortingStrategy}>
              {catCards.map((card) => (
                <TaskCard key={card.id} card={card} source="roadmap" />
              ))}
            </SortableContext>
          </div>
        )
      })}
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={CARD_TYPES.map((t) => ({
            label: `New ${CARD_TYPE_LABELS[t]} in cell`,
            onClick: () => addCardInRoadmapCell(channelId, stageId, t)
          }))}
        />
      )}
    </div>
  )
}

function StageHeader({
  stageId,
  title,
  description,
  value
}: {
  stageId: string
  title: string
  description?: string
  value: number
}) {
  const [editing, setEditing] = useState(false)
  const updateDevStage = useProjectStore((s) => s.updateDevStage)
  const removeDevStage = useProjectStore((s) => s.removeDevStage)
  const project = useProjectStore((s) => s.project)

  const tabActive = useTabActive('roadmap')
  const dragData: DevStageDragData = { kind: 'dev-stage', stageId }
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `stage-${stageId}`,
    data: dragData,
    disabled: !tabActive
  })

  const stageComplete = isDevStageComplete(project, stageId)
  const wrapStyle: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1
  }
  const headerStyle: CSSProperties = {
    '--roadmap-accent': roadmapColumnAccent(value)
  } as CSSProperties
  const { total, complete, cardCount } = getDevStageProgress(project, stageId)
  const summaryLabel =
    total > 0
      ? cardCount > total
        ? `${complete}/${total} · ${cardCount}`
        : `${complete}/${total}`
      : String(cardCount)
  const summaryTitle =
    cardCount === 0
      ? 'No cards in Dev Stage'
      : total > 0
        ? `${complete} of ${total} Task cards complete (${cardCount} total cards in stage)`
        : `${cardCount} non-task card${cardCount === 1 ? '' : 's'} in stage`

  return (
    <>
      <div
        ref={setNodeRef}
        style={wrapStyle}
        className={`roadmap-grid__col-header-wrap${stageComplete ? ' roadmap-grid__col-header-wrap--complete' : ''}`}
      >
        <div
          style={headerStyle}
          className={`roadmap-grid__col-header header-surface ${stageComplete ? 'roadmap-grid__col-header--complete' : ''}`}
          {...listeners}
          {...attributes}
        >
          <div className="roadmap-grid__title-banner">
            <span className="header-title">{title}</span>
          </div>
          {description && <span className="header-desc">{description}</span>}
          <HeaderSummary label={summaryLabel} title={summaryTitle} />
          <div className="header-actions">
            <button
              type="button"
              className="icon-btn"
              title="Edit Dev Stage & lightness"
              onClick={(e) => {
                e.stopPropagation()
                setEditing(true)
              }}
            >
              ✎
            </button>
            {project.dev_stages.length > 1 && (
              <button
                type="button"
                className="icon-btn"
                title="Remove Dev Stage"
                onClick={(e) => {
                  e.stopPropagation()
                  void requestConfirm(
                    'Delete this Dev Stage? Cards in this stage will have their stage cleared.'
                  ).then((ok) => {
                    if (ok) removeDevStage(stageId)
                  })
                }}
              >
                ×
              </button>
            )}
          </div>
        </div>
      </div>
      {editing && (
        <RoadmapLabelModal
          kind="column"
          initialTitle={title}
          initialDescription={description}
          initialValue={value}
          onSave={(result) => {
            const r = result as ColumnEditResult
            updateDevStage(stageId, {
              title: r.title,
              description: r.description,
              value: r.value
            })
            setEditing(false)
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  )
}

function ChannelHeader({
  channelId,
  title,
  description,
  hue
}: {
  channelId: string
  title: string
  description?: string
  hue: number
}) {
  const [editing, setEditing] = useState(false)
  const updateDevChannel = useProjectStore((s) => s.updateDevChannel)
  const removeDevChannel = useProjectStore((s) => s.removeDevChannel)
  const project = useProjectStore((s) => s.project)

  const tabActive = useTabActive('roadmap')
  const dragData: DevChannelDragData = { kind: 'dev-channel', channelId }
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `chan-${channelId}`,
    data: dragData,
    disabled: !tabActive
  })

  const sortableStyle: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1
  }
  const headerStyle: CSSProperties = {
    '--roadmap-accent': roadmapRowAccent(hue)
  } as CSSProperties
  const channelCount = countCardsInDevChannel(project, channelId)

  return (
    <>
      <div className="roadmap-grid__row-header-wrap">
        <div ref={setNodeRef} style={sortableStyle} className="roadmap-grid__row-header-sortable">
          <div
            style={headerStyle}
            className="roadmap-grid__row-header header-surface"
            {...listeners}
            {...attributes}
          >
            <div className="roadmap-grid__title-banner">
              <span className="header-title">{title}</span>
            </div>
            {description && <span className="header-desc">{description}</span>}
            <HeaderSummary
              label={String(channelCount)}
              title={`${channelCount} card${channelCount === 1 ? '' : 's'} in Dev Channel`}
            />
            <div className="header-actions">
              <button
                type="button"
                className="icon-btn"
                title="Edit Dev Channel & hue"
                onClick={(e) => {
                  e.stopPropagation()
                  setEditing(true)
                }}
              >
                ✎
              </button>
              {project.dev_channels.length > 1 && (
                <button
                  type="button"
                  className="icon-btn"
                  title="Remove Dev Channel"
                  onClick={(e) => {
                    e.stopPropagation()
                    void requestConfirm(
                      'Delete this Dev Channel? Cards in this channel will have their channel cleared.'
                    ).then((ok) => {
                      if (ok) removeDevChannel(channelId)
                    })
                  }}
                >
                  ×
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      {editing && (
        <RoadmapLabelModal
          kind="row"
          initialTitle={title}
          initialDescription={description}
          initialHue={hue}
          onSave={(result) => {
            const r = result as RowEditResult
            updateDevChannel(channelId, {
              title: r.title,
              description: r.description,
              hue: r.hue
            })
            setEditing(false)
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  )
}

export function RoadmapGrid() {
  const project = useProjectStore((s) => s.project)
  const navHighlight = useProjectStore((s) => s.navHighlight)
  const addDevStage = useProjectStore((s) => s.addDevStage)
  const addDevChannel = useProjectStore((s) => s.addDevChannel)
  const addCard = useProjectStore((s) => s.addCard)
  const randomizeChannelHuesRandom = useProjectStore((s) => s.randomizeChannelHuesRandom)
  const randomizeChannelHuesGradient = useProjectStore((s) => s.randomizeChannelHuesGradient)
  const randomizeStageValuesRandom = useProjectStore((s) => s.randomizeStageValuesRandom)
  const randomizeStageValuesGradient = useProjectStore((s) => s.randomizeStageValuesGradient)
  const [typeFilter, setTypeFilter] = useState<CardType | 'all'>('all')

  const stageIds = project.dev_stages.map((s) => `stage-${s.id}`)
  const channelIds = project.dev_channels.map((c) => `chan-${c.id}`)

  const roadmapNavTarget =
    navHighlight?.kind === 'roadmap-cell' ? navHighlight : null

  useRoadmapNavHighlightScroll(roadmapNavTarget)

  return (
    <div className="roadmap-view">
      <div className="view-toolbar">
        <div className="view-toolbar__group">
          <button type="button" className="btn" onClick={() => addDevStage()}>
            + Dev Stage
          </button>
          <button type="button" className="btn" onClick={() => addDevChannel()}>
            + Dev Channel
          </button>
          <button type="button" className="btn btn--primary" onClick={() => addCard()}>
            + Card
          </button>
        </div>

        <div className="view-toolbar__group">
          <span className="view-toolbar__label">Type</span>
          <button
            type="button"
            className={`btn btn--sm ${typeFilter === 'all' ? 'btn--active' : ''}`}
            onClick={() => setTypeFilter('all')}
          >
            All
          </button>
          {CARD_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              className={`btn btn--sm ${typeFilter === t ? 'btn--active' : ''}`}
              onClick={() => setTypeFilter(t)}
            >
              {CARD_TYPE_SHORT_LABELS[t]}
            </button>
          ))}
        </div>

        <div className="view-toolbar__group">
          <span className="view-toolbar__label">Channels</span>
          <button
            type="button"
            className="btn btn--sm"
            title="Random channel hues"
            onClick={randomizeChannelHuesRandom}
          >
            Random hues
          </button>
          <button
            type="button"
            className="btn btn--sm"
            title="Gradient channel hues"
            onClick={randomizeChannelHuesGradient}
          >
            Gradient hues
          </button>
        </div>

        <div className="view-toolbar__group">
          <span className="view-toolbar__label">Stages</span>
          <button
            type="button"
            className="btn btn--sm"
            title="Random stage lightness"
            onClick={randomizeStageValuesRandom}
          >
            Random values
          </button>
          <button
            type="button"
            className="btn btn--sm"
            title="Gradient stage lightness"
            onClick={randomizeStageValuesGradient}
          >
            Gradient values
          </button>
        </div>
      </div>

      <div className="roadmap-scroll">
        <div className="roadmap-grid">
          <div className="roadmap-grid__row roadmap-grid__row--header">
            <div className="roadmap-grid__corner">
              <span className="roadmap-grid__corner-label">Channel \ Stage</span>
            </div>
            <SortableContext items={stageIds} strategy={horizontalListSortingStrategy}>
              {project.dev_stages.map((stage) => (
                <StageHeader
                  key={stage.id}
                  stageId={stage.id}
                  title={stage.title}
                  description={stage.description}
                  value={stage.value}
                />
              ))}
            </SortableContext>
          </div>
          <SortableContext items={channelIds} strategy={verticalListSortingStrategy}>
            {project.dev_channels.map((channel) => (
              <div key={channel.id} className="roadmap-grid__row">
                <ChannelHeader
                  channelId={channel.id}
                  title={channel.title}
                  description={channel.description}
                  hue={channel.hue}
                />
                {project.dev_stages.map((stage) => (
                  <RoadmapCell
                    key={`${channel.id}-${stage.id}`}
                    channelId={channel.id}
                    stageId={stage.id}
                    typeFilter={typeFilter}
                  />
                ))}
              </div>
            ))}
          </SortableContext>
        </div>
      </div>

      <UnplacedTasksZone view="roadmap" typeFilter={typeFilter} />
    </div>
  )
}
