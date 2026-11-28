import type { ProjectFile, Task } from '../../shared/schema'
import {
  getDueDateStatus,
  getRoadmapLabel,
  isTaskOnRoadmap
} from '../../shared/projectModel'
import { getScratchpadChecklistProgress } from '../lib/taskLists'
import { BlockingTaskLinks } from './BlockingTaskLinks'
import { PriorityBadge } from './PriorityBadge'

interface TaskCardContentProps {
  task: Task
  project: ProjectFile
  source?: 'kanban' | 'roadmap'
  onRoadmapNavigate?: () => void
  onKanbanNavigate?: () => void
}

export function TaskCardContent({
  task,
  project,
  source = 'kanban',
  onRoadmapNavigate,
  onKanbanNavigate
}: TaskCardContentProps) {
  const roadmapLabel = source === 'kanban' ? getRoadmapLabel(project, task) : null
  const onRoadmap = source === 'kanban' ? isTaskOnRoadmap(task) : true
  const dueStatus = getDueDateStatus(task.due_date)
  const checklist = getScratchpadChecklistProgress(task.scratchpad)

  const stopNav = (e: React.MouseEvent) => {
    e.stopPropagation()
  }

  return (
    <>
      <div className="kanban-card__title">{task.title}</div>
      {task.description.trim() && (
        <div className="kanban-card__description">{task.description}</div>
      )}
      <div className="kanban-card__meta">
        <PriorityBadge priority={task.priority} />
        {checklist && (
          <span
            className={
              checklist.done === checklist.total
                ? 'kanban-card__checklist kanban-card__checklist--done'
                : 'kanban-card__checklist'
            }
            title="Scratchpad checklist progress"
          >
            {checklist.done}/{checklist.total}
          </span>
        )}
        {task.due_date && (
          <span
            className={
              dueStatus === 'overdue'
                ? 'kanban-card__due kanban-card__due--overdue'
                : dueStatus === 'due-soon'
                  ? 'kanban-card__due kanban-card__due--soon'
                  : 'kanban-card__due'
            }
          >
            {task.due_date}
          </span>
        )}
      </div>
      <BlockingTaskLinks taskId={task.id} />
      {roadmapLabel &&
        (onRoadmapNavigate ? (
          <button
            type="button"
            className="kanban-card__roadmap kanban-card__nav-link"
            title="Show on roadmap"
            onClick={(e) => {
              stopNav(e)
              onRoadmapNavigate()
            }}
            onPointerDown={stopNav}
          >
            {roadmapLabel}
          </button>
        ) : (
          <div className="kanban-card__roadmap">{roadmapLabel}</div>
        ))}
      {source === 'roadmap' && onKanbanNavigate && (
        <button
          type="button"
          className="kanban-card__nav-link kanban-card__kanban-link"
          title="Show on kanban board"
          onClick={(e) => {
            stopNav(e)
            onKanbanNavigate()
          }}
          onPointerDown={stopNav}
        >
          Show on kanban board
        </button>
      )}
      {(task.category || task.tags.length > 0) && (
        <div className="kanban-card__tags">
          {task.category && (
            <span className="tag-chip kanban-card__category" title="Category">
              {task.category}
            </span>
          )}
          {task.tags.map((tag) => (
            <span key={tag} className="tag-chip">
              {tag}
            </span>
          ))}
        </div>
      )}
      {!onRoadmap && <div className="kanban-card__not-on-roadmap">Not on roadmap</div>}
    </>
  )
}
