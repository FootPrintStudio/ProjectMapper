import { useEffect, useMemo, useState } from 'react'
import type { TaskPriority } from '../../../shared/schema'
import {
  getDueDateStatus,
  getBlockersForMove,
  getIncompleteBlockers,
  getUsedCategories,
  isTaskComplete,
  isTaskOnRoadmap,
  wouldCreateBlockerCycle
} from '../../../shared/projectModel'
import { getScratchpadChecklistProgress } from '../../lib/taskLists'
import { requestConfirm } from '../../store/confirmStore'
import { useProjectStore } from '../../store/projectStore'

interface TaskMetaProps {
  taskId: string
}

function parseTagsInput(raw: string): string[] {
  const tags = raw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
  return tags.filter((t, i) => tags.indexOf(t) === i)
}

export function TaskMeta({ taskId }: TaskMetaProps) {
  const project = useProjectStore((s) => s.project)
  const updateTask = useProjectStore((s) => s.updateTask)
  const removeTask = useProjectStore((s) => s.removeTask)
  const clearRoadmap = useProjectStore((s) => s.clearRoadmap)
  const toggleTaskComplete = useProjectStore((s) => s.toggleTaskComplete)
  const duplicateTask = useProjectStore((s) => s.duplicateTask)
  const moveTaskKanban = useProjectStore((s) => s.moveTaskKanban)
  const navigateToRoadmapCell = useProjectStore((s) => s.navigateToRoadmapCell)
  const navigateToKanbanColumn = useProjectStore((s) => s.navigateToKanbanColumn)
  const activeTab = useProjectStore((s) => s.activeTab)
  const setBlockerWarning = useProjectStore((s) => s.setBlockerWarning)

  const task = project.tasks.find((t) => t.id === taskId)
  const [tagsInput, setTagsInput] = useState('')
  const [categoryInput, setCategoryInput] = useState('')
  const [blockerSearch, setBlockerSearch] = useState('')

  useEffect(() => {
    if (!task) return
    setTagsInput(task.tags.join(', '))
    setCategoryInput(task.category ?? '')
    setBlockerSearch('')
  }, [taskId, task?.category, task?.tags.join('|')])

  const usedCategories = useMemo(() => getUsedCategories(project), [project])

  const otherTasks = useMemo(
    () => project.tasks.filter((t) => t.id !== taskId),
    [project.tasks, taskId]
  )

  const filteredBlockerTasks = useMemo(() => {
    const q = blockerSearch.trim().toLowerCase()
    if (!q) return otherTasks
    return otherTasks.filter((t) => t.title.toLowerCase().includes(q))
  }, [otherTasks, blockerSearch])

  if (!task) return null

  const blockers = getIncompleteBlockers(project, taskId)
  const onRoadmap = isTaskOnRoadmap(task)
  const complete = isTaskComplete(project, task)
  const dueStatus = getDueDateStatus(task.due_date)
  const checklist = getScratchpadChecklistProgress(task.scratchpad)
  const categoryListId = `category-suggestions-${taskId}`

  const commitTags = () => {
    const parsed = parseTagsInput(tagsInput)
    if (parsed.join('|') !== task.tags.join('|')) {
      updateTask(taskId, { tags: parsed })
    }
  }

  const applyCategoryInput = () => {
    const trimmed = categoryInput.trim()
    const next = trimmed || null
    if (next !== task.category) {
      updateTask(taskId, { category: next })
    }
  }

  const toggleBlocker = (blockerId: string) => {
    if (
      !task.blocking_task_ids.includes(blockerId) &&
      wouldCreateBlockerCycle(project, taskId, blockerId)
    ) {
      setBlockerWarning('Circular blocking: that task is already blocked by this one.')
      return
    }
    const ids = task.blocking_task_ids.includes(blockerId)
      ? task.blocking_task_ids.filter((id) => id !== blockerId)
      : [...task.blocking_task_ids, blockerId]
    updateTask(taskId, { blocking_task_ids: ids })
  }

  const moveToKanbanColumn = (columnId: string) => {
    if (columnId === task.kanban_column_id) return
    const gating = getBlockersForMove(project, taskId, columnId)
    if (gating.length > 0) {
      setBlockerWarning(`Blocked by: ${gating.map((t) => t.title).join(', ')}`)
      return
    }
    const maxOrder = Math.max(
      -1,
      ...project.tasks
        .filter((t) => t.kanban_column_id === columnId)
        .map((t) => t.kanban_order)
    )
    moveTaskKanban(taskId, columnId, maxOrder + 1)
  }

  const dueDateClass =
    dueStatus === 'overdue'
      ? 'task-meta__due--overdue'
      : dueStatus === 'due-soon'
        ? 'task-meta__due--soon'
        : ''

  return (
    <div className="task-meta">
      <label className="field">
        <span className="field__label">Title</span>
        <input
          className="field__control"
          value={task.title}
          onChange={(e) => updateTask(taskId, { title: e.target.value })}
          onBlur={() => {
            if (!task.title.trim()) updateTask(taskId, { title: 'Untitled task' })
          }}
        />
      </label>
      <div className="task-meta__row">
        <label className="field">
          <span className="field__label">Priority</span>
          <select
            className="field__control"
            value={task.priority}
            onChange={(e) =>
              updateTask(taskId, { priority: e.target.value as TaskPriority })
            }
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </label>
        <label className={`field ${dueDateClass}`}>
          <span className="field__label">Due date</span>
          <input
            className="field__control"
            type="date"
            value={task.due_date ?? ''}
            onChange={(e) =>
              updateTask(taskId, { due_date: e.target.value || null })
            }
          />
        </label>
      </div>
      <label className="field">
        <span className="field__label">Kanban column</span>
        <select
          className="field__control"
          value={task.kanban_column_id}
          onChange={(e) => moveToKanbanColumn(e.target.value)}
        >
          {project.kanban_columns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
              {c.is_complete ? ' (Complete)' : ''}
            </option>
          ))}
        </select>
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
          placeholder="e.g. bug, ui, sprint-2"
        />
      </label>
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
          placeholder="Select or type a category…"
          list={categoryListId}
        />
        <datalist id={categoryListId}>
          {usedCategories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <div className="task-meta__roadmap-row">
        <label className="field">
          <span className="field__label">Roadmap row</span>
          <select
            className="field__control"
            value={task.roadmap_row_id ?? ''}
            onChange={(e) => {
              const rowId = e.target.value || null
              const colId = task.roadmap_column_id
              if (rowId && colId) {
                updateTask(taskId, { roadmap_row_id: rowId })
              } else if (!rowId) {
                clearRoadmap(taskId)
              } else {
                updateTask(taskId, { roadmap_row_id: rowId })
              }
            }}
          >
            <option value="">— None —</option>
            {project.roadmap_rows.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Roadmap column</span>
          <select
            className="field__control"
            value={task.roadmap_column_id ?? ''}
            onChange={(e) => {
              const colId = e.target.value || null
              const rowId = task.roadmap_row_id
              if (rowId && colId) {
                updateTask(taskId, { roadmap_column_id: colId })
              } else if (!colId) {
                clearRoadmap(taskId)
              } else {
                updateTask(taskId, { roadmap_column_id: colId })
              }
            }}
          >
            <option value="">— None —</option>
            {project.roadmap_columns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        {onRoadmap && (
          <button
            type="button"
            className="btn task-meta__remove-roadmap"
            onClick={() => clearRoadmap(taskId)}
          >
            Remove from roadmap
          </button>
        )}
      </div>
      <label className="field">
        <span className="field__label">Description</span>
        <textarea
          className="field__control"
          value={task.description}
          onChange={(e) => updateTask(taskId, { description: e.target.value })}
          rows={2}
        />
      </label>
      {checklist && (
        <div className="task-meta__checklist">
          <span className="field__label">Scratchpad checklist</span>
          <span
            className={
              checklist.done === checklist.total
                ? 'kanban-card__checklist kanban-card__checklist--done'
                : 'kanban-card__checklist'
            }
          >
            {checklist.done}/{checklist.total}
          </span>
        </div>
      )}
      <div className="field">
        <span className="field__label">Blocking tasks</span>
        <input
          type="search"
          className="field__control task-meta__blocker-search"
          value={blockerSearch}
          onChange={(e) => setBlockerSearch(e.target.value)}
          placeholder="Search tasks…"
        />
        <ul className="task-meta__blocker-list" role="list">
          {filteredBlockerTasks.length === 0 ? (
            <li className="task-meta__blocker-empty">
              {otherTasks.length === 0 ? 'No other tasks' : 'No matching tasks'}
            </li>
          ) : (
            filteredBlockerTasks.map((t) => (
              <li key={t.id} className="task-meta__blocker-row">
                <span className="task-meta__blocker-title">{t.title}</span>
                <input
                  type="checkbox"
                  className="task-meta__blocker-check"
                  checked={task.blocking_task_ids.includes(t.id)}
                  onChange={() => toggleBlocker(t.id)}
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
      </div>
      <div className="task-meta__actions">
        <button type="button" className="btn" onClick={() => toggleTaskComplete(taskId)}>
          {complete ? 'Mark incomplete' : 'Mark complete'}
        </button>
        <button type="button" className="btn" onClick={() => duplicateTask(taskId)}>
          Duplicate
        </button>
        {onRoadmap && task.roadmap_row_id && task.roadmap_column_id && activeTab !== 'roadmap' && (
          <button
            type="button"
            className="btn"
            onClick={() =>
              navigateToRoadmapCell(taskId, task.roadmap_row_id!, task.roadmap_column_id!)
            }
          >
            Show on roadmap
          </button>
        )}
        {activeTab !== 'kanban' && (
          <button
            type="button"
            className="btn"
            onClick={() => navigateToKanbanColumn(taskId, task.kanban_column_id)}
          >
            Show on kanban board
          </button>
        )}
        <button
          type="button"
          className="btn btn--danger"
          onClick={() => {
            void requestConfirm('Delete this task?').then((ok) => {
              if (ok) removeTask(taskId)
            })
          }}
        >
          Delete task
        </button>
      </div>
    </div>
  )
}
