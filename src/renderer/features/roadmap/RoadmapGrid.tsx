import { useState, type MouseEvent, type CSSProperties } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, horizontalListSortingStrategy, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  roadmapCellAccent,
  roadmapColumnAccent,
  roadmapRowAccent
} from '../../../shared/roadmapColors'
import {
  getTasksInRoadmapCell,
  groupTasksByCategory,
  isRoadmapColumnComplete,
  countTasksInRoadmapRow,
  getRoadmapColumnProgress
} from '../../../shared/projectModel'
import { requestConfirm } from '../../store/confirmStore'
import { useProjectStore } from '../../store/projectStore'
import { HeaderSummary } from '../../components/HeaderSummary'
import { RoadmapLabelModal, type ColumnEditResult, type RowEditResult } from '../../ui/RoadmapLabelModal'
import type { RoadmapCellDropData, RoadmapColDragData, RoadmapRowDragData } from '../../dnd/types'
import { useTabActive } from '../../dnd/useTabActive'
import { TaskCard } from '../../components/TaskCard'
import { UnplacedTasksZone } from '../../components/UnplacedTasksZone'
import { ContextMenu } from '../../ui/ContextMenu'
import { roadmapCellDomId } from '../../lib/navigation'
import { useRoadmapNavHighlightScroll } from '../../lib/useNavHighlightScroll'
import { roadmapTaskDragId } from '../../dnd/taskDragId'

function RoadmapCell({ rowId, colId }: { rowId: string; colId: string }) {
  const project = useProjectStore((s) => s.project)
  const row = project.roadmap_rows.find((r) => r.id === rowId)
  const col = project.roadmap_columns.find((c) => c.id === colId)
  const tasks = getTasksInRoadmapCell(project, rowId, colId)
  const grouped = groupTasksByCategory(tasks)
  const addTaskInRoadmapCell = useProjectStore((s) => s.addTaskInRoadmapCell)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)

  const tabActive = useTabActive('roadmap')
  const dropData: RoadmapCellDropData = { kind: 'roadmap-cell', rowId, colId, tab: 'roadmap' }
  const { setNodeRef, isOver } = useDroppable({
    id: `cell-${rowId}-${colId}`,
    data: dropData,
    disabled: !tabActive
  })

  const hue = row?.hue ?? 210
  const value = col?.value ?? 92
  const columnComplete = isRoadmapColumnComplete(project, colId)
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
      id={roadmapCellDomId(rowId, colId)}
      ref={setNodeRef}
      style={cellStyle}
      className={`roadmap-grid__cell ${isOver ? 'drop-target--over' : ''} ${columnComplete ? 'roadmap-grid__cell--column-complete' : ''}`}
      onContextMenu={onContextMenu}
    >
      {categories.map((cat) => {
        const catTasks = grouped.get(cat)!
        const sortIds = catTasks.map((t) => roadmapTaskDragId(t.id))
        return (
          <div key={cat ?? '__none'}>
            {cat && <div className="roadmap-grid__category-banner overline">{cat}</div>}
            <SortableContext items={sortIds} strategy={verticalListSortingStrategy}>
              {catTasks.map((task) => (
                <TaskCard key={task.id} task={task} source="roadmap" />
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
          items={[
            {
              label: 'New task in cell',
              onClick: () => addTaskInRoadmapCell(rowId, colId)
            }
          ]}
        />
      )}
    </div>
  )
}

function ColHeader({
  colId,
  title,
  description,
  value
}: {
  colId: string
  title: string
  description?: string
  value: number
}) {
  const [editing, setEditing] = useState(false)
  const updateRoadmapColumn = useProjectStore((s) => s.updateRoadmapColumn)
  const removeRoadmapColumn = useProjectStore((s) => s.removeRoadmapColumn)
  const project = useProjectStore((s) => s.project)

  const tabActive = useTabActive('roadmap')
  const dragData: RoadmapColDragData = { kind: 'roadmap-col', colId }
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `rcol-${colId}`,
    data: dragData,
    disabled: !tabActive
  })

  const columnComplete = isRoadmapColumnComplete(project, colId)
  const wrapStyle: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1
  }
  const headerStyle: CSSProperties = {
    '--roadmap-accent': roadmapColumnAccent(value)
  } as CSSProperties
  const { total, complete } = getRoadmapColumnProgress(project, colId)
  const summaryLabel = total === 0 ? '0' : `${complete}/${total}`
  const summaryTitle =
    total === 0
      ? 'No tasks in column'
      : `${complete} of ${total} tasks complete (${Math.round((complete / total) * 100)}%)`

  return (
    <>
      <div
        ref={setNodeRef}
        style={wrapStyle}
        className={`roadmap-grid__col-header-wrap${columnComplete ? ' roadmap-grid__col-header-wrap--complete' : ''}`}
      >
        <div
          style={headerStyle}
          className={`roadmap-grid__col-header header-surface ${columnComplete ? 'roadmap-grid__col-header--complete' : ''}`}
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
              title="Edit column & color"
              onClick={(e) => {
                e.stopPropagation()
                setEditing(true)
              }}
            >
              ✎
            </button>
            {project.roadmap_columns.length > 1 && (
              <button
                type="button"
                className="icon-btn"
                onClick={(e) => {
                  e.stopPropagation()
                  void requestConfirm(
                    'Delete this roadmap column? Tasks will be removed from the roadmap.'
                  ).then((ok) => {
                    if (ok) removeRoadmapColumn(colId)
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
            updateRoadmapColumn(colId, {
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

function RowHeader({
  rowId,
  title,
  description,
  hue
}: {
  rowId: string
  title: string
  description?: string
  hue: number
}) {
  const [editing, setEditing] = useState(false)
  const updateRoadmapRow = useProjectStore((s) => s.updateRoadmapRow)
  const removeRoadmapRow = useProjectStore((s) => s.removeRoadmapRow)
  const project = useProjectStore((s) => s.project)

  const tabActive = useTabActive('roadmap')
  const dragData: RoadmapRowDragData = { kind: 'roadmap-row', rowId }
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `rrow-${rowId}`,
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
  const rowCount = countTasksInRoadmapRow(project, rowId)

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
              label={String(rowCount)}
              title={`${rowCount} task${rowCount === 1 ? '' : 's'} on roadmap row`}
            />
            <div className="header-actions">
              <button
                type="button"
                className="icon-btn"
                title="Edit row & color"
                onClick={(e) => {
                  e.stopPropagation()
                  setEditing(true)
                }}
              >
                ✎
              </button>
              {project.roadmap_rows.length > 1 && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={(e) => {
                    e.stopPropagation()
                    void requestConfirm(
                      'Delete this roadmap row? Tasks will be removed from the roadmap.'
                    ).then((ok) => {
                      if (ok) removeRoadmapRow(rowId)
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
            updateRoadmapRow(rowId, {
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
  const addRoadmapColumn = useProjectStore((s) => s.addRoadmapColumn)
  const addRoadmapRow = useProjectStore((s) => s.addRoadmapRow)
  const randomizeRowHuesRandom = useProjectStore((s) => s.randomizeRowHuesRandom)
  const randomizeRowHuesGradient = useProjectStore((s) => s.randomizeRowHuesGradient)
  const randomizeColumnValuesRandom = useProjectStore((s) => s.randomizeColumnValuesRandom)
  const randomizeColumnValuesGradient = useProjectStore((s) => s.randomizeColumnValuesGradient)

  const colIds = project.roadmap_columns.map((c) => `rcol-${c.id}`)

  const roadmapNavTarget =
    navHighlight?.kind === 'roadmap-cell' ? navHighlight : null

  useRoadmapNavHighlightScroll(roadmapNavTarget)

  return (
    <div className="roadmap-view">
      <div className="view-toolbar">
        <div className="view-toolbar__group">
          <button type="button" className="btn" onClick={() => addRoadmapColumn()}>
            + Column
          </button>
          <button type="button" className="btn" onClick={() => addRoadmapRow()}>
            + Row
          </button>
        </div>
        <div className="view-toolbar__group">
          <span className="view-toolbar__label">Rows</span>
          <button
            type="button"
            className="btn"
            title="Random row hues"
            onClick={randomizeRowHuesRandom}
          >
            Random hues
          </button>
          <button
            type="button"
            className="btn"
            title="Gradient row hues"
            onClick={randomizeRowHuesGradient}
          >
            Gradient hues
          </button>
        </div>
        <div className="view-toolbar__group">
          <span className="view-toolbar__label">Columns</span>
          <button
            type="button"
            className="btn"
            title="Random column lightness"
            onClick={randomizeColumnValuesRandom}
          >
            Random values
          </button>
          <button
            type="button"
            className="btn"
            title="Gradient column lightness"
            onClick={randomizeColumnValuesGradient}
          >
            Gradient values
          </button>
        </div>
      </div>
      <div className="roadmap-scroll">
        <div className="roadmap-grid">
          <div className="roadmap-grid__row roadmap-grid__row--header">
            <div className="roadmap-grid__corner" />
            <SortableContext items={colIds} strategy={horizontalListSortingStrategy}>
              {project.roadmap_columns.map((col) => (
                <ColHeader
                  key={col.id}
                  colId={col.id}
                  title={col.title}
                  description={col.description}
                  value={col.value}
                />
              ))}
            </SortableContext>
          </div>
          {project.roadmap_rows.map((row) => (
            <div key={row.id} className="roadmap-grid__row">
              <RowHeader
                rowId={row.id}
                title={row.title}
                description={row.description}
                hue={row.hue}
              />
              {project.roadmap_columns.map((col) => (
                <RoadmapCell key={`${row.id}-${col.id}`} rowId={row.id} colId={col.id} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <UnplacedTasksZone view="roadmap" />
    </div>
  )
}
