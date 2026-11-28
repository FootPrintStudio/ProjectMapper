import { useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { getUnplacedRoadmapTasks } from '../../shared/projectModel'
import { useProjectStore } from '../store/projectStore'
import { TaskCard } from './TaskCard'

export function UnplacedTasksZone() {
  const project = useProjectStore((s) => s.project)
  const tasks = getUnplacedRoadmapTasks(project)
  const [collapsed, setCollapsed] = useState(tasks.length > 8)
  const { setNodeRef, isOver } = useDroppable({
    id: 'unplaced-zone',
    data: { type: 'unplaced-zone' }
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
          {tasks.length === 0
            ? 'Drop tasks here to remove from the roadmap'
            : 'Drag tasks here to remove from roadmap'}
        </span>
      </div>
      {!collapsed && tasks.length > 0 && (
        <div className="unplaced-zone__cards">
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} source="kanban" />
          ))}
        </div>
      )}
    </div>
  )
}
