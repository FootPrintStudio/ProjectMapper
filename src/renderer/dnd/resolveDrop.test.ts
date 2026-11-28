import { describe, expect, it } from 'vitest'
import {
  addTask,
  createEmptyProject,
  getTasksInKanbanColumn,
  placeTaskOnRoadmap,
  updateTask
} from '../../shared/projectModel'
import type { ProjectFile } from '../../shared/schema'
import { resolveDrop } from './resolveDrop'
import type { OverData, TaskDragData } from './types'

function setup() {
  let p: ProjectFile = createEmptyProject()
  const [todo, doing, done] = p.kanban_columns
  p = addTask(p, todo.id, 'A')
  p = addTask(p, todo.id, 'B')
  p = addTask(p, todo.id, 'C')
  const [a, b, c] = p.tasks
  return { p, todo, doing, done, a, b, c }
}

const kanbanDrag = (taskId: string): TaskDragData => ({
  kind: 'task',
  taskId,
  source: 'kanban',
  surface: 'kanban'
})
const roadmapDrag = (taskId: string): TaskDragData => ({
  kind: 'task',
  taskId,
  source: 'roadmap',
  surface: 'roadmap'
})

describe('resolveDrop', () => {
  it('ignores a drop with no target', () => {
    const { p, a } = setup()
    expect(resolveDrop(p, 'roadmap', roadmapDrag(a.id), undefined)).toEqual({})
  })

  it('never completes a task from a roadmap drag onto a hidden kanban column', () => {
    const { p, a, done } = setup()
    const over: OverData = { kind: 'kanban-drop', columnId: done.id, tab: 'kanban' }
    expect(resolveDrop(p, 'roadmap', roadmapDrag(a.id), over).project).toBeUndefined()
  })

  it('ignores drags whose source tab is not active', () => {
    const { p, a, doing } = setup()
    const over: OverData = { kind: 'kanban-drop', columnId: doing.id, tab: 'kanban' }
    expect(resolveDrop(p, 'roadmap', kanbanDrag(a.id), over).project).toBeUndefined()
  })

  it('moves a task to the end of another kanban column', () => {
    const { p, a, doing } = setup()
    const over: OverData = { kind: 'kanban-drop', columnId: doing.id, tab: 'kanban' }
    const next = resolveDrop(p, 'kanban', kanbanDrag(a.id), over).project!
    expect(getTasksInKanbanColumn(next, doing.id).map((t) => t.title)).toEqual(['A'])
    expect(getTasksInKanbanColumn(next, p.kanban_columns[0].id).map((t) => t.title)).toEqual([
      'B',
      'C'
    ])
  })

  it('reorders within a column by dropping on a card', () => {
    const { p, a, c, todo } = setup()
    const over: OverData = kanbanDrag(c.id)
    const next = resolveDrop(p, 'kanban', kanbanDrag(a.id), over).project!
    expect(getTasksInKanbanColumn(next, todo.id).map((t) => t.title)).toEqual(['B', 'C', 'A'])
    expect(getTasksInKanbanColumn(next, todo.id).map((t) => t.kanban_order)).toEqual([0, 1, 2])
  })

  it('inserts before the card when dropping onto a card in another column', () => {
    let { p, a, b, doing } = setup()
    p = updateTask(p, b.id, { kanban_column_id: doing.id, kanban_order: 0 })
    const next = resolveDrop(p, 'kanban', kanbanDrag(a.id), kanbanDrag(b.id)).project!
    expect(getTasksInKanbanColumn(next, doing.id).map((t) => t.title)).toEqual(['A', 'B'])
  })

  it('refuses to drop a blocked task into the complete column', () => {
    let { p, a, b, done } = setup()
    p = updateTask(p, a.id, { blocking_task_ids: [b.id] })
    const over: OverData = { kind: 'kanban-drop', columnId: done.id, tab: 'kanban' }
    const result = resolveDrop(p, 'kanban', kanbanDrag(a.id), over)
    expect(result.project).toBeUndefined()
    expect(result.warning).toContain('B')
  })

  it('also refuses when dropping a blocked task onto a card in the complete column', () => {
    let { p, a, b, c, done } = setup()
    p = updateTask(p, a.id, { blocking_task_ids: [b.id] })
    p = updateTask(p, c.id, { kanban_column_id: done.id, kanban_order: 0 })
    const result = resolveDrop(p, 'kanban', kanbanDrag(a.id), kanbanDrag(c.id))
    expect(result.warning).toBeDefined()
  })

  it('places a task on a roadmap cell and removes it via the tray', () => {
    const { p, a } = setup()
    const row = p.roadmap_rows[0]
    const col = p.roadmap_columns[0]
    const placed = resolveDrop(p, 'roadmap', roadmapDrag(a.id), {
      kind: 'roadmap-cell',
      rowId: row.id,
      colId: col.id,
      tab: 'roadmap'
    }).project!
    expect(placed.tasks.find((t) => t.id === a.id)!.roadmap_row_id).toBe(row.id)

    const cleared = resolveDrop(placed, 'roadmap', roadmapDrag(a.id), {
      kind: 'unplaced-zone',
      tab: 'roadmap'
    }).project!
    expect(cleared.tasks.find((t) => t.id === a.id)!.roadmap_row_id).toBeNull()
  })

  it('reorders tasks within a roadmap cell', () => {
    let { p, a, b } = setup()
    const row = p.roadmap_rows[0]
    const col = p.roadmap_columns[0]
    p = placeTaskOnRoadmap(p, a.id, row.id, col.id)
    p = placeTaskOnRoadmap(p, b.id, row.id, col.id)
    const next = resolveDrop(p, 'roadmap', roadmapDrag(b.id), roadmapDrag(a.id)).project!
    const order = (id: string) => next.tasks.find((t) => t.id === id)!.roadmap_order
    expect(order(b.id)).toBeLessThan(order(a.id))
  })

  it('reorders kanban columns only with matching targets', () => {
    const { p, todo, done } = setup()
    const next = resolveDrop(
      p,
      'kanban',
      { kind: 'kanban-col', colId: todo.id },
      { kind: 'kanban-col', colId: done.id }
    ).project!
    expect(next.kanban_columns[2].id).toBe(todo.id)
    expect(
      resolveDrop(
        p,
        'kanban',
        { kind: 'kanban-col', colId: todo.id },
        { kind: 'kanban-drop', columnId: done.id, tab: 'kanban' }
      ).project
    ).toBeUndefined()
  })
})
