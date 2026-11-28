import { describe, expect, it } from 'vitest'
import {
  addTask,
  createEmptyProject,
  getBlockersForMove,
  getTasksInKanbanColumn,
  moveTaskToKanbanPosition,
  parseProjectFile,
  removeKanbanColumn,
  updateTask,
  wouldCreateBlockerCycle
} from './projectModel'

function projectWithTasks(...titles: string[]) {
  let p = createEmptyProject()
  const col = p.kanban_columns[0]
  for (const t of titles) p = addTask(p, col.id, t)
  return { p, col, tasks: p.tasks }
}

describe('parseProjectFile', () => {
  it('rejects non-objects and wrong schema versions', () => {
    expect(() => parseProjectFile(null)).toThrow()
    expect(() => parseProjectFile([])).toThrow()
    expect(() => parseProjectFile('x')).toThrow()
    expect(() => parseProjectFile({ schema_version: 2 })).toThrow(/schema/i)
  })

  it('round-trips an empty project', () => {
    const p = createEmptyProject()
    const parsed = parseProjectFile(JSON.parse(JSON.stringify(p)))
    expect(parsed.kanban_columns.map((c) => c.id)).toEqual(p.kanban_columns.map((c) => c.id))
    expect(parsed.kanban_columns.filter((c) => c.is_complete)).toHaveLength(1)
  })

  it('dedupes ids, repairs types and tags', () => {
    const base = createEmptyProject()
    const parsed = parseProjectFile({
      ...base,
      title: 42,
      tasks: [
        { id: 'dup', title: 'A', tags: ['ui', 'ui', ' ', 7, 'bug'], description: null },
        { id: 'dup', title: 99, scratchpad: {} },
        null,
        'junk'
      ]
    })
    expect(parsed.title).toBe('Untitled')
    expect(parsed.tasks).toHaveLength(2)
    expect(new Set(parsed.tasks.map((t) => t.id)).size).toBe(2)
    expect(parsed.tasks[0].tags).toEqual(['ui', 'bug'])
    expect(parsed.tasks[0].description).toBe('')
    expect(parsed.tasks[1].title).toBe('Untitled task')
    expect(parsed.tasks[1].scratchpad).toBe('')
  })

  it('drops half-placed roadmap tasks', () => {
    const base = createEmptyProject()
    const parsed = parseProjectFile({
      ...base,
      tasks: [{ id: 't', title: 'x', roadmap_row_id: base.roadmap_rows[0].id }]
    })
    expect(parsed.tasks[0].roadmap_row_id).toBeNull()
    expect(parsed.tasks[0].roadmap_column_id).toBeNull()
  })
})

describe('moveTaskToKanbanPosition', () => {
  it('keeps orders contiguous in source and target columns', () => {
    const { p, tasks } = projectWithTasks('A', 'B', 'C')
    const doing = p.kanban_columns[1]
    const next = moveTaskToKanbanPosition(p, tasks[1].id, doing.id, 0)
    expect(getTasksInKanbanColumn(next, p.kanban_columns[0].id).map((t) => t.kanban_order)).toEqual([0, 1])
    expect(getTasksInKanbanColumn(next, doing.id).map((t) => t.title)).toEqual(['B'])
  })

  it('is a no-op when the position does not change', () => {
    const { p, tasks, col } = projectWithTasks('A', 'B')
    expect(moveTaskToKanbanPosition(p, tasks[0].id, col.id, 0)).toBe(p)
  })
})

describe('kanban columns', () => {
  it('refuses to delete the complete column', () => {
    const { p } = projectWithTasks()
    const done = p.kanban_columns.find((c) => c.is_complete)!
    expect(removeKanbanColumn(p, done.id)).toBe(p)
  })

  it('moves tasks when deleting a normal column', () => {
    const { p, tasks, col } = projectWithTasks('A')
    const other = p.kanban_columns[1]
    const next = removeKanbanColumn(p, col.id, other.id)
    expect(next.kanban_columns.some((c) => c.id === col.id)).toBe(false)
    expect(next.tasks.find((t) => t.id === tasks[0].id)!.kanban_column_id).toBe(other.id)
  })
})

describe('blockers', () => {
  it('detects direct and transitive cycles', () => {
    let { p, tasks } = projectWithTasks('A', 'B', 'C')
    const [a, b, c] = tasks
    p = updateTask(p, a.id, { blocking_task_ids: [b.id] })
    p = updateTask(p, b.id, { blocking_task_ids: [c.id] })
    expect(wouldCreateBlockerCycle(p, b.id, a.id)).toBe(true)
    expect(wouldCreateBlockerCycle(p, c.id, a.id)).toBe(true)
    expect(wouldCreateBlockerCycle(p, a.id, c.id)).toBe(false)
    expect(wouldCreateBlockerCycle(p, a.id, a.id)).toBe(true)
  })

  it('only gates moves into the complete column', () => {
    let { p, tasks } = projectWithTasks('A', 'B')
    const [a, b] = tasks
    p = updateTask(p, a.id, { blocking_task_ids: [b.id] })
    const done = p.kanban_columns.find((c) => c.is_complete)!
    expect(getBlockersForMove(p, a.id, done.id).map((t) => t.id)).toEqual([b.id])
    expect(getBlockersForMove(p, a.id, p.kanban_columns[1].id)).toEqual([])
  })
})
