import { create } from 'zustand'
import type { ActiveTab, ProjectFile, Task, TaskPriority } from '../../shared/schema'
import {
  addCategory,
  addKanbanColumn,
  addRoadmapColumn,
  addRoadmapRow,
  addTask,
  clearRoadmapPlacement,
  completeTask,
  duplicateTask,
  createEmptyProject,
  isTaskComplete,
  moveTaskKanban,
  uncompleteTask,
  parseProjectFile,
  placeTaskOnRoadmap,
  removeKanbanColumn,
  removeRoadmapColumn,
  removeRoadmapRow,
  removeTask,
  reorderKanbanColumn,
  reorderRoadmapColumn,
  reorderRoadmapRow,
  reorderRoadmapTasksInCell,
  setKanbanCompleteColumn,
  setReopenKanbanColumn,
  updateKanbanColumn,
  updateRoadmapColumn,
  updateRoadmapRow,
  updateTask
} from '../../shared/projectModel'
import { titleFromFilePath } from '../../shared/filePath'
import {
  randomizeColumnValuesGradient,
  randomizeColumnValuesRandom,
  randomizeRowHuesGradient,
  randomizeRowHuesRandom
} from '../../shared/randomizeRoadmapColors'
import type { NavHighlight } from '../lib/navigation'
import { cloneProject } from '../lib/cloneProject'
import { requestChoice } from './confirmStore'

interface UndoEntry {
  label: string
  /** Project (and selection) as it was before the destructive action. */
  project: ProjectFile
  selectedTaskId: string | null
  /** Project object produced by the action; if the live project differs, other edits followed it. */
  afterProject: ProjectFile | null
}

const MAX_UNDO = 20

interface ProjectState {
  project: ProjectFile
  filePath: string | null
  dirty: boolean
  activeTab: ActiveTab
  selectedTaskId: string | null
  sidePanelWidth: number
  blockerWarning: string | null
  navHighlight: NavHighlight
  undoToast: string | null

  setProject: (project: ProjectFile, filePath?: string | null) => void
  markClean: () => void
  /** Replace the project with an already-computed next state (single store update). */
  commitProject: (project: ProjectFile, undoLabel?: string) => void
  setActiveTab: (tab: ActiveTab) => void
  selectTask: (taskId: string | null) => void
  setSidePanelWidth: (width: number) => void
  setBlockerWarning: (msg: string | null) => void
  setUndoToast: (msg: string | null) => void
  clearNavHighlight: () => void
  navigateToRoadmapCell: (taskId: string, rowId: string, colId: string) => void
  navigateToKanbanColumn: (taskId: string, columnId: string) => void

  addTask: (columnId?: string, title?: string) => string | null
  addTaskInKanbanColumn: (columnId: string, title?: string) => string | null
  addTaskInRoadmapCell: (rowId: string, colId: string, title?: string) => string | null
  updateTask: (taskId: string, patch: Partial<Task>) => void
  removeTask: (taskId: string) => void
  duplicateTask: (taskId: string) => string | null
  moveTaskKanban: (taskId: string, columnId: string, order: number) => void
  placeOnRoadmap: (taskId: string, rowId: string, colId: string, category?: string | null) => void
  clearRoadmap: (taskId: string) => void
  toggleTaskComplete: (taskId: string) => void

  addRoadmapColumn: (title?: string) => void
  addRoadmapRow: (title?: string) => void
  updateRoadmapColumn: (
    id: string,
    patch: { title?: string; description?: string; value?: number }
  ) => void
  updateRoadmapRow: (
    id: string,
    patch: { title?: string; description?: string; hue?: number }
  ) => void
  removeRoadmapColumn: (id: string) => void
  removeRoadmapRow: (id: string) => void
  reorderRoadmapColumn: (id: string, toIndex: number) => void
  reorderRoadmapRow: (id: string, toIndex: number) => void
  randomizeRowHuesRandom: () => void
  randomizeRowHuesGradient: () => void
  randomizeColumnValuesRandom: () => void
  randomizeColumnValuesGradient: () => void

  addKanbanColumn: (title?: string) => void
  updateKanbanColumn: (id: string, patch: { title?: string; hue?: number }) => void
  setCompleteColumn: (id: string) => void
  removeKanbanColumn: (id: string, moveTo?: string) => void
  reorderKanbanColumn: (id: string, toIndex: number) => void
  reorderRoadmapTasksInCell: (
    rowId: string,
    colId: string,
    category: string | null,
    activeTaskId: string,
    overTaskId: string
  ) => void
  setReopenKanbanColumn: (columnId: string | null) => void
  addCategory: (name: string) => void

  undoStack: UndoEntry[]
  captureUndo: (label: string) => void
  /** Call right after the destructive action so undo can tell whether edits followed it. */
  sealUndo: () => void
  undo: () => Promise<void>
  clearUndo: () => void
  /** Record a successful save: set path/title, stay dirty if edits arrived during the write. */
  markSaved: (snapshot: ProjectFile, filePath: string) => void
}

function loadSidePanelWidth(): number {
  try {
    const w = parseInt(localStorage.getItem('pm-side-width') ?? '380', 10)
    return Number.isFinite(w) ? Math.max(280, Math.min(600, w)) : 380
  } catch {
    return 380
  }
}

function loadActiveTab(): ActiveTab {
  try {
    const tab = localStorage.getItem('pm-active-tab')
    if (tab === 'roadmap' || tab === 'kanban') return tab
  } catch {
    /* ignore */
  }
  return 'roadmap'
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  project: createEmptyProject(),
  filePath: null,
  dirty: false,
  activeTab: loadActiveTab(),
  selectedTaskId: null,
  sidePanelWidth: loadSidePanelWidth(),
  blockerWarning: null,
  navHighlight: null,
  undoToast: null,

  undoStack: [],

  setProject: (project, filePath = null) =>
    set({
      project,
      filePath,
      dirty: false,
      selectedTaskId: null,
      navHighlight: null,
      undoStack: [],
      undoToast: null
    }),
  markClean: () => set({ dirty: false }),
  commitProject: (project, undoLabel) => {
    if (undoLabel) get().captureUndo(undoLabel)
    set({ project, dirty: true })
    if (undoLabel) get().sealUndo()
  },
  setActiveTab: (tab) => {
    localStorage.setItem('pm-active-tab', tab)
    set({ activeTab: tab })
  },
  selectTask: (taskId) => set({ selectedTaskId: taskId }),
  setSidePanelWidth: (width) => {
    localStorage.setItem('pm-side-width', String(width))
    set({ sidePanelWidth: width })
  },
  setBlockerWarning: (msg) => set({ blockerWarning: msg }),
  setUndoToast: (msg) => set({ undoToast: msg }),

  clearNavHighlight: () => set({ navHighlight: null }),

  navigateToRoadmapCell: (taskId, rowId, colId) => {
    localStorage.setItem('pm-active-tab', 'roadmap')
    set({
      activeTab: 'roadmap',
      selectedTaskId: taskId,
      navHighlight: { kind: 'roadmap-cell', rowId, colId }
    })
  },

  navigateToKanbanColumn: (taskId, columnId) => {
    localStorage.setItem('pm-active-tab', 'kanban')
    set({
      activeTab: 'kanban',
      selectedTaskId: taskId,
      navHighlight: { kind: 'kanban-column', columnId }
    })
  },

  captureUndo: (label) => {
    const { project, selectedTaskId, undoStack } = get()
    const entry: UndoEntry = {
      label,
      project: cloneProject(project),
      selectedTaskId,
      afterProject: null
    }
    set({ undoStack: [...undoStack, entry].slice(-MAX_UNDO) })
  },

  sealUndo: () => {
    const { undoStack, project } = get()
    const last = undoStack[undoStack.length - 1]
    if (!last || last.afterProject) return
    set({ undoStack: [...undoStack.slice(0, -1), { ...last, afterProject: project }] })
  },

  undo: async () => {
    const entry = get().undoStack.at(-1)
    if (!entry) return
    // Undo restores a whole-project snapshot, so warn when other edits happened after it.
    if (entry.afterProject && get().project !== entry.afterProject) {
      const choice = await requestChoice(
        `Undo "${entry.label}"? Changes made after it will be reverted too.`,
        [
          { id: 'cancel', label: 'Cancel' },
          { id: 'undo', label: 'Undo anyway', variant: 'danger' }
        ],
        'Undo'
      )
      if (choice !== 'undo') return
    }
    const stack = get().undoStack
    if (stack.at(-1) !== entry) return
    set({
      project: entry.project,
      selectedTaskId: entry.selectedTaskId,
      dirty: true,
      undoStack: stack.slice(0, -1),
      navHighlight: null,
      undoToast: `Undid: ${entry.label}`
    })
  },

  clearUndo: () => set({ undoStack: [] }),

  markSaved: (snapshot, filePath) =>
    set((s) => {
      const title = titleFromFilePath(filePath)
      const editedDuringSave = s.project !== snapshot
      const project = s.project.title === title ? s.project : { ...s.project, title }
      return { filePath, project, dirty: editedDuringSave }
    }),

  addTask: (columnId, title) => {
    const prev = get().project
    const next = addTask(prev, columnId, title)
    const newTask = next.tasks[next.tasks.length - 1]
    set({ project: next, dirty: true, selectedTaskId: newTask?.id ?? null })
    return newTask?.id ?? null
  },

  addTaskInKanbanColumn: (columnId, title = 'New task') => {
    return get().addTask(columnId, title)
  },

  addTaskInRoadmapCell: (rowId, colId, title = 'New task') => {
    const prev = get().project
    const defaultCol =
      prev.kanban_columns.find((c) => !c.is_complete)?.id ?? prev.kanban_columns[0]?.id
    if (!defaultCol) return null
    let next = addTask(prev, defaultCol, title)
    const newTask = next.tasks[next.tasks.length - 1]
    if (!newTask) return null
    next = placeTaskOnRoadmap(next, newTask.id, rowId, colId)
    set({ project: next, dirty: true, selectedTaskId: newTask.id })
    return newTask.id
  },

  updateTask: (taskId, patch) => {
    const priority = patch.priority as TaskPriority | undefined
    const next = updateTask(get().project, taskId, {
      ...patch,
      ...(priority ? { priority } : {})
    })
    set({ project: next, dirty: true })
  },

  removeTask: (taskId) => {
    get().captureUndo('Delete task')
    const next = removeTask(get().project, taskId)
    set((s) => ({
      project: next,
      dirty: true,
      selectedTaskId: s.selectedTaskId === taskId ? null : s.selectedTaskId
    }))
    get().sealUndo()
  },

  duplicateTask: (taskId) => {
    const { project: next, newTaskId } = duplicateTask(get().project, taskId)
    if (!newTaskId) return null
    set({ project: next, dirty: true, selectedTaskId: newTaskId })
    return newTaskId
  },

  moveTaskKanban: (taskId, columnId, order) => {
    const next = moveTaskKanban(get().project, taskId, columnId, order)
    set({ project: next, dirty: true })
  },

  placeOnRoadmap: (taskId, rowId, colId, category) => {
    const next = placeTaskOnRoadmap(get().project, taskId, rowId, colId, category)
    set({ project: next, dirty: true })
  },

  clearRoadmap: (taskId) => {
    get().captureUndo('Remove from roadmap')
    const next = clearRoadmapPlacement(get().project, taskId)
    set({ project: next, dirty: true })
    get().sealUndo()
  },

  toggleTaskComplete: (taskId) => {
    const project = get().project
    const task = project.tasks.find((t) => t.id === taskId)
    if (!task) return
    if (isTaskComplete(project, task)) {
      set({ project: uncompleteTask(project, taskId), dirty: true })
      return
    }
    const result = completeTask(project, taskId)
    if (result.blockers.length > 0) {
      get().setBlockerWarning(
        `Blocked by: ${result.blockers.map((t) => t.title).join(', ')}`
      )
      return
    }
    set({ project: result.project, dirty: true })
  },

  addRoadmapColumn: (title) =>
    set((s) => ({ project: addRoadmapColumn(s.project, title), dirty: true })),
  addRoadmapRow: (title) =>
    set((s) => ({ project: addRoadmapRow(s.project, title), dirty: true })),
  updateRoadmapColumn: (id, patch) =>
    set((s) => ({ project: updateRoadmapColumn(s.project, id, patch), dirty: true })),
  updateRoadmapRow: (id, patch) =>
    set((s) => ({ project: updateRoadmapRow(s.project, id, patch), dirty: true })),
  removeRoadmapColumn: (id) => {
    get().captureUndo('Delete roadmap column')
    set((s) => ({ project: removeRoadmapColumn(s.project, id), dirty: true }))
    get().sealUndo()
  },
  removeRoadmapRow: (id) => {
    get().captureUndo('Delete roadmap row')
    set((s) => ({ project: removeRoadmapRow(s.project, id), dirty: true }))
    get().sealUndo()
  },
  reorderRoadmapColumn: (id, toIndex) =>
    set((s) => ({ project: reorderRoadmapColumn(s.project, id, toIndex), dirty: true })),
  reorderRoadmapRow: (id, toIndex) =>
    set((s) => ({ project: reorderRoadmapRow(s.project, id, toIndex), dirty: true })),
  randomizeRowHuesRandom: () =>
    set((s) => ({ project: randomizeRowHuesRandom(s.project), dirty: true })),
  randomizeRowHuesGradient: () =>
    set((s) => ({ project: randomizeRowHuesGradient(s.project), dirty: true })),
  randomizeColumnValuesRandom: () =>
    set((s) => ({ project: randomizeColumnValuesRandom(s.project), dirty: true })),
  randomizeColumnValuesGradient: () =>
    set((s) => ({ project: randomizeColumnValuesGradient(s.project), dirty: true })),

  addKanbanColumn: (title) =>
    set((s) => ({ project: addKanbanColumn(s.project, title), dirty: true })),
  updateKanbanColumn: (id, patch) =>
    set((s) => ({ project: updateKanbanColumn(s.project, id, patch), dirty: true })),
  setCompleteColumn: (id) =>
    set((s) => ({ project: setKanbanCompleteColumn(s.project, id), dirty: true })),
  removeKanbanColumn: (id, moveTo) => {
    const prev = get().project
    const next = removeKanbanColumn(prev, id, moveTo)
    if (next === prev) return
    get().captureUndo('Delete kanban column')
    set({ project: next, dirty: true })
    get().sealUndo()
  },
  reorderKanbanColumn: (id, toIndex) =>
    set((s) => ({ project: reorderKanbanColumn(s.project, id, toIndex), dirty: true })),
  reorderRoadmapTasksInCell: (rowId, colId, category, activeTaskId, overTaskId) => {
    const next = reorderRoadmapTasksInCell(
      get().project,
      rowId,
      colId,
      category,
      activeTaskId,
      overTaskId
    )
    set({ project: next, dirty: true })
  },
  setReopenKanbanColumn: (columnId) =>
    set((s) => ({ project: setReopenKanbanColumn(s.project, columnId), dirty: true })),
  addCategory: (name) =>
    set((s) => ({ project: addCategory(s.project, name), dirty: true }))
}))

export function loadProjectFromData(data: unknown, filePath: string): void {
  const project = parseProjectFile(data)
  project.title = titleFromFilePath(filePath)
  useProjectStore.getState().setProject(project, filePath)
}
