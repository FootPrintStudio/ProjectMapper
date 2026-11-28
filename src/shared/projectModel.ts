import { v4 as uuidv4 } from 'uuid'
import type {
  KanbanColumn,
  ProjectFile,
  RoadmapColumn,
  RoadmapRow,
  Task,
  TaskPriority
} from './schema'
import { DEFAULT_COLUMN_VALUE, DEFAULT_KANBAN_HUE, DEFAULT_ROW_HUE } from './roadmapColors'

function newId(prefix: string): string {
  return `${prefix}-${uuidv4().replace(/-/g, '').slice(0, 8)}`
}

function now(): string {
  return new Date().toISOString()
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export function createEmptyProject(title = 'Untitled'): ProjectFile {
  const todoCol: KanbanColumn = {
    id: newId('kcol'),
    title: 'To Do',
    order: 0,
    is_complete: false,
    hue: 210
  }
  const doingCol: KanbanColumn = {
    id: newId('kcol'),
    title: 'In Progress',
    order: 1,
    is_complete: false,
    hue: 32
  }
  const doneCol: KanbanColumn = {
    id: newId('kcol'),
    title: 'Done',
    order: 2,
    is_complete: true,
    hue: 128
  }
  const col1: RoadmapColumn = {
    id: newId('rcol'),
    title: 'Sprint 1',
    description: '',
    value: DEFAULT_COLUMN_VALUE,
    order: 0
  }
  const col2: RoadmapColumn = {
    id: newId('rcol'),
    title: 'Sprint 2',
    description: '',
    value: DEFAULT_COLUMN_VALUE,
    order: 1
  }
  const row1: RoadmapRow = {
    id: newId('rrow'),
    title: 'Core Systems',
    description: '',
    hue: DEFAULT_ROW_HUE,
    order: 0
  }
  const row2: RoadmapRow = {
    id: newId('rrow'),
    title: 'Art & UI',
    description: '',
    hue: 210,
    order: 1
  }

  return {
    schema_version: 1,
    title,
    roadmap_columns: [col1, col2],
    roadmap_rows: [row1, row2],
    kanban_columns: [todoCol, doingCol, doneCol],
    categories: ['General'],
    reopen_kanban_column_id: todoCol.id,
    tasks: []
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function str(v: unknown, fallback: string): string {
  return typeof v === 'string' ? v : fallback
}

function strOrNull(v: unknown): string | null {
  return typeof v === 'string' && v !== '' ? v : null
}

function finite(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback
}

/** Keep a string id when it is usable and not seen before; otherwise mint a new one. */
function uniqueId(raw: unknown, prefix: string, seen: Set<string>): string {
  const id = typeof raw === 'string' && raw.trim() && !seen.has(raw) ? raw : newId(prefix)
  seen.add(id)
  return id
}

export function parseProjectFile(data: unknown): ProjectFile {
  if (!isRecord(data)) {
    throw new Error('This is not a ProjectMapper project file.')
  }
  const d = data
  if (d.schema_version !== 1) {
    throw new Error(`Unsupported schema version: ${String(d.schema_version)}`)
  }
  const kanban_columns = normalizeKanbanColumns(d.kanban_columns)
  const project: ProjectFile = {
    schema_version: 1,
    title: typeof d.title === 'string' && d.title.trim() ? d.title : 'Untitled',
    roadmap_columns: normalizeRoadmapColumns(d.roadmap_columns),
    roadmap_rows: normalizeRoadmapRows(d.roadmap_rows),
    kanban_columns,
    categories: Array.isArray(d.categories)
      ? (d.categories as unknown[]).filter(
          (c): c is string => typeof c === 'string' && c.trim() !== ''
        )
      : ['General'],
    reopen_kanban_column_id:
      typeof d.reopen_kanban_column_id === 'string' ? d.reopen_kanban_column_id : null,
    tasks: normalizeTasks(d.tasks, kanban_columns)
  }
  return validateProject(project)
}

function normalizeRoadmapColumns(raw: unknown): RoadmapColumn[] {
  const items = Array.isArray(raw) ? raw.filter(isRecord) : []
  if (items.length === 0) return createEmptyProject().roadmap_columns
  const seen = new Set<string>()
  return items.map((c, i) => ({
    id: uniqueId(c.id, 'rcol', seen),
    title: str(c.title, 'Column'),
    description: str(c.description, ''),
    value: clamp(finite(c.value, DEFAULT_COLUMN_VALUE), 0, 100),
    order: finite(c.order, i)
  }))
}

function normalizeRoadmapRows(raw: unknown): RoadmapRow[] {
  const items = Array.isArray(raw) ? raw.filter(isRecord) : []
  if (items.length === 0) return createEmptyProject().roadmap_rows
  const seen = new Set<string>()
  return items.map((r, i) => ({
    id: uniqueId(r.id, 'rrow', seen),
    title: str(r.title, 'Row'),
    description: str(r.description, ''),
    hue: clamp(finite(r.hue, DEFAULT_ROW_HUE), 0, 360),
    order: finite(r.order, i)
  }))
}

function normalizeKanbanColumns(raw: unknown): KanbanColumn[] {
  const items = Array.isArray(raw) ? raw.filter(isRecord) : []
  if (items.length === 0) return createEmptyProject().kanban_columns
  const seen = new Set<string>()
  const cols = items.map((c, i) => ({
    id: uniqueId(c.id, 'kcol', seen),
    title: str(c.title, 'Column'),
    order: finite(c.order, i),
    is_complete: Boolean(c.is_complete),
    hue: clamp(finite(c.hue, DEFAULT_KANBAN_HUE), 0, 360)
  }))
  if (!cols.some((c) => c.is_complete)) {
    cols[cols.length - 1].is_complete = true
  }
  return cols
}

function normalizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const tags: string[] = []
  for (const t of raw) {
    if (typeof t !== 'string') continue
    const trimmed = t.trim()
    if (trimmed && !tags.includes(trimmed)) tags.push(trimmed)
  }
  return tags
}

function normalizeTasks(raw: unknown, kanbanCols: KanbanColumn[]): Task[] {
  const defaultColId = kanbanCols[0]?.id ?? 'kcol-default'
  const items = Array.isArray(raw) ? raw.filter(isRecord) : []
  const seen = new Set<string>()
  return items.map((t, i) => ({
    id: uniqueId(t.id, 'task', seen),
    title: str(t.title, 'Untitled task'),
    priority: isPriority(t.priority) ? t.priority : 'medium',
    due_date: strOrNull(t.due_date),
    tags: normalizeTags(t.tags),
    roadmap_column_id: strOrNull(t.roadmap_column_id),
    roadmap_row_id: strOrNull(t.roadmap_row_id),
    category: strOrNull(t.category),
    kanban_column_id: strOrNull(t.kanban_column_id) ?? defaultColId,
    kanban_order: finite(t.kanban_order, i),
    roadmap_order: finite(t.roadmap_order, 0),
    description: str(t.description, ''),
    blocking_task_ids: Array.isArray(t.blocking_task_ids)
      ? t.blocking_task_ids.filter((x): x is string => typeof x === 'string')
      : [],
    scratchpad: str(t.scratchpad, ''),
    created_at: str(t.created_at, now()),
    updated_at: str(t.updated_at, now())
  }))
}

function isPriority(p: unknown): p is TaskPriority {
  return p === 'low' || p === 'medium' || p === 'high' || p === 'critical'
}

export function validateProject(project: ProjectFile): ProjectFile {
  const completeCols = project.kanban_columns.filter((c) => c.is_complete)
  if (completeCols.length === 0) {
    const last = project.kanban_columns[project.kanban_columns.length - 1]
    if (last) last.is_complete = true
  } else if (completeCols.length > 1) {
    let found = false
    for (const col of project.kanban_columns) {
      if (col.is_complete) {
        if (found) col.is_complete = false
        else found = true
      }
    }
  }

  const taskIds = new Set(project.tasks.map((t) => t.id))
  for (const task of project.tasks) {
    task.blocking_task_ids = task.blocking_task_ids.filter(
      (id) => id !== task.id && taskIds.has(id)
    )
    if (task.category && !project.categories.includes(task.category)) {
      project.categories.push(task.category)
    }
    if (Boolean(task.roadmap_column_id) !== Boolean(task.roadmap_row_id)) {
      task.roadmap_column_id = null
      task.roadmap_row_id = null
    }
    if (
      task.roadmap_column_id &&
      !project.roadmap_columns.some((c) => c.id === task.roadmap_column_id)
    ) {
      task.roadmap_column_id = null
      task.roadmap_row_id = null
    }
    if (
      task.roadmap_row_id &&
      !project.roadmap_rows.some((r) => r.id === task.roadmap_row_id)
    ) {
      task.roadmap_column_id = null
      task.roadmap_row_id = null
    }
    if (!project.kanban_columns.some((c) => c.id === task.kanban_column_id)) {
      task.kanban_column_id = project.kanban_columns[0]?.id ?? task.kanban_column_id
    }
  }

  const reopenCol = project.reopen_kanban_column_id
  if (
    reopenCol &&
    !project.kanban_columns.some((c) => c.id === reopenCol && !c.is_complete)
  ) {
    project.reopen_kanban_column_id =
      project.kanban_columns.find((c) => !c.is_complete)?.id ?? null
  }

  project.roadmap_columns.sort((a, b) => a.order - b.order)
  project.roadmap_rows.sort((a, b) => a.order - b.order)
  project.kanban_columns.sort((a, b) => a.order - b.order)

  return pruneUnusedCategories(project)
}

export function addRoadmapColumn(project: ProjectFile, title = 'New column'): ProjectFile {
  const order = project.roadmap_columns.length
  return {
    ...project,
    roadmap_columns: [
      ...project.roadmap_columns,
      { id: newId('rcol'), title, description: '', value: DEFAULT_COLUMN_VALUE, order }
    ]
  }
}

export function addRoadmapRow(project: ProjectFile, title = 'New row'): ProjectFile {
  const order = project.roadmap_rows.length
  return {
    ...project,
    roadmap_rows: [
      ...project.roadmap_rows,
      { id: newId('rrow'), title, description: '', hue: DEFAULT_ROW_HUE, order }
    ]
  }
}

export function updateRoadmapColumn(
  project: ProjectFile,
  colId: string,
  patch: Partial<Pick<RoadmapColumn, 'title' | 'description' | 'value'>>
): ProjectFile {
  return {
    ...project,
    roadmap_columns: project.roadmap_columns.map((c) =>
      c.id === colId
        ? {
            ...c,
            ...patch,
            ...(patch.value !== undefined
              ? { value: clamp(patch.value, 0, 100) }
              : {})
          }
        : c
    )
  }
}

export function updateRoadmapRow(
  project: ProjectFile,
  rowId: string,
  patch: Partial<Pick<RoadmapRow, 'title' | 'description' | 'hue'>>
): ProjectFile {
  return {
    ...project,
    roadmap_rows: project.roadmap_rows.map((r) =>
      r.id === rowId
        ? {
            ...r,
            ...patch,
            ...(patch.hue !== undefined ? { hue: clamp(patch.hue, 0, 360) } : {})
          }
        : r
    )
  }
}

export function removeRoadmapColumn(project: ProjectFile, colId: string): ProjectFile {
  return {
    ...project,
    roadmap_columns: project.roadmap_columns.filter((c) => c.id !== colId),
    tasks: project.tasks.map((t) =>
      t.roadmap_column_id === colId
        ? { ...t, roadmap_column_id: null, roadmap_row_id: null, updated_at: now() }
        : t
    )
  }
}

export function removeRoadmapRow(project: ProjectFile, rowId: string): ProjectFile {
  return {
    ...project,
    roadmap_rows: project.roadmap_rows.filter((r) => r.id !== rowId),
    tasks: project.tasks.map((t) =>
      t.roadmap_row_id === rowId
        ? { ...t, roadmap_column_id: null, roadmap_row_id: null, updated_at: now() }
        : t
    )
  }
}

export function reorderRoadmapColumn(
  project: ProjectFile,
  colId: string,
  toIndex: number
): ProjectFile {
  const cols = [...project.roadmap_columns]
  const fromIndex = cols.findIndex((c) => c.id === colId)
  if (fromIndex < 0) return project
  const clamped = clamp(toIndex, 0, cols.length - 1)
  const [col] = cols.splice(fromIndex, 1)
  cols.splice(clamped, 0, col)
  return {
    ...project,
    roadmap_columns: cols.map((c, i) => ({ ...c, order: i }))
  }
}

export function reorderRoadmapRow(
  project: ProjectFile,
  rowId: string,
  toIndex: number
): ProjectFile {
  const rows = [...project.roadmap_rows]
  const fromIndex = rows.findIndex((r) => r.id === rowId)
  if (fromIndex < 0) return project
  const clamped = clamp(toIndex, 0, rows.length - 1)
  const [row] = rows.splice(fromIndex, 1)
  rows.splice(clamped, 0, row)
  return {
    ...project,
    roadmap_rows: rows.map((r, i) => ({ ...r, order: i }))
  }
}

export function addKanbanColumn(project: ProjectFile, title = 'New column'): ProjectFile {
  const order = project.kanban_columns.length
  return {
    ...project,
    kanban_columns: [
      ...project.kanban_columns,
      { id: newId('kcol'), title, order, is_complete: false, hue: DEFAULT_KANBAN_HUE }
    ]
  }
}

export function updateKanbanColumn(
  project: ProjectFile,
  colId: string,
  patch: Partial<Pick<KanbanColumn, 'title' | 'hue'>>
): ProjectFile {
  return {
    ...project,
    kanban_columns: project.kanban_columns.map((c) =>
      c.id === colId
        ? {
            ...c,
            ...patch,
            ...(patch.hue !== undefined ? { hue: clamp(patch.hue, 0, 360) } : {})
          }
        : c
    )
  }
}

export function setKanbanCompleteColumn(project: ProjectFile, colId: string): ProjectFile {
  return {
    ...project,
    kanban_columns: project.kanban_columns.map((c) => ({
      ...c,
      is_complete: c.id === colId
    }))
  }
}

export function removeKanbanColumn(
  project: ProjectFile,
  colId: string,
  moveToColId?: string
): ProjectFile {
  const column = project.kanban_columns.find((c) => c.id === colId)
  // The Complete column cannot be deleted: completion would silently stop working.
  if (!column || column.is_complete || project.kanban_columns.length <= 1) return project
  const tasksInCol = project.tasks.filter((t) => t.kanban_column_id === colId)
  if (tasksInCol.length > 0 && !moveToColId) return project
  const targetId =
    moveToColId ??
    project.kanban_columns.find((c) => c.id !== colId)?.id ??
    project.kanban_columns[0]?.id
  return {
    ...project,
    kanban_columns: project.kanban_columns.filter((c) => c.id !== colId),
    tasks: project.tasks.map((t) =>
      t.kanban_column_id === colId
        ? { ...t, kanban_column_id: targetId!, updated_at: now() }
        : t
    )
  }
}

export function reorderKanbanColumn(
  project: ProjectFile,
  colId: string,
  toIndex: number
): ProjectFile {
  const cols = [...project.kanban_columns]
  const fromIndex = cols.findIndex((c) => c.id === colId)
  if (fromIndex < 0) return project
  const clamped = clamp(toIndex, 0, cols.length - 1)
  const [col] = cols.splice(fromIndex, 1)
  cols.splice(clamped, 0, col)
  return {
    ...project,
    kanban_columns: cols.map((c, i) => ({ ...c, order: i }))
  }
}

export function addCategory(project: ProjectFile, name: string): ProjectFile {
  const trimmed = name.trim()
  if (!trimmed || project.categories.includes(trimmed)) return project
  return { ...project, categories: [...project.categories, trimmed] }
}

/** Categories referenced by at least one task, sorted. */
export function getUsedCategories(project: ProjectFile): string[] {
  const set = new Set<string>()
  for (const t of project.tasks) {
    const c = t.category?.trim()
    if (c) set.add(c)
  }
  return [...set].sort((a, b) => a.localeCompare(b))
}

export function pruneUnusedCategories(project: ProjectFile): ProjectFile {
  const used = getUsedCategories(project)
  if (
    used.length === project.categories.length &&
    used.every((c, i) => c === project.categories[i])
  ) {
    return project
  }
  return { ...project, categories: used }
}

export function addTask(
  project: ProjectFile,
  kanbanColumnId?: string,
  title = 'New task'
): ProjectFile {
  const colId = kanbanColumnId ?? project.kanban_columns[0]?.id
  if (!colId) return project
  const maxOrder = Math.max(
    -1,
    ...project.tasks.filter((t) => t.kanban_column_id === colId).map((t) => t.kanban_order)
  )
  const task: Task = {
    id: newId('task'),
    title,
    priority: 'medium',
    due_date: null,
    tags: [],
    roadmap_column_id: null,
    roadmap_row_id: null,
    category: null,
    kanban_column_id: colId,
    kanban_order: maxOrder + 1,
    roadmap_order: 0,
    description: '',
    blocking_task_ids: [],
    scratchpad: '',
    created_at: now(),
    updated_at: now()
  }
  return { ...project, tasks: [...project.tasks, task] }
}

export function updateTask(
  project: ProjectFile,
  taskId: string,
  patch: Partial<Omit<Task, 'id' | 'created_at'>>
): ProjectFile {
  let next = { ...project }
  if (patch.category && !project.categories.includes(patch.category)) {
    next = addCategory(next, patch.category)
  }
  return pruneUnusedCategories({
    ...next,
    tasks: next.tasks.map((t) =>
      t.id === taskId ? { ...t, ...patch, updated_at: now() } : t
    )
  })
}

export function removeTask(project: ProjectFile, taskId: string): ProjectFile {
  return pruneUnusedCategories({
    ...project,
    tasks: project.tasks
      .filter((t) => t.id !== taskId)
      .map((t) => ({
        ...t,
        blocking_task_ids: t.blocking_task_ids.filter((id) => id !== taskId)
      }))
  })
}

export function duplicateTask(
  project: ProjectFile,
  taskId: string
): { project: ProjectFile; newTaskId: string | null } {
  const source = project.tasks.find((t) => t.id === taskId)
  if (!source) return { project, newTaskId: null }

  const colId = source.kanban_column_id
  const insertOrder = source.kanban_order + 1

  const bumped = project.tasks.map((t) =>
    t.kanban_column_id === colId && t.kanban_order >= insertOrder
      ? { ...t, kanban_order: t.kanban_order + 1, updated_at: now() }
      : t
  )

  const copyTitle = source.title.trim() ? `${source.title} (copy)` : 'New task (copy)'
  let roadmapOrder = source.roadmap_order
  let bumpedTasks = bumped

  if (source.roadmap_row_id && source.roadmap_column_id) {
    roadmapOrder = source.roadmap_order + 1
    bumpedTasks = bumped.map((t) => {
      if (
        t.roadmap_row_id === source.roadmap_row_id &&
        t.roadmap_column_id === source.roadmap_column_id &&
        t.roadmap_order >= roadmapOrder
      ) {
        return { ...t, roadmap_order: t.roadmap_order + 1, updated_at: now() }
      }
      return t
    })
  }

  const newTask: Task = {
    ...source,
    id: newId('task'),
    title: copyTitle,
    tags: [...source.tags],
    blocking_task_ids: [...source.blocking_task_ids],
    kanban_order: insertOrder,
    roadmap_order: roadmapOrder,
    created_at: now(),
    updated_at: now()
  }

  return {
    project: { ...project, tasks: [...bumpedTasks, newTask] },
    newTaskId: newTask.id
  }
}

export function moveTaskKanban(
  project: ProjectFile,
  taskId: string,
  columnId: string,
  order: number
): ProjectFile {
  return updateTask(project, taskId, { kanban_column_id: columnId, kanban_order: order })
}

/**
 * Move a task to `index` within a kanban column (index is relative to the column's
 * tasks excluding the moved task). Renumbers kanban_order in the affected columns so
 * orders stay contiguous. Returns the same project object when nothing changes.
 */
export function moveTaskToKanbanPosition(
  project: ProjectFile,
  taskId: string,
  columnId: string,
  index: number
): ProjectFile {
  const task = project.tasks.find((t) => t.id === taskId)
  if (!task || !project.kanban_columns.some((c) => c.id === columnId)) return project

  const fromColId = task.kanban_column_id
  const original = getTasksInKanbanColumn(project, columnId)
  const target = original.filter((t) => t.id !== taskId)
  const at = clamp(index, 0, target.length)

  if (fromColId === columnId && original.findIndex((t) => t.id === taskId) === at) {
    return project
  }

  target.splice(at, 0, task)
  const orderMap = new Map(target.map((t, i) => [t.id, i]))
  const sourceMap =
    fromColId !== columnId
      ? new Map(
          getTasksInKanbanColumn(project, fromColId)
            .filter((t) => t.id !== taskId)
            .map((t, i) => [t.id, i])
        )
      : null
  const stamp = now()

  return {
    ...project,
    tasks: project.tasks.map((t) => {
      if (t.id === taskId) {
        return {
          ...t,
          kanban_column_id: columnId,
          kanban_order: orderMap.get(t.id) ?? 0,
          updated_at: stamp
        }
      }
      const ord = orderMap.get(t.id) ?? sourceMap?.get(t.id)
      return ord !== undefined && ord !== t.kanban_order ? { ...t, kanban_order: ord } : t
    })
  }
}

export function nextRoadmapOrderInCell(
  project: ProjectFile,
  rowId: string,
  colId: string
): number {
  const orders = getTasksInRoadmapCell(project, rowId, colId).map((t) => t.roadmap_order)
  return orders.length === 0 ? 0 : Math.max(...orders) + 1
}

export function placeTaskOnRoadmap(
  project: ProjectFile,
  taskId: string,
  rowId: string,
  colId: string,
  category?: string | null
): ProjectFile {
  let next = project
  if (category?.trim() && !project.categories.includes(category.trim())) {
    next = addCategory(next, category.trim())
  }
  const task = next.tasks.find((t) => t.id === taskId)
  const sameCell =
    task?.roadmap_row_id === rowId && task?.roadmap_column_id === colId
  const roadmapOrder = sameCell
    ? (task?.roadmap_order ?? 0)
    : nextRoadmapOrderInCell(next, rowId, colId)
  return updateTask(next, taskId, {
    roadmap_row_id: rowId,
    roadmap_column_id: colId,
    category: category?.trim() || null,
    roadmap_order: roadmapOrder
  })
}

export function clearRoadmapPlacement(project: ProjectFile, taskId: string): ProjectFile {
  return updateTask(project, taskId, {
    roadmap_row_id: null,
    roadmap_column_id: null,
    category: null
  })
}

export function getTasksInRoadmapCell(
  project: ProjectFile,
  rowId: string,
  colId: string
): Task[] {
  return project.tasks
    .filter((t) => t.roadmap_row_id === rowId && t.roadmap_column_id === colId)
    .sort(
      (a, b) =>
        a.roadmap_order - b.roadmap_order || a.title.localeCompare(b.title)
    )
}

export function getUnplacedRoadmapTasks(project: ProjectFile): Task[] {
  return project.tasks
    .filter((t) => !isTaskOnRoadmap(t))
    .sort((a, b) => a.title.localeCompare(b.title))
}

export function reorderRoadmapTasksInCell(
  project: ProjectFile,
  rowId: string,
  colId: string,
  category: string | null,
  activeTaskId: string,
  overTaskId: string
): ProjectFile {
  const cellTasks = getTasksInRoadmapCell(project, rowId, colId).filter(
    (t) => t.category === category
  )
  const oldIndex = cellTasks.findIndex((t) => t.id === activeTaskId)
  const newIndex = cellTasks.findIndex((t) => t.id === overTaskId)
  if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return project

  const reordered = [...cellTasks]
  const [moved] = reordered.splice(oldIndex, 1)
  reordered.splice(newIndex, 0, moved)
  const orderMap = new Map(reordered.map((t, i) => [t.id, i]))

  return {
    ...project,
    tasks: project.tasks.map((t) => {
      if (
        t.roadmap_row_id === rowId &&
        t.roadmap_column_id === colId &&
        t.category === category
      ) {
        const ord = orderMap.get(t.id)
        if (ord !== undefined) {
          return { ...t, roadmap_order: ord, updated_at: now() }
        }
      }
      return t
    })
  }
}

export function setReopenKanbanColumn(
  project: ProjectFile,
  columnId: string | null
): ProjectFile {
  if (columnId === null) {
    return { ...project, reopen_kanban_column_id: null }
  }
  const col = project.kanban_columns.find((c) => c.id === columnId)
  if (!col || col.is_complete) return project
  return { ...project, reopen_kanban_column_id: columnId }
}

export function getTasksInRoadmapColumn(project: ProjectFile, colId: string): Task[] {
  return project.tasks.filter((t) => t.roadmap_column_id === colId)
}

/** True when the column has at least one placed task and all are kanban-complete. */
export function isRoadmapColumnComplete(project: ProjectFile, colId: string): boolean {
  const tasks = getTasksInRoadmapColumn(project, colId)
  if (tasks.length === 0) return false
  return tasks.every((t) => isTaskComplete(project, t))
}

export function getTasksInKanbanColumn(project: ProjectFile, columnId: string): Task[] {
  return project.tasks
    .filter((t) => t.kanban_column_id === columnId)
    .sort((a, b) => a.kanban_order - b.kanban_order)
}

export function isTaskComplete(project: ProjectFile, task: Task): boolean {
  const col = project.kanban_columns.find((c) => c.id === task.kanban_column_id)
  return col?.is_complete ?? false
}

export function isTaskOnRoadmap(task: Task): boolean {
  return Boolean(task.roadmap_row_id && task.roadmap_column_id)
}

export function completeTask(
  project: ProjectFile,
  taskId: string
): { project: ProjectFile; blockers: Task[] } {
  const blockers = getIncompleteBlockers(project, taskId)
  if (blockers.length > 0) return { project, blockers }
  const completeCol = project.kanban_columns.find((c) => c.is_complete)
  if (!completeCol) return { project, blockers: [] }
  const maxOrder = Math.max(
    -1,
    ...project.tasks
      .filter((t) => t.kanban_column_id === completeCol.id)
      .map((t) => t.kanban_order)
  )
  return {
    project: moveTaskKanban(project, taskId, completeCol.id, maxOrder + 1),
    blockers: []
  }
}

export function uncompleteTask(project: ProjectFile, taskId: string): ProjectFile {
  const preferredId = project.reopen_kanban_column_id
  const preferred = preferredId
    ? project.kanban_columns.find((c) => c.id === preferredId && !c.is_complete)
    : undefined
  const targetCol =
    preferred ?? project.kanban_columns.find((c) => !c.is_complete)
  if (!targetCol) return project
  const maxOrder = Math.max(
    -1,
    ...project.tasks
      .filter((t) => t.kanban_column_id === targetCol.id)
      .map((t) => t.kanban_order)
  )
  return moveTaskKanban(project, taskId, targetCol.id, maxOrder + 1)
}

export function getIncompleteBlockers(project: ProjectFile, taskId: string): Task[] {
  const task = project.tasks.find((t) => t.id === taskId)
  if (!task) return []
  const completeColIds = new Set(
    project.kanban_columns.filter((c) => c.is_complete).map((c) => c.id)
  )
  return task.blocking_task_ids
    .map((id) => project.tasks.find((t) => t.id === id))
    .filter((t): t is Task => !!t && !completeColIds.has(t.kanban_column_id))
}

export interface BlockingTaskRef {
  id: string
  title: string
  complete: boolean
}

/** All blocking tasks for a task, preserving order, with completion status. */
export function getBlockingTaskRefs(
  project: ProjectFile,
  taskId: string
): BlockingTaskRef[] {
  const task = project.tasks.find((t) => t.id === taskId)
  if (!task) return []
  return task.blocking_task_ids
    .map((id) => project.tasks.find((t) => t.id === id))
    .filter((t): t is Task => !!t)
    .map((t) => ({
      id: t.id,
      title: t.title,
      complete: isTaskComplete(project, t)
    }))
}

export function getRoadmapLabel(
  project: ProjectFile,
  task: Task
): string | null {
  if (!task.roadmap_row_id || !task.roadmap_column_id) return null
  const row = project.roadmap_rows.find((r) => r.id === task.roadmap_row_id)
  const col = project.roadmap_columns.find((c) => c.id === task.roadmap_column_id)
  if (!row || !col) return null
  return `${row.title} · ${col.title}`
}

export function groupTasksByCategory(tasks: Task[]): Map<string | null, Task[]> {
  const map = new Map<string | null, Task[]>()
  for (const task of tasks) {
    const key = task.category
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(task)
  }
  return map
}

export type DueDateStatus = 'overdue' | 'due-soon' | 'normal'

const DUE_SOON_DAYS = 3

/** Local-date comparison for YYYY-MM-DD due_date strings. */
export function getDueDateStatus(dueDate: string | null): DueDateStatus | null {
  if (!dueDate) return null
  const due = parseLocalDate(dueDate)
  if (!due) return null
  const today = startOfLocalDay(new Date())
  const dueDay = startOfLocalDay(due)
  if (dueDay < today) return 'overdue'
  const soon = new Date(today)
  soon.setDate(soon.getDate() + DUE_SOON_DAYS)
  if (dueDay <= soon) return 'due-soon'
  return 'normal'
}

function parseLocalDate(isoDate: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return Number.isNaN(d.getTime()) ? null : d
}

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

export function countTasksInKanbanColumn(project: ProjectFile, columnId: string): number {
  return project.tasks.filter((t) => t.kanban_column_id === columnId).length
}

export function countTasksInRoadmapRow(project: ProjectFile, rowId: string): number {
  return project.tasks.filter((t) => t.roadmap_row_id === rowId).length
}

export function getKanbanColumnProgress(
  project: ProjectFile,
  columnId: string
): { total: number; complete: number } {
  const tasks = getTasksInKanbanColumn(project, columnId)
  const complete = tasks.filter((t) => isTaskComplete(project, t)).length
  return { total: tasks.length, complete }
}

export function getRoadmapColumnProgress(
  project: ProjectFile,
  colId: string
): { total: number; complete: number } {
  const tasks = getTasksInRoadmapColumn(project, colId)
  const complete = tasks.filter((t) => isTaskComplete(project, t)).length
  return { total: tasks.length, complete }
}

/** Incomplete blockers that stop `taskId` from entering `columnId` (only the Complete column gates). */
export function getBlockersForMove(
  project: ProjectFile,
  taskId: string,
  columnId: string
): Task[] {
  const task = project.tasks.find((t) => t.id === taskId)
  const column = project.kanban_columns.find((c) => c.id === columnId)
  if (!task || !column?.is_complete || task.kanban_column_id === columnId) return []
  return getIncompleteBlockers(project, taskId)
}

/** True when making `taskId` blocked by `blockerId` would create a cycle (A blocks B blocks A). */
export function wouldCreateBlockerCycle(
  project: ProjectFile,
  taskId: string,
  blockerId: string
): boolean {
  if (taskId === blockerId) return true
  const byId = new Map(project.tasks.map((t) => [t.id, t]))
  const seen = new Set<string>()
  const stack = [blockerId]
  while (stack.length > 0) {
    const id = stack.pop()!
    if (id === taskId) return true
    if (seen.has(id)) continue
    seen.add(id)
    for (const next of byId.get(id)?.blocking_task_ids ?? []) stack.push(next)
  }
  return false
}
