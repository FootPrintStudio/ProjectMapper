import { create } from 'zustand'
import type {
  ActiveTab,
  Card,
  CardPriority,
  CardType,
  DeckGroupBy,
  ProjectFile
} from '../../shared/schema'
import {
  type AddCardOptions,
  addCard,
  addCategory,
  addDevChannel,
  addDevStage,
  addTaskState,
  changeCardType,
  clearRoadmapPlacement,
  completeTaskCard,
  createEmptyProject,
  duplicateCard,
  getBlockersForMove,
  isCardComplete,
  linkRelatedCards,
  moveTaskState,
  parseProjectFile,
  placeCardOnRoadmap,
  removeCard,
  removeDevChannel,
  removeDevStage,
  removeTaskState,
  reorderDevChannel,
  reorderDevStage,
  reorderRoadmapCardsInCell,
  reorderTaskState,
  setReopenTaskState,
  setTaskStateComplete,
  toggleTaskStateActive,
  uncompleteTaskCard,
  unlinkRelatedCards,
  updateCard,
  updateDevChannel,
  updateDevStage,
  updateTaskState,
  wouldCreateBlockerCycle
} from '../../shared/projectModel'
import { titleFromFilePath } from '../../shared/filePath'
import {
  randomizeChannelHuesGradient,
  randomizeChannelHuesRandom,
  randomizeStageValuesGradient,
  randomizeStageValuesRandom
} from '../../shared/randomizeRoadmapColors'
import type { NavHighlight } from '../lib/navigation'
import { cloneProject } from '../lib/cloneProject'
import { requestChoice } from './confirmStore'

interface UndoEntry {
  label: string
  project: ProjectFile
  selectedCardId: string | null
  focusedCardId: string | null
  afterProject: ProjectFile | null
}

const MAX_UNDO = 20
const MAX_RECENT_CARDS = 8

interface ProjectState {
  project: ProjectFile
  filePath: string | null
  dirty: boolean
  activeTab: ActiveTab
  selectedCardId: string | null
  focusedCardId: string | null
  recentCardIds: string[]
  decksGroupBy: DeckGroupBy
  sidePanelWidth: number
  blockerWarning: string | null
  navHighlight: NavHighlight
  undoToast: string | null

  setProject: (project: ProjectFile, filePath?: string | null) => void
  markClean: () => void
  commitProject: (project: ProjectFile, undoLabel?: string) => void
  setActiveTab: (tab: ActiveTab) => void
  setDecksGroupBy: (groupBy: DeckGroupBy) => void
  selectCard: (cardId: string | null) => void
  openCardPage: (cardId: string) => void
  closeRecentCard: (cardId: string) => void
  setSidePanelWidth: (width: number) => void
  setBlockerWarning: (msg: string | null) => void
  setUndoToast: (msg: string | null) => void
  clearNavHighlight: () => void
  navigateToRoadmapCell: (cardId: string, channelId: string, stageId: string) => void
  navigateToTaskState: (cardId: string, stateId: string) => void
  navigateToDeck: (cardId: string, groupBy?: DeckGroupBy, bucketKey?: string) => void

  addCard: (options?: AddCardOptions) => string | null
  addTaskInState: (stateId: string, title?: string) => string | null
  addCardInRoadmapCell: (
    channelId: string,
    stageId: string,
    cardType?: CardType,
    title?: string
  ) => string | null
  updateCard: (cardId: string, patch: Partial<Omit<Card, 'id' | 'created_at' | 'card_type'>>) => void
  changeCardType: (cardId: string, nextType: CardType) => void
  removeCard: (cardId: string) => void
  duplicateCard: (cardId: string) => string | null
  linkRelated: (cardIdA: string, cardIdB: string) => void
  unlinkRelated: (cardIdA: string, cardIdB: string) => void
  toggleBlocker: (cardId: string, blockerId: string) => void
  moveTaskState: (cardId: string, stateId: string, order: number) => void
  placeOnRoadmap: (
    cardId: string,
    channelId: string,
    stageId: string,
    category?: string | null
  ) => void
  clearRoadmap: (cardId: string) => void
  toggleTaskComplete: (cardId: string) => void

  addDevStage: (title?: string) => void
  addDevChannel: (title?: string) => void
  updateDevStage: (
    id: string,
    patch: { title?: string; description?: string; value?: number }
  ) => void
  updateDevChannel: (
    id: string,
    patch: { title?: string; description?: string; hue?: number }
  ) => void
  removeDevStage: (id: string) => void
  removeDevChannel: (id: string) => void
  reorderDevStage: (id: string, toIndex: number) => void
  reorderDevChannel: (id: string, toIndex: number) => void
  randomizeChannelHuesRandom: () => void
  randomizeChannelHuesGradient: () => void
  randomizeStageValuesRandom: () => void
  randomizeStageValuesGradient: () => void

  addTaskState: (title?: string) => void
  updateTaskState: (id: string, patch: { title?: string; hue?: number }) => void
  setCompleteState: (id: string) => void
  toggleActiveState: (id: string) => void
  removeTaskState: (id: string, moveTo?: string) => void
  reorderTaskState: (id: string, toIndex: number) => void
  reorderRoadmapCardsInCell: (
    channelId: string,
    stageId: string,
    category: string | null,
    activeCardId: string,
    overCardId: string
  ) => void
  setReopenTaskState: (stateId: string | null) => void
  addCategory: (name: string) => void

  undoStack: UndoEntry[]
  captureUndo: (label: string) => void
  sealUndo: () => void
  undo: () => Promise<void>
  clearUndo: () => void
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
    if (
      tab === 'roadmap' ||
      tab === 'kanban' ||
      tab === 'decks' ||
      tab === 'sequence' ||
      tab === 'card'
    ) {
      return tab
    }
  } catch {
    /* ignore */
  }
  return 'roadmap'
}

function loadDecksGroupBy(): DeckGroupBy {
  try {
    const g = localStorage.getItem('pm-decks-group-by')
    if (g === 'category' || g === 'channel' || g === 'stage' || g === 'type') return g
  } catch {
    /* ignore */
  }
  return 'category'
}

function pushRecentCard(list: string[], cardId: string): string[] {
  const without = list.filter((id) => id !== cardId)
  return [cardId, ...without].slice(0, MAX_RECENT_CARDS)
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  project: createEmptyProject(),
  filePath: null,
  dirty: false,
  activeTab: loadActiveTab(),
  selectedCardId: null,
  focusedCardId: null,
  recentCardIds: [],
  decksGroupBy: loadDecksGroupBy(),
  sidePanelWidth: loadSidePanelWidth(),
  blockerWarning: null,
  navHighlight: null,
  undoToast: null,

  undoStack: [],

  setProject: (project, filePath = null) =>
    set((s) => ({
      project,
      filePath,
      dirty: false,
      selectedCardId: null,
      focusedCardId: project.cards[0]?.id ?? null,
      recentCardIds: project.cards[0] ? [project.cards[0].id] : [],
      activeTab: s.activeTab === 'card' && project.cards.length === 0 ? 'roadmap' : s.activeTab,
      navHighlight: null,
      undoStack: [],
      undoToast: null
    })),

  markClean: () => set({ dirty: false }),

  commitProject: (project, undoLabel) => {
    if (undoLabel) get().captureUndo(undoLabel)
    set({ project, dirty: true })
    if (undoLabel) get().sealUndo()
  },

  setActiveTab: (tab) => {
    localStorage.setItem('pm-active-tab', tab)
    set((s) => {
      if (tab === 'card') {
        const fallback =
          s.focusedCardId && s.project.cards.some((c) => c.id === s.focusedCardId)
            ? s.focusedCardId
            : (s.selectedCardId ?? s.project.cards[0]?.id ?? null)
        return {
          activeTab: tab,
          focusedCardId: fallback,
          recentCardIds: fallback ? pushRecentCard(s.recentCardIds, fallback) : s.recentCardIds,
          selectedCardId: s.selectedCardId === fallback ? null : s.selectedCardId
        }
      }
      return { activeTab: tab }
    })
  },

  setDecksGroupBy: (groupBy) => {
    localStorage.setItem('pm-decks-group-by', groupBy)
    set({ decksGroupBy: groupBy })
  },

  selectCard: (cardId) => set({ selectedCardId: cardId }),

  openCardPage: (cardId) => {
    const exists = get().project.cards.some((c) => c.id === cardId)
    if (!exists) return
    localStorage.setItem('pm-active-tab', 'card')
    set((s) => ({
      activeTab: 'card',
      focusedCardId: cardId,
      recentCardIds: pushRecentCard(s.recentCardIds, cardId),
      selectedCardId: s.selectedCardId === cardId ? null : s.selectedCardId
    }))
  },

  closeRecentCard: (cardId) =>
    set((s) => {
      const nextRecent = s.recentCardIds.filter((id) => id !== cardId)
      const nextFocused =
        s.focusedCardId === cardId
          ? (nextRecent[0] ?? s.project.cards.find((c) => c.id !== cardId)?.id ?? null)
          : s.focusedCardId
      return {
        recentCardIds: nextRecent,
        focusedCardId: nextFocused
      }
    }),

  setSidePanelWidth: (width) => {
    localStorage.setItem('pm-side-width', String(width))
    set({ sidePanelWidth: width })
  },

  setBlockerWarning: (msg) => set({ blockerWarning: msg }),
  setUndoToast: (msg) => set({ undoToast: msg }),
  clearNavHighlight: () => set({ navHighlight: null }),

  navigateToRoadmapCell: (cardId, channelId, stageId) => {
    localStorage.setItem('pm-active-tab', 'roadmap')
    set({
      activeTab: 'roadmap',
      selectedCardId: cardId,
      navHighlight: { kind: 'roadmap-cell', channelId, stageId }
    })
  },

  navigateToTaskState: (cardId, stateId) => {
    localStorage.setItem('pm-active-tab', 'kanban')
    set({
      activeTab: 'kanban',
      selectedCardId: cardId,
      navHighlight: { kind: 'kanban-column', stateId }
    })
  },

  navigateToDeck: (cardId, groupBy, bucketKey) => {
    localStorage.setItem('pm-active-tab', 'decks')
    if (groupBy) localStorage.setItem('pm-decks-group-by', groupBy)
    set((s) => ({
      activeTab: 'decks',
      decksGroupBy: groupBy ?? s.decksGroupBy,
      selectedCardId: cardId,
      navHighlight: bucketKey ? { kind: 'deck-bucket', bucketKey } : null
    }))
  },

  captureUndo: (label) => {
    const { project, selectedCardId, focusedCardId, undoStack } = get()
    const entry: UndoEntry = {
      label,
      project: cloneProject(project),
      selectedCardId,
      focusedCardId,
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
    set((s) => ({
      project: entry.project,
      selectedCardId: entry.selectedCardId,
      focusedCardId:
        entry.focusedCardId && entry.project.cards.some((c) => c.id === entry.focusedCardId)
          ? entry.focusedCardId
          : (entry.project.cards[0]?.id ?? null),
      recentCardIds: s.recentCardIds.filter((id) =>
        entry.project.cards.some((c) => c.id === id)
      ),
      dirty: true,
      undoStack: stack.slice(0, -1),
      navHighlight: null,
      undoToast: `Undid: ${entry.label}`
    }))
  },

  clearUndo: () => set({ undoStack: [] }),

  markSaved: (snapshot, filePath) =>
    set((s) => {
      const title = titleFromFilePath(filePath)
      const editedDuringSave = s.project !== snapshot
      const project = s.project.title === title ? s.project : { ...s.project, title }
      return { filePath, project, dirty: editedDuringSave }
    }),

  addCard: (options) => {
    const prev = get().project
    const next = addCard(prev, options)
    if (next === prev) return null
    const newCard = next.cards[next.cards.length - 1]
    if (!newCard) return null
    set((s) => ({
      project: next,
      dirty: true,
      ...(s.activeTab === 'card'
        ? {
            focusedCardId: newCard.id,
            recentCardIds: pushRecentCard(s.recentCardIds, newCard.id)
          }
        : {
            selectedCardId: newCard.id
          })
    }))
    return newCard.id
  },

  addTaskInState: (stateId, title = 'New task') => {
    return get().addCard({ cardType: 'task', taskStateId: stateId, title })
  },

  addCardInRoadmapCell: (channelId, stageId, cardType = 'task', title) => {
    return get().addCard({
      cardType,
      devChannelId: channelId,
      devStageId: stageId,
      title
    })
  },

  updateCard: (cardId, patch) => {
    const priority = patch.priority as CardPriority | undefined
    const next = updateCard(get().project, cardId, {
      ...patch,
      ...(priority ? { priority } : {})
    })
    set({ project: next, dirty: true })
  },

  changeCardType: (cardId, nextType) => {
    const prev = get().project
    const next = changeCardType(prev, cardId, nextType)
    if (next === prev) return
    get().captureUndo('Change card type')
    set({ project: next, dirty: true })
    get().sealUndo()
  },

  removeCard: (cardId) => {
    get().captureUndo('Delete card')
    const next = removeCard(get().project, cardId)
    set((s) => {
      const nextRecent = s.recentCardIds.filter((id) => id !== cardId)
      const nextFocused =
        s.focusedCardId === cardId
          ? (nextRecent[0] ?? next.cards[0]?.id ?? null)
          : s.focusedCardId
      return {
        project: next,
        dirty: true,
        selectedCardId: s.selectedCardId === cardId ? null : s.selectedCardId,
        focusedCardId: nextFocused,
        recentCardIds: nextRecent
      }
    })
    get().sealUndo()
  },

  duplicateCard: (cardId) => {
    const { project: next, newCardId } = duplicateCard(get().project, cardId)
    if (!newCardId) return null
    set((s) => ({
      project: next,
      dirty: true,
      ...(s.activeTab === 'card'
        ? {
            focusedCardId: newCardId,
            recentCardIds: pushRecentCard(s.recentCardIds, newCardId)
          }
        : {
            selectedCardId: newCardId
          })
    }))
    return newCardId
  },

  linkRelated: (cardIdA, cardIdB) => {
    const prev = get().project
    const next = linkRelatedCards(prev, cardIdA, cardIdB)
    if (next === prev) return
    set({ project: next, dirty: true })
  },

  unlinkRelated: (cardIdA, cardIdB) => {
    const prev = get().project
    const next = unlinkRelatedCards(prev, cardIdA, cardIdB)
    if (next === prev) return
    set({ project: next, dirty: true })
  },

  toggleBlocker: (cardId, blockerId) => {
    const project = get().project
    const card = project.cards.find((c) => c.id === cardId)
    const blocker = project.cards.find((c) => c.id === blockerId)
    if (!card || card.card_type !== 'task' || !blocker || blocker.card_type !== 'task') return
    if (card.blocking_card_ids.includes(blockerId)) {
      const ids = card.blocking_card_ids.filter((id) => id !== blockerId)
      set({ project: updateCard(project, cardId, { blocking_card_ids: ids }), dirty: true })
      return
    }
    if (wouldCreateBlockerCycle(project, cardId, blockerId)) {
      get().setBlockerWarning(
        `Cannot block "${card.title}" on "${blocker.title}": circular dependency.`
      )
      return
    }
    set({
      project: updateCard(project, cardId, {
        blocking_card_ids: [...card.blocking_card_ids, blockerId]
      }),
      dirty: true
    })
  },

  moveTaskState: (cardId, stateId, order) => {
    const project = get().project
    const blockers = getBlockersForMove(project, cardId, stateId)
    if (blockers.length > 0) {
      get().setBlockerWarning(
        `Blocked by: ${blockers.map((t) => t.title).join(', ')}`
      )
      return
    }
    const next = moveTaskState(project, cardId, stateId, order)
    if (next !== project) set({ project: next, dirty: true })
  },

  placeOnRoadmap: (cardId, channelId, stageId, category) => {
    const next = placeCardOnRoadmap(get().project, cardId, channelId, stageId, category)
    set({ project: next, dirty: true })
  },

  clearRoadmap: (cardId) => {
    get().captureUndo('Remove from roadmap')
    const next = clearRoadmapPlacement(get().project, cardId)
    set({ project: next, dirty: true })
    get().sealUndo()
  },

  toggleTaskComplete: (cardId) => {
    const project = get().project
    const card = project.cards.find((c) => c.id === cardId)
    if (!card || card.card_type !== 'task') return
    if (isCardComplete(project, card)) {
      set({ project: uncompleteTaskCard(project, cardId), dirty: true })
      return
    }
    const result = completeTaskCard(project, cardId)
    if (result.blockers.length > 0) {
      get().setBlockerWarning(
        `Blocked by: ${result.blockers.map((t) => t.title).join(', ')}`
      )
      return
    }
    set({ project: result.project, dirty: true })
  },

  addDevStage: (title) =>
    set((s) => ({ project: addDevStage(s.project, title), dirty: true })),
  addDevChannel: (title) =>
    set((s) => ({ project: addDevChannel(s.project, title), dirty: true })),
  updateDevStage: (id, patch) =>
    set((s) => ({ project: updateDevStage(s.project, id, patch), dirty: true })),
  updateDevChannel: (id, patch) =>
    set((s) => ({ project: updateDevChannel(s.project, id, patch), dirty: true })),
  removeDevStage: (id) => {
    get().captureUndo('Delete dev stage')
    set((s) => ({ project: removeDevStage(s.project, id), dirty: true }))
    get().sealUndo()
  },
  removeDevChannel: (id) => {
    get().captureUndo('Delete dev channel')
    set((s) => ({ project: removeDevChannel(s.project, id), dirty: true }))
    get().sealUndo()
  },
  reorderDevStage: (id, toIndex) =>
    set((s) => ({ project: reorderDevStage(s.project, id, toIndex), dirty: true })),
  reorderDevChannel: (id, toIndex) =>
    set((s) => ({ project: reorderDevChannel(s.project, id, toIndex), dirty: true })),
  randomizeChannelHuesRandom: () =>
    set((s) => ({ project: randomizeChannelHuesRandom(s.project), dirty: true })),
  randomizeChannelHuesGradient: () =>
    set((s) => ({ project: randomizeChannelHuesGradient(s.project), dirty: true })),
  randomizeStageValuesRandom: () =>
    set((s) => ({ project: randomizeStageValuesRandom(s.project), dirty: true })),
  randomizeStageValuesGradient: () =>
    set((s) => ({ project: randomizeStageValuesGradient(s.project), dirty: true })),

  addTaskState: (title) =>
    set((s) => ({ project: addTaskState(s.project, title), dirty: true })),
  updateTaskState: (id, patch) =>
    set((s) => ({ project: updateTaskState(s.project, id, patch), dirty: true })),
  setCompleteState: (id) =>
    set((s) => ({ project: setTaskStateComplete(s.project, id), dirty: true })),
  toggleActiveState: (id) =>
    set((s) => ({ project: toggleTaskStateActive(s.project, id), dirty: true })),
  removeTaskState: (id, moveTo) => {
    const prev = get().project
    const next = removeTaskState(prev, id, moveTo)
    if (next === prev) return
    get().captureUndo('Delete task state')
    set({ project: next, dirty: true })
    get().sealUndo()
  },
  reorderTaskState: (id, toIndex) =>
    set((s) => ({ project: reorderTaskState(s.project, id, toIndex), dirty: true })),
  reorderRoadmapCardsInCell: (channelId, stageId, category, activeCardId, overCardId) => {
    const next = reorderRoadmapCardsInCell(
      get().project,
      channelId,
      stageId,
      category,
      activeCardId,
      overCardId
    )
    set({ project: next, dirty: true })
  },
  setReopenTaskState: (stateId) =>
    set((s) => ({ project: setReopenTaskState(s.project, stateId), dirty: true })),
  addCategory: (name) =>
    set((s) => ({ project: addCategory(s.project, name), dirty: true }))
}))

export function loadProjectFromData(data: unknown, filePath: string): void {
  const project = parseProjectFile(data)
  project.title = titleFromFilePath(filePath)
  useProjectStore.getState().setProject(project, filePath)
}
