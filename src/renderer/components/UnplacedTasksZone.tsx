import { useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { getUnplacedRoadmapTasks } from '../../shared/projectModel'
import type { ActiveTab } from '../../shared/schema'
import type { UnplacedZoneDropData } from '../dnd/types'
import { useTabActive } from '../dnd/useTabActive'
import { useProjectStore } from '../store/projectStore'
import { TaskCard } from './TaskCard'

interface UnplacedTasksZoneProps {
  /** The tab this tray is rendered in. Cards and drops only work while it is visible. */
  view: ActiveTab
}

export function UnplacedTasksZone({ view }: UnplacedTasksZoneProps) {
  const project = useProjectStore((s) => s.project)
  const tasks = getUnplacedRoadmapTasks(project)
  const [collapsed, setCollapsed] = useState(tasks.length > 8)
  const tabActive = useTabActive(view)
  const dropData: UnplacedZoneDropData = { kind: 'unplaced-zone', tab: view }
  const { setNodeRef, isOver } = useDroppable({
    id: `unplaced-zone-${view}`,
    data: dropData,
    disabled: !tabActive
  })

  return (
    <div
      ref={setNodeRef}
      className={`unplaced-zone ${isOver ? 'drop-target--over' : ''} ${tasks.length === 0 ? 'unplaced-zone--empty' : ''}`}
    >
      <div className="unplaced-zone__header">
        <button
          type="button"
          className="unplaced-zone__toggle btn btn--ghost"
          onClick={() => setCollapsed((c) => !c)}
          aria-expanded={!collapsed}
          disabled={tasks.length === 0}
        >
          Not on roadmap ({tasks.length})
          {tasks.length > 0 && (
            <span className="unplaced-zone__chevron">{collapsed ? '▸' : '▾'}</span>
          )}
        </button>
        <span className="unplaced-zone__hint">
          {view === 'roadmap'
            ? 'Drag a task onto a cell to place it · drop a placed task here to remove it'
            : tasks.length === 0
              ? 'Drop tasks here to remove from the roadmap'
              : 'Drag tasks here to remove from roadmap'}
        </span>
      </div>
      {!collapsed && tasks.length > 0 && (
        <div className="unplaced-zone__cards">
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              source={view}
              surface={view === 'roadmap' ? 'unplaced-roadmap' : 'unplaced-kanban'}
            />
          ))}
        </div>
      )}
    </div>
  )
}
