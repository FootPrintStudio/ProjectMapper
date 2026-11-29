import { v4 as uuidv4 } from 'uuid'
import type {
  Card,
  CardPriority,
  CardType,
  DeckGroupBy,
  DevChannel,
  DevStage,
  ProjectFile,
  TaskState
} from './schema'
import { CARD_TYPE_LABELS } from './schema'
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
  const todoState: TaskState = {
    id: newId('state'),
    title: 'To Do',
    order: 0,
    is_active: false,
    is_complete: false,
    hue: 210
  }
  const activeState: TaskState = {
    id: newId('state'),
    title: 'In Progress',
    order: 1,
    is_active: true,
    is_complete: false,
    hue: 32
  }
  const doneState: TaskState = {
    id: newId('state'),
    title: 'Done',
    order: 2,
    is_active: false,
    is_complete: true,
    hue: 128
  }
  const stage1: DevStage = {
    id: newId('stage'),
    title: 'Prototype',
    description: '',
    value: DEFAULT_COLUMN_VALUE,
    order: 0
  }
  const stage2: DevStage = {
    id: newId('stage'),
    title: 'Production',
    description: '',
    value: DEFAULT_COLUMN_VALUE,
    order: 1
  }
  const channel1: DevChannel = {
    id: newId('chan'),
    title: 'Core Systems',
    description: '',
    hue: DEFAULT_ROW_HUE,
    order: 0
  }
  const channel2: DevChannel = {
    id: newId('chan'),
    title: 'Art & UI',
    description: '',
    hue: 210,
    order: 1
  }

  return {
    schema_version: 2,
    title,
    dev_stages: [stage1, stage2],
    dev_channels: [channel1, channel2],
    task_states: [todoState, activeState, doneState],
    categories: ['General'],
    reopen_task_state_id: todoState.id,
    cards: []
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

function uniqueId(raw: unknown, prefix: string, seen: Set<string>): string {
  const id = typeof raw === 'string' && raw.trim() && !seen.has(raw) ? raw : newId(prefix)
  seen.add(id)
  return id
}

function isPriority(p: unknown): p is CardPriority {
  return p === 'low' || p === 'medium' || p === 'high' || p === 'critical'
}

export function isCardType(t: unknown): t is CardType {
  return t === 'task' || t === 'asset' || t === 'design' || t === 'feature'
}

export function parseProjectFile(data: unknown): ProjectFile {
  if (!isRecord(data)) {
    throw new Error('This is not a ProjectMapper project file.')
  }
  const d = data
  if (d.schema_version !== 1 && d.schema_version !== 2) {
    throw new Error(`Unsupported schema version: ${String(d.schema_version)}`)
  }

  const isV1 = d.schema_version === 1
  const dev_stages = normalizeDevStages(isV1 ? d.roadmap_columns : d.dev_stages)
  const dev_channels = normalizeDevChannels(isV1 ? d.roadmap_rows : d.dev_channels)
  const task_states = normalizeTaskStates(
    isV1 ? d.kanban_columns : d.task_states,
    isV1
  )

  const rawReopen = isV1 ? d.reopen_kanban_column_id : d.reopen_task_state_id
  const project: ProjectFile = {
    schema_version: 2,
    title: typeof d.title === 'string' && d.title.trim() ? d.title : 'Untitled',
    dev_stages,
    dev_channels,
    task_states,
    categories: Array.isArray(d.categories)
      ? (d.categories as unknown[]).filter(
          (c): c is string => typeof c === 'string' && c.trim() !== ''
        )
      : ['General'],
    reopen_task_state_id: typeof rawReopen === 'string' ? rawReopen : null,
    cards: normalizeCards(isV1 ? d.tasks : d.cards, task_states, isV1)
  }
  return validateProject(project)
}

function normalizeDevStages(raw: unknown): DevStage[] {
  const items = Array.isArray(raw) ? raw.filter(isRecord) : []
  if (items.length === 0) return createEmptyProject().dev_stages
  const seen = new Set<string>()
  return items.map((c, i) => ({
    id: uniqueId(c.id, 'stage', seen),
    title: str(c.title, 'Stage'),
    description: str(c.description, ''),
    value: clamp(finite(c.value, DEFAULT_COLUMN_VALUE), 0, 100),
    order: finite(c.order, i)
  }))
}

function normalizeDevChannels(raw: unknown): DevChannel[] {
  const items = Array.isArray(raw) ? raw.filter(isRecord) : []
  if (items.length === 0) return createEmptyProject().dev_channels
  const seen = new Set<string>()
  return items.map((r, i) => ({
    id: uniqueId(r.id, 'chan', seen),
    title: str(r.title, 'Channel'),
    description: str(r.description, ''),
    hue: clamp(finite(r.hue, DEFAULT_ROW_HUE), 0, 360),
    order: finite(r.order, i)
  }))
}

const ACTIVE_TITLE_RE = /progress|doing|active|review|wip/i

function normalizeTaskStates(raw: unknown, inferActive: boolean): TaskState[] {
  const items = Array.isArray(raw) ? raw.filter(isRecord) : []
  if (items.length === 0) return createEmptyProject().task_states
  const seen = new Set<string>()
  const cols: TaskState[] = items.map((c, i) => {
    const is_complete = Boolean(c.is_complete)
    return {
      id: uniqueId(c.id, 'state', seen),
      title: str(c.title, 'State'),
      order: finite(c.order, i),
      is_active: is_complete ? false : Boolean(c.is_active),
      is_complete,
      hue: clamp(finite(c.hue, DEFAULT_KANBAN_HUE), 0, 360)
    }
  })
  if (!cols.some((c) => c.is_complete)) {
    const last = cols[cols.length - 1]
    last.is_complete = true
    last.is_active = false
  }
  if (inferActive && !cols.some((c) => c.is_active)) {
    const incomplete = cols.filter((c) => !c.is_complete)
    const matched = incomplete.filter((c) => ACTIVE_TITLE_RE.test(c.title))
    if (matched.length > 0) {
      for (const m of matched) m.is_active = true
    } else if (incomplete.length >= 2) {
      incomplete[1].is_active = true
    } else if (incomplete.length === 1) {
      incomplete[0].is_active = true
    }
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

function normalizeIdList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  for (const x of raw) {
    if (typeof x === 'string' && x.trim() && !out.includes(x)) out.push(x)
  }
  return out
}

function normalizeCards(raw: unknown, taskStates: TaskState[], fromV1: boolean): Card[] {
  const defaultStateId =
    taskStates.find((s) => !s.is_complete)?.id ?? taskStates[0]?.id ?? 'state-default'
  const items = Array.isArray(raw) ? raw.filter(isRecord) : []
  const seen = new Set<string>()
  return items.map((c, i) => {
    const card_type: CardType = fromV1
      ? 'task'
      : isCardType(c.card_type)
        ? c.card_type
        : 'task'
    const rawStage = fromV1 ? c.roadmap_column_id : (c.dev_stage_id ?? c.roadmap_column_id)
    const rawChannel = fromV1 ? c.roadmap_row_id : (c.dev_channel_id ?? c.roadmap_row_id)
    const rawState = fromV1 ? c.kanban_column_id : (c.task_state_id ?? c.kanban_column_id)
    const rawStateOrder = fromV1 ? c.kanban_order : (c.task_state_order ?? c.kanban_order)
    const rawBlockers = fromV1
      ? c.blocking_task_ids
      : (c.blocking_card_ids ?? c.blocking_task_ids)

    return {
      id: uniqueId(c.id, 'card', seen),
      card_type,
      title: str(c.title, fromV1 ? 'Untitled task' : 'Untitled card'),
      priority: isPriority(c.priority) ? c.priority : 'medium',
      due_date: strOrNull(c.due_date),
      tags: normalizeTags(c.tags),
      category: strOrNull(c.category),
      dev_stage_id: strOrNull(rawStage),
      dev_channel_id: strOrNull(rawChannel),
      task_state_id: card_type === 'task' ? (strOrNull(rawState) ?? defaultStateId) : null,
      task_state_order: finite(rawStateOrder, i),
      roadmap_order: finite(c.roadmap_order, 0),
      deck_order: finite(c.deck_order, i),
      description: str(c.description, ''),
      blocking_card_ids: normalizeIdList(rawBlockers),
      related_card_ids: normalizeIdList(c.related_card_ids),
      scratchpad: str(c.scratchpad, ''),
      created_at: str(c.created_at, now()),
      updated_at: str(c.updated_at, now())
    }
  })
}

export function validateProject(project: ProjectFile): ProjectFile {
  const completeStates = project.task_states.filter((c) => c.is_complete)
  if (completeStates.length === 0) {
    const last = project.task_states[project.task_states.length - 1]
    if (last) {
      last.is_complete = true
      last.is_active = false
    }
  } else if (completeStates.length > 1) {
    let found = false
    for (const st of project.task_states) {
      if (st.is_complete) {
        if (found) st.is_complete = false
        else found = true
      }
    }
  }
  for (const st of project.task_states) {
    if (st.is_complete) st.is_active = false
  }

  const reopenState = project.reopen_task_state_id
  if (
    reopenState &&
    !project.task_states.some((c) => c.id === reopenState && !c.is_complete)
  ) {
    project.reopen_task_state_id =
      project.task_states.find((c) => !c.is_complete)?.id ?? null
  }

  const fallbackStateId =
    project.reopen_task_state_id ??
    project.task_states.find((c) => !c.is_complete)?.id ??
    project.task_states[0]?.id ??
    null

  const byId = new Map(project.cards.map((c) => [c.id, c]))
  const stageIds = new Set(project.dev_stages.map((s) => s.id))
  const channelIds = new Set(project.dev_channels.map((c) => c.id))
  const stateIds = new Set(project.task_states.map((s) => s.id))

  for (const card of project.cards) {
    if (card.category && !project.categories.includes(card.category)) {
      project.categories.push(card.category)
    }
    if (card.dev_stage_id && !stageIds.has(card.dev_stage_id)) {
      card.dev_stage_id = null
    }
    if (card.dev_channel_id && !channelIds.has(card.dev_channel_id)) {
      card.dev_channel_id = null
    }

    if (card.card_type === 'task') {
      if (!card.task_state_id || !stateIds.has(card.task_state_id)) {
        card.task_state_id = fallbackStateId
      }
      const nextBlockers: string[] = []
      for (const bid of card.blocking_card_ids) {
        if (bid === card.id) continue
        const target = byId.get(bid)
        if (!target) continue
        if (target.card_type === 'task') {
          if (!nextBlockers.includes(bid)) nextBlockers.push(bid)
        } else if (!card.related_card_ids.includes(bid)) {
          card.related_card_ids.push(bid)
        }
      }
      card.blocking_card_ids = nextBlockers
    } else {
      card.task_state_id = null
      for (const bid of card.blocking_card_ids) {
        if (bid !== card.id && byId.has(bid) && !card.related_card_ids.includes(bid)) {
          card.related_card_ids.push(bid)
        }
      }
      card.blocking_card_ids = []
    }

    card.related_card_ids = card.related_card_ids.filter(
      (id, idx, arr) => id !== card.id && byId.has(id) && arr.indexOf(id) === idx
    )
  }

  // Symmetrize related_card_ids across all cards.
  for (const card of project.cards) {
    for (const rid of card.related_card_ids) {
      const other = byId.get(rid)
      if (other && !other.related_card_ids.includes(card.id)) {
        other.related_card_ids.push(card.id)
      }
    }
  }

  project.dev_stages.sort((a, b) => a.order - b.order)
  project.dev_channels.sort((a, b) => a.order - b.order)
  project.task_states.sort((a, b) => a.order - b.order)

  return pruneUnusedCategories(project)
}

/* ---------- Dev Stages & Dev Channels ---------- */

export function addDevStage(project: ProjectFile, title = 'New stage'): ProjectFile {
  const order = project.dev_stages.length
  return {
    ...project,
    dev_stages: [
      ...project.dev_stages,
      { id: newId('stage'), title, description: '', value: DEFAULT_COLUMN_VALUE, order }
    ]
  }
}

export function addDevChannel(project: ProjectFile, title = 'New channel'): ProjectFile {
  const order = project.dev_channels.length
  return {
    ...project,
    dev_channels: [
      ...project.dev_channels,
      { id: newId('chan'), title, description: '', hue: DEFAULT_ROW_HUE, order }
    ]
  }
}

export function updateDevStage(
  project: ProjectFile,
  stageId: string,
  patch: Partial<Pick<DevStage, 'title' | 'description' | 'value'>>
): ProjectFile {
  return {
    ...project,
    dev_stages: project.dev_stages.map((s) =>
      s.id === stageId
        ? {
            ...s,
            ...patch,
            ...(patch.value !== undefined ? { value: clamp(patch.value, 0, 100) } : {})
          }
        : s
    )
  }
}

export function updateDevChannel(
  project: ProjectFile,
  channelId: string,
  patch: Partial<Pick<DevChannel, 'title' | 'description' | 'hue'>>
): ProjectFile {
  return {
    ...project,
    dev_channels: project.dev_channels.map((c) =>
      c.id === channelId
        ? {
            ...c,
            ...patch,
            ...(patch.hue !== undefined ? { hue: clamp(patch.hue, 0, 360) } : {})
          }
        : c
    )
  }
}

export function removeDevStage(project: ProjectFile, stageId: string): ProjectFile {
  return {
    ...project,
    dev_stages: project.dev_stages.filter((s) => s.id !== stageId),
    cards: project.cards.map((c) =>
      c.dev_stage_id === stageId ? { ...c, dev_stage_id: null, updated_at: now() } : c
    )
  }
}

export function removeDevChannel(project: ProjectFile, channelId: string): ProjectFile {
  return {
    ...project,
    dev_channels: project.dev_channels.filter((c) => c.id !== channelId),
    cards: project.cards.map((c) =>
      c.dev_channel_id === channelId
        ? { ...c, dev_channel_id: null, updated_at: now() }
        : c
    )
  }
}

export function reorderDevStage(
  project: ProjectFile,
  stageId: string,
  toIndex: number
): ProjectFile {
  const stages = [...project.dev_stages]
  const fromIndex = stages.findIndex((s) => s.id === stageId)
  if (fromIndex < 0) return project
  const clamped = clamp(toIndex, 0, stages.length - 1)
  const [stage] = stages.splice(fromIndex, 1)
  stages.splice(clamped, 0, stage)
  return {
    ...project,
    dev_stages: stages.map((s, i) => ({ ...s, order: i }))
  }
}

export function reorderDevChannel(
  project: ProjectFile,
  channelId: string,
  toIndex: number
): ProjectFile {
  const channels = [...project.dev_channels]
  const fromIndex = channels.findIndex((c) => c.id === channelId)
  if (fromIndex < 0) return project
  const clamped = clamp(toIndex, 0, channels.length - 1)
  const [channel] = channels.splice(fromIndex, 1)
  channels.splice(clamped, 0, channel)
  return {
    ...project,
    dev_channels: channels.map((c, i) => ({ ...c, order: i }))
  }
}

/* ---------- Task States ---------- */

export function addTaskState(project: ProjectFile, title = 'New state'): ProjectFile {
  const order = project.task_states.length
  return {
    ...project,
    task_states: [
      ...project.task_states,
      {
        id: newId('state'),
        title,
        order,
        is_active: false,
        is_complete: false,
        hue: DEFAULT_KANBAN_HUE
      }
    ]
  }
}

export function updateTaskState(
  project: ProjectFile,
  stateId: string,
  patch: Partial<Pick<TaskState, 'title' | 'hue'>>
): ProjectFile {
  return {
    ...project,
    task_states: project.task_states.map((s) =>
      s.id === stateId
        ? {
            ...s,
            ...patch,
            ...(patch.hue !== undefined ? { hue: clamp(patch.hue, 0, 360) } : {})
          }
        : s
    )
  }
}

export function setTaskStateComplete(project: ProjectFile, stateId: string): ProjectFile {
  const nextStates = project.task_states.map((s) => ({
    ...s,
    is_complete: s.id === stateId,
    is_active: s.id === stateId ? false : s.is_active
  }))
  const reopen =
    project.reopen_task_state_id === stateId
      ? (nextStates.find((s) => !s.is_complete)?.id ?? null)
      : project.reopen_task_state_id
  return {
    ...project,
    task_states: nextStates,
    reopen_task_state_id: reopen
  }
}

export function toggleTaskStateActive(project: ProjectFile, stateId: string): ProjectFile {
  const target = project.task_states.find((s) => s.id === stateId)
  if (!target || target.is_complete) return project
  return {
    ...project,
    task_states: project.task_states.map((s) =>
      s.id === stateId ? { ...s, is_active: !s.is_active } : s
    )
  }
}

export function removeTaskState(
  project: ProjectFile,
  stateId: string,
  moveToStateId?: string
): ProjectFile {
  const state = project.task_states.find((s) => s.id === stateId)
  if (!state || state.is_complete || project.task_states.length <= 1) return project
  const tasksInState = project.cards.filter(
    (c) => c.card_type === 'task' && c.task_state_id === stateId
  )
  if (tasksInState.length > 0 && !moveToStateId) return project
  const targetId =
    moveToStateId ??
    project.task_states.find((s) => s.id !== stateId && !s.is_complete)?.id ??
    project.task_states.find((s) => s.id !== stateId)?.id
  const nextReopen =
    project.reopen_task_state_id === stateId
      ? (project.task_states.find((s) => s.id !== stateId && !s.is_complete)?.id ?? null)
      : project.reopen_task_state_id
  return {
    ...project,
    task_states: project.task_states.filter((s) => s.id !== stateId),
    reopen_task_state_id: nextReopen,
    cards: project.cards.map((c) =>
      c.card_type === 'task' && c.task_state_id === stateId
        ? { ...c, task_state_id: targetId ?? null, updated_at: now() }
        : c
    )
  }
}

export function reorderTaskState(
  project: ProjectFile,
  stateId: string,
  toIndex: number
): ProjectFile {
  const states = [...project.task_states]
  const fromIndex = states.findIndex((s) => s.id === stateId)
  if (fromIndex < 0) return project
  const clamped = clamp(toIndex, 0, states.length - 1)
  const [st] = states.splice(fromIndex, 1)
  states.splice(clamped, 0, st)
  return {
    ...project,
    task_states: states.map((s, i) => ({ ...s, order: i }))
  }
}

export function setReopenTaskState(
  project: ProjectFile,
  stateId: string | null
): ProjectFile {
  if (stateId === null) {
    return { ...project, reopen_task_state_id: null }
  }
  const st = project.task_states.find((s) => s.id === stateId)
  if (!st || st.is_complete) return project
  return { ...project, reopen_task_state_id: stateId }
}

/* ---------- Categories ---------- */

export function addCategory(project: ProjectFile, name: string): ProjectFile {
  const trimmed = name.trim()
  if (!trimmed || project.categories.includes(trimmed)) return project
  return { ...project, categories: [...project.categories, trimmed] }
}

export function getUsedCategories(project: ProjectFile): string[] {
  const set = new Set<string>()
  for (const c of project.cards) {
    const cat = c.category?.trim()
    if (cat) set.add(cat)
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

/* ---------- Cards CRUD & Type / Graph Operations ---------- */

export interface AddCardOptions {
  cardType?: CardType
  title?: string
  taskStateId?: string | null
  devChannelId?: string | null
  devStageId?: string | null
  category?: string | null
  relatedToCardId?: string | null
}

function defaultIncompleteStateId(project: ProjectFile): string | null {
  if (
    project.reopen_task_state_id &&
    project.task_states.some((s) => s.id === project.reopen_task_state_id && !s.is_complete)
  ) {
    return project.reopen_task_state_id
  }
  return (
    project.task_states.find((s) => !s.is_complete)?.id ??
    project.task_states[0]?.id ??
    null
  )
}

export function addCard(project: ProjectFile, options: AddCardOptions = {}): ProjectFile {
  const cardType = options.cardType ?? 'task'
  const defaultTitle = `New ${CARD_TYPE_LABELS[cardType].toLowerCase()}`
  const title = options.title ?? (cardType === 'task' ? 'New task' : defaultTitle)

  let taskStateId: string | null = null
  let taskStateOrder = 0
  if (cardType === 'task') {
    taskStateId =
      options.taskStateId && project.task_states.some((s) => s.id === options.taskStateId)
        ? options.taskStateId
        : defaultIncompleteStateId(project)
    if (!taskStateId) return project
    const maxOrder = Math.max(
      -1,
      ...project.cards
        .filter((c) => c.card_type === 'task' && c.task_state_id === taskStateId)
        .map((c) => c.task_state_order)
    )
    taskStateOrder = maxOrder + 1
  }

  const devChannelId =
    options.devChannelId && project.dev_channels.some((c) => c.id === options.devChannelId)
      ? options.devChannelId
      : null
  const devStageId =
    options.devStageId && project.dev_stages.some((s) => s.id === options.devStageId)
      ? options.devStageId
      : null
  const roadmapOrder =
    devChannelId && devStageId ? nextRoadmapOrderInCell(project, devChannelId, devStageId) : 0

  const maxDeckOrder = Math.max(-1, ...project.cards.map((c) => c.deck_order))
  const category = options.category?.trim() || null

  let next = project
  if (category && !next.categories.includes(category)) {
    next = addCategory(next, category)
  }

  const card: Card = {
    id: newId('card'),
    card_type: cardType,
    title,
    priority: 'medium',
    due_date: null,
    tags: [],
    category,
    dev_stage_id: devStageId,
    dev_channel_id: devChannelId,
    task_state_id: taskStateId,
    task_state_order: taskStateOrder,
    roadmap_order: roadmapOrder,
    deck_order: maxDeckOrder + 1,
    description: '',
    blocking_card_ids: [],
    related_card_ids: [],
    scratchpad: '',
    created_at: now(),
    updated_at: now()
  }

  next = { ...next, cards: [...next.cards, card] }
  if (options.relatedToCardId) {
    next = linkRelatedCards(next, card.id, options.relatedToCardId)
  }
  return next
}

export function updateCard(
  project: ProjectFile,
  cardId: string,
  patch: Partial<Omit<Card, 'id' | 'created_at' | 'card_type'>>
): ProjectFile {
  let next = { ...project }
  const normalizedCategory =
    patch.category !== undefined ? patch.category?.trim() || null : undefined
  if (normalizedCategory && !project.categories.includes(normalizedCategory)) {
    next = addCategory(next, normalizedCategory)
  }
  return pruneUnusedCategories({
    ...next,
    cards: next.cards.map((c) =>
      c.id === cardId
        ? {
            ...c,
            ...patch,
            ...(normalizedCategory !== undefined ? { category: normalizedCategory } : {}),
            updated_at: now()
          }
        : c
    )
  })
}

export function changeCardType(
  project: ProjectFile,
  cardId: string,
  nextType: CardType
): ProjectFile {
  const card = project.cards.find((c) => c.id === cardId)
  if (!card || card.card_type === nextType) return project

  const stamp = now()
  if (nextType === 'task') {
    const stateId = defaultIncompleteStateId(project)
    if (!stateId) return project
    const maxOrder = Math.max(
      -1,
      ...project.cards
        .filter((c) => c.card_type === 'task' && c.task_state_id === stateId)
        .map((c) => c.task_state_order)
    )
    return {
      ...project,
      cards: project.cards.map((c) =>
        c.id === cardId
          ? {
              ...c,
              card_type: 'task',
              task_state_id: stateId,
              task_state_order: maxOrder + 1,
              updated_at: stamp
            }
          : c
      )
    }
  }

  // Converting from 'task' (or another non-task) to a stateless card type:
  // preserve any dependency links as symmetric related_card_ids so nothing is lost.
  const extraRelated = new Set(card.related_card_ids)
  for (const bid of card.blocking_card_ids) extraRelated.add(bid)
  for (const other of project.cards) {
    if (other.id !== cardId && other.blocking_card_ids.includes(cardId)) {
      extraRelated.add(other.id)
    }
  }
  extraRelated.delete(cardId)

  return {
    ...project,
    cards: project.cards.map((c) => {
      if (c.id === cardId) {
        return {
          ...c,
          card_type: nextType,
          task_state_id: null,
          blocking_card_ids: [],
          related_card_ids: [...extraRelated],
          updated_at: stamp
        }
      }
      const blockedByTarget = c.blocking_card_ids.includes(cardId)
      const shouldRelate = extraRelated.has(c.id) && !c.related_card_ids.includes(cardId)
      if (!blockedByTarget && !shouldRelate) return c
      return {
        ...c,
        blocking_card_ids: blockedByTarget
          ? c.blocking_card_ids.filter((id) => id !== cardId)
          : c.blocking_card_ids,
        related_card_ids: shouldRelate
          ? [...c.related_card_ids, cardId]
          : c.related_card_ids,
        updated_at: stamp
      }
    })
  }
}

export function linkRelatedCards(
  project: ProjectFile,
  cardIdA: string,
  cardIdB: string
): ProjectFile {
  if (cardIdA === cardIdB) return project
  const a = project.cards.find((c) => c.id === cardIdA)
  const b = project.cards.find((c) => c.id === cardIdB)
  if (!a || !b) return project
  if (a.related_card_ids.includes(cardIdB) && b.related_card_ids.includes(cardIdA)) {
    return project
  }
  const stamp = now()
  return {
    ...project,
    cards: project.cards.map((c) => {
      if (c.id === cardIdA && !c.related_card_ids.includes(cardIdB)) {
        return { ...c, related_card_ids: [...c.related_card_ids, cardIdB], updated_at: stamp }
      }
      if (c.id === cardIdB && !c.related_card_ids.includes(cardIdA)) {
        return { ...c, related_card_ids: [...c.related_card_ids, cardIdA], updated_at: stamp }
      }
      return c
    })
  }
}

export function unlinkRelatedCards(
  project: ProjectFile,
  cardIdA: string,
  cardIdB: string
): ProjectFile {
  const a = project.cards.find((c) => c.id === cardIdA)
  const b = project.cards.find((c) => c.id === cardIdB)
  if (!a || !b) return project
  if (!a.related_card_ids.includes(cardIdB) && !b.related_card_ids.includes(cardIdA)) {
    return project
  }
  const stamp = now()
  return {
    ...project,
    cards: project.cards.map((c) => {
      if (c.id === cardIdA) {
        return {
          ...c,
          related_card_ids: c.related_card_ids.filter((id) => id !== cardIdB),
          updated_at: stamp
        }
      }
      if (c.id === cardIdB) {
        return {
          ...c,
          related_card_ids: c.related_card_ids.filter((id) => id !== cardIdA),
          updated_at: stamp
        }
      }
      return c
    })
  }
}

export function removeCard(project: ProjectFile, cardId: string): ProjectFile {
  return pruneUnusedCategories({
    ...project,
    cards: project.cards
      .filter((c) => c.id !== cardId)
      .map((c) => ({
        ...c,
        blocking_card_ids: c.blocking_card_ids.filter((id) => id !== cardId),
        related_card_ids: c.related_card_ids.filter((id) => id !== cardId)
      }))
  })
}

export function duplicateCard(
  project: ProjectFile,
  cardId: string
): { project: ProjectFile; newCardId: string | null } {
  const source = project.cards.find((c) => c.id === cardId)
  if (!source) return { project, newCardId: null }

  const stamp = now()
  let bumped = project.cards
  let taskStateOrder = source.task_state_order

  if (source.card_type === 'task' && source.task_state_id) {
    taskStateOrder = source.task_state_order + 1
    bumped = bumped.map((c) =>
      c.card_type === 'task' &&
      c.task_state_id === source.task_state_id &&
      c.task_state_order >= taskStateOrder
        ? { ...c, task_state_order: c.task_state_order + 1, updated_at: stamp }
        : c
    )
  }

  let roadmapOrder = source.roadmap_order
  if (source.dev_channel_id && source.dev_stage_id) {
    roadmapOrder = source.roadmap_order + 1
    bumped = bumped.map((c) =>
      c.dev_channel_id === source.dev_channel_id &&
      c.dev_stage_id === source.dev_stage_id &&
      c.roadmap_order >= roadmapOrder
        ? { ...c, roadmap_order: c.roadmap_order + 1, updated_at: stamp }
        : c
    )
  }

  const deckOrder = source.deck_order + 1
  bumped = bumped.map((c) =>
    c.deck_order >= deckOrder ? { ...c, deck_order: c.deck_order + 1 } : c
  )

  const copyTitle = source.title.trim() ? `${source.title} (copy)` : 'New card (copy)'
  const newCard: Card = {
    ...source,
    id: newId('card'),
    title: copyTitle,
    tags: [...source.tags],
    blocking_card_ids: [...source.blocking_card_ids],
    related_card_ids: [...source.related_card_ids],
    task_state_order: taskStateOrder,
    roadmap_order: roadmapOrder,
    deck_order: deckOrder,
    created_at: stamp,
    updated_at: stamp
  }

  // Symmetrize related_card_ids for the duplicated card.
  const relatedSet = new Set(newCard.related_card_ids)
  const finalCards = bumped.map((c) =>
    relatedSet.has(c.id) && !c.related_card_ids.includes(newCard.id)
      ? { ...c, related_card_ids: [...c.related_card_ids, newCard.id] }
      : c
  )

  return {
    project: { ...project, cards: [...finalCards, newCard] },
    newCardId: newCard.id
  }
}

/* ---------- Kanban / Task State Movement ---------- */

export function moveTaskState(
  project: ProjectFile,
  cardId: string,
  stateId: string,
  order: number
): ProjectFile {
  const card = project.cards.find((c) => c.id === cardId)
  if (!card || card.card_type !== 'task') return project
  return updateCard(project, cardId, { task_state_id: stateId, task_state_order: order })
}

export function moveTaskToStatePosition(
  project: ProjectFile,
  cardId: string,
  stateId: string,
  index: number
): ProjectFile {
  const card = project.cards.find((c) => c.id === cardId)
  if (!card || card.card_type !== 'task' || !project.task_states.some((s) => s.id === stateId)) {
    return project
  }

  const fromStateId = card.task_state_id
  const original = getTasksInState(project, stateId)
  const target = original.filter((c) => c.id !== cardId)
  const at = clamp(index, 0, target.length)

  if (fromStateId === stateId && original.findIndex((c) => c.id === cardId) === at) {
    return project
  }

  target.splice(at, 0, card)
  const orderMap = new Map(target.map((c, i) => [c.id, i]))
  const sourceMap =
    fromStateId && fromStateId !== stateId
      ? new Map(
          getTasksInState(project, fromStateId)
            .filter((c) => c.id !== cardId)
            .map((c, i) => [c.id, i])
        )
      : null
  const stamp = now()

  return {
    ...project,
    cards: project.cards.map((c) => {
      if (c.id === cardId) {
        return {
          ...c,
          task_state_id: stateId,
          task_state_order: orderMap.get(c.id) ?? 0,
          updated_at: stamp
        }
      }
      const ord = orderMap.get(c.id) ?? sourceMap?.get(c.id)
      return ord !== undefined && ord !== c.task_state_order
        ? { ...c, task_state_order: ord }
        : c
    })
  }
}

/* ---------- Roadmap (Dev Channel x Dev Stage) Placement ---------- */

export function nextRoadmapOrderInCell(
  project: ProjectFile,
  channelId: string,
  stageId: string
): number {
  const orders = getCardsInRoadmapCell(project, channelId, stageId).map((c) => c.roadmap_order)
  return orders.length === 0 ? 0 : Math.max(...orders) + 1
}

export function placeCardOnRoadmap(
  project: ProjectFile,
  cardId: string,
  channelId: string,
  stageId: string,
  category?: string | null
): ProjectFile {
  let next = project
  const card = next.cards.find((c) => c.id === cardId)
  if (!card) return project
  const resolvedCategory = category !== undefined ? category?.trim() || null : card.category
  if (resolvedCategory && !next.categories.includes(resolvedCategory)) {
    next = addCategory(next, resolvedCategory)
  }
  const sameCell = card.dev_channel_id === channelId && card.dev_stage_id === stageId
  const roadmapOrder = sameCell
    ? card.roadmap_order
    : nextRoadmapOrderInCell(next, channelId, stageId)
  return updateCard(next, cardId, {
    dev_channel_id: channelId,
    dev_stage_id: stageId,
    category: resolvedCategory,
    roadmap_order: roadmapOrder
  })
}

export function clearRoadmapPlacement(project: ProjectFile, cardId: string): ProjectFile {
  return updateCard(project, cardId, {
    dev_channel_id: null,
    dev_stage_id: null
  })
}

export function getCardsInRoadmapCell(
  project: ProjectFile,
  channelId: string,
  stageId: string
): Card[] {
  return project.cards
    .filter((c) => c.dev_channel_id === channelId && c.dev_stage_id === stageId)
    .sort((a, b) => a.roadmap_order - b.roadmap_order || a.title.localeCompare(b.title))
}

export function isCardOnRoadmap(card: Card): boolean {
  return Boolean(card.dev_channel_id && card.dev_stage_id)
}

export function getUnplacedRoadmapCards(project: ProjectFile): Card[] {
  return project.cards
    .filter((c) => !isCardOnRoadmap(c))
    .sort((a, b) => a.title.localeCompare(b.title))
}

export function reorderRoadmapCardsInCell(
  project: ProjectFile,
  channelId: string,
  stageId: string,
  category: string | null,
  activeCardId: string,
  overCardId: string
): ProjectFile {
  const cellCards = getCardsInRoadmapCell(project, channelId, stageId).filter(
    (c) => c.category === category
  )
  const oldIndex = cellCards.findIndex((c) => c.id === activeCardId)
  const newIndex = cellCards.findIndex((c) => c.id === overCardId)
  if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return project

  const reordered = [...cellCards]
  const [moved] = reordered.splice(oldIndex, 1)
  reordered.splice(newIndex, 0, moved)
  const orderMap = new Map(reordered.map((c, i) => [c.id, i]))
  const stamp = now()

  return {
    ...project,
    cards: project.cards.map((c) => {
      if (
        c.dev_channel_id === channelId &&
        c.dev_stage_id === stageId &&
        c.category === category
      ) {
        const ord = orderMap.get(c.id)
        if (ord !== undefined) {
          return { ...c, roadmap_order: ord, updated_at: stamp }
        }
      }
      return c
    })
  }
}

/* ---------- Decks Grouping & Movement ---------- */

export const UNASSIGNED_DECK_KEY = '__unassigned__'

export function getCardDeckBucketKey(card: Card, groupBy: DeckGroupBy): string {
  switch (groupBy) {
    case 'category':
      return card.category ?? UNASSIGNED_DECK_KEY
    case 'channel':
      return card.dev_channel_id ?? UNASSIGNED_DECK_KEY
    case 'stage':
      return card.dev_stage_id ?? UNASSIGNED_DECK_KEY
    case 'type':
      return card.card_type
  }
}

export function getCardsInDeckBucket(
  project: ProjectFile,
  groupBy: DeckGroupBy,
  bucketKey: string
): Card[] {
  return project.cards
    .filter((c) => getCardDeckBucketKey(c, groupBy) === bucketKey)
    .sort((a, b) => a.deck_order - b.deck_order || a.title.localeCompare(b.title))
}

export function moveCardToDeckPosition(
  project: ProjectFile,
  cardId: string,
  groupBy: DeckGroupBy,
  bucketKey: string,
  index: number
): ProjectFile {
  const existing = project.cards.find((c) => c.id === cardId)
  if (!existing) return project

  const fromBucket = getCardDeckBucketKey(existing, groupBy)
  let working = project

  if (fromBucket !== bucketKey) {
    if (groupBy === 'category') {
      const nextCat = bucketKey === UNASSIGNED_DECK_KEY ? null : bucketKey
      working = updateCard(working, cardId, { category: nextCat })
    } else if (groupBy === 'channel') {
      const nextChan = bucketKey === UNASSIGNED_DECK_KEY ? null : bucketKey
      if (nextChan && !working.dev_channels.some((c) => c.id === nextChan)) return project
      working = updateCard(working, cardId, { dev_channel_id: nextChan })
    } else if (groupBy === 'stage') {
      const nextStage = bucketKey === UNASSIGNED_DECK_KEY ? null : bucketKey
      if (nextStage && !working.dev_stages.some((s) => s.id === nextStage)) return project
      working = updateCard(working, cardId, { dev_stage_id: nextStage })
    } else if (groupBy === 'type') {
      if (!isCardType(bucketKey)) return project
      working = changeCardType(working, cardId, bucketKey)
    }
  }

  const card = working.cards.find((c) => c.id === cardId)!
  const original = getCardsInDeckBucket(working, groupBy, bucketKey)
  const target = original.filter((c) => c.id !== cardId)
  const at = clamp(index, 0, target.length)

  if (
    working === project &&
    fromBucket === bucketKey &&
    original.findIndex((c) => c.id === cardId) === at
  ) {
    return project
  }

  target.splice(at, 0, card)
  const orderMap = new Map(target.map((c, i) => [c.id, i]))
  const stamp = now()

  return {
    ...working,
    cards: working.cards.map((c) => {
      const ord = orderMap.get(c.id)
      if (ord === undefined) return c
      if (c.id === cardId) return { ...c, deck_order: ord, updated_at: stamp }
      return ord !== c.deck_order ? { ...c, deck_order: ord } : c
    })
  }
}

/* ---------- Completion, Blockers, Rollups & Sequence ---------- */

export function getCardsInDevStage(project: ProjectFile, stageId: string): Card[] {
  return project.cards.filter((c) => c.dev_stage_id === stageId)
}

export function isDevStageComplete(project: ProjectFile, stageId: string): boolean {
  const tasks = getCardsInDevStage(project, stageId).filter((c) => c.card_type === 'task')
  if (tasks.length === 0) return false
  return tasks.every((t) => isCardComplete(project, t))
}

export function getTasksInState(project: ProjectFile, stateId: string): Card[] {
  return project.cards
    .filter((c) => c.card_type === 'task' && c.task_state_id === stateId)
    .sort((a, b) => a.task_state_order - b.task_state_order)
}

export function isCardComplete(project: ProjectFile, card: Card): boolean {
  if (card.card_type !== 'task' || !card.task_state_id) return false
  const st = project.task_states.find((s) => s.id === card.task_state_id)
  return st?.is_complete ?? false
}

export function completeTaskCard(
  project: ProjectFile,
  cardId: string
): { project: ProjectFile; blockers: Card[] } {
  const card = project.cards.find((c) => c.id === cardId)
  if (!card || card.card_type !== 'task') return { project, blockers: [] }
  const blockers = getIncompleteBlockers(project, cardId)
  if (blockers.length > 0) return { project, blockers }
  const completeState = project.task_states.find((s) => s.is_complete)
  if (!completeState) return { project, blockers: [] }
  const maxOrder = Math.max(
    -1,
    ...project.cards
      .filter((c) => c.card_type === 'task' && c.task_state_id === completeState.id)
      .map((c) => c.task_state_order)
  )
  return {
    project: moveTaskState(project, cardId, completeState.id, maxOrder + 1),
    blockers: []
  }
}

export function uncompleteTaskCard(project: ProjectFile, cardId: string): ProjectFile {
  const card = project.cards.find((c) => c.id === cardId)
  if (!card || card.card_type !== 'task') return project
  const targetId = defaultIncompleteStateId(project)
  if (!targetId) return project
  const maxOrder = Math.max(
    -1,
    ...project.cards
      .filter((c) => c.card_type === 'task' && c.task_state_id === targetId)
      .map((c) => c.task_state_order)
  )
  return moveTaskState(project, cardId, targetId, maxOrder + 1)
}

export function getIncompleteBlockers(project: ProjectFile, cardId: string): Card[] {
  const card = project.cards.find((c) => c.id === cardId)
  if (!card || card.card_type !== 'task') return []
  const completeIds = new Set(
    project.task_states.filter((s) => s.is_complete).map((s) => s.id)
  )
  return card.blocking_card_ids
    .map((id) => project.cards.find((c) => c.id === id))
    .filter(
      (c): c is Card =>
        !!c && c.card_type === 'task' && (!c.task_state_id || !completeIds.has(c.task_state_id))
    )
}

export interface BlockingCardRef {
  id: string
  title: string
  complete: boolean
}

export function getBlockingCardRefs(project: ProjectFile, cardId: string): BlockingCardRef[] {
  const card = project.cards.find((c) => c.id === cardId)
  if (!card) return []
  return card.blocking_card_ids
    .map((id) => project.cards.find((c) => c.id === id))
    .filter((c): c is Card => !!c)
    .map((c) => ({
      id: c.id,
      title: c.title,
      complete: isCardComplete(project, c)
    }))
}

/** Incomplete Task cards that list `cardId` in their blocking_card_ids. */
export function getDownstreamBlockedTasks(project: ProjectFile, cardId: string): Card[] {
  return project.cards.filter(
    (c) =>
      c.card_type === 'task' &&
      !isCardComplete(project, c) &&
      c.blocking_card_ids.includes(cardId)
  )
}

export function getRelatedCards(project: ProjectFile, cardId: string): Card[] {
  const card = project.cards.find((c) => c.id === cardId)
  if (!card) return []
  const byId = new Map(project.cards.map((c) => [c.id, c]))
  return card.related_card_ids
    .map((id) => byId.get(id))
    .filter((c): c is Card => !!c)
}

/** Completion rollup of related Task cards (useful on Feature Maps and Asset Trackers). */
export function getRelatedTaskRollup(
  project: ProjectFile,
  cardId: string
): { complete: number; total: number } | null {
  const relatedTasks = getRelatedCards(project, cardId).filter((c) => c.card_type === 'task')
  if (relatedTasks.length === 0) return null
  const complete = relatedTasks.filter((t) => isCardComplete(project, t)).length
  return { complete, total: relatedTasks.length }
}

export function getDevLocationLabel(project: ProjectFile, card: Card): string | null {
  const channel = card.dev_channel_id
    ? project.dev_channels.find((c) => c.id === card.dev_channel_id)
    : undefined
  const stage = card.dev_stage_id
    ? project.dev_stages.find((s) => s.id === card.dev_stage_id)
    : undefined
  if (channel && stage) return `${channel.title} · ${stage.title}`
  if (channel) return channel.title
  if (stage) return stage.title
  return null
}

export function getTaskStateForCard(project: ProjectFile, card: Card): TaskState | undefined {
  if (card.card_type !== 'task' || !card.task_state_id) return undefined
  return project.task_states.find((s) => s.id === card.task_state_id)
}

export function groupCardsByCategory(cards: Card[]): Map<string | null, Card[]> {
  const map = new Map<string | null, Card[]>()
  for (const card of cards) {
    const key = card.category
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(card)
  }
  return map
}

export type DueDateStatus = 'overdue' | 'due-soon' | 'normal'

const DUE_SOON_DAYS = 3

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

export function countTasksInState(project: ProjectFile, stateId: string): number {
  return project.cards.filter((c) => c.card_type === 'task' && c.task_state_id === stateId)
    .length
}

export function countCardsInDevChannel(project: ProjectFile, channelId: string): number {
  return project.cards.filter((c) => c.dev_channel_id === channelId).length
}

export function getTaskStateProgress(
  project: ProjectFile,
  stateId: string
): { total: number; complete: number } {
  const tasks = getTasksInState(project, stateId)
  const complete = tasks.filter((t) => isCardComplete(project, t)).length
  return { total: tasks.length, complete }
}

export function getDevStageProgress(
  project: ProjectFile,
  stageId: string
): { total: number; complete: number; cardCount: number } {
  const stageCards = getCardsInDevStage(project, stageId)
  const tasks = stageCards.filter((c) => c.card_type === 'task')
  const complete = tasks.filter((t) => isCardComplete(project, t)).length
  return { total: tasks.length, complete, cardCount: stageCards.length }
}

export function getBlockersForMove(
  project: ProjectFile,
  cardId: string,
  stateId: string
): Card[] {
  const card = project.cards.find((c) => c.id === cardId)
  const state = project.task_states.find((s) => s.id === stateId)
  if (!card || card.card_type !== 'task' || !state?.is_complete || card.task_state_id === stateId) {
    return []
  }
  return getIncompleteBlockers(project, cardId)
}

export function wouldCreateBlockerCycle(
  project: ProjectFile,
  cardId: string,
  blockerId: string
): boolean {
  if (cardId === blockerId) return true
  const byId = new Map(project.cards.map((c) => [c.id, c]))
  const seen = new Set<string>()
  const stack = [blockerId]
  while (stack.length > 0) {
    const id = stack.pop()!
    if (id === cardId) return true
    if (seen.has(id)) continue
    seen.add(id)
    for (const next of byId.get(id)?.blocking_card_ids ?? []) stack.push(next)
  }
  return false
}

/* ---------- Sequence View Ranking ---------- */

export interface SequenceFilters {
  devChannelId?: string | null
  devStageId?: string | null
  category?: string | null
  priorities?: CardPriority[]
  tagQuery?: string
}

export interface SequenceEntry {
  card: Card
  state: TaskState
  incompleteBlockers: Card[]
  unblocksCount: number
}

export interface SequenceTiers {
  active: SequenceEntry[]
  ready: SequenceEntry[]
  blocked: SequenceEntry[]
}

const PRIORITY_RANK: Record<CardPriority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3
}

function matchesSequenceFilters(card: Card, filters?: SequenceFilters): boolean {
  if (!filters) return true
  if (filters.devChannelId && card.dev_channel_id !== filters.devChannelId) return false
  if (filters.devStageId && card.dev_stage_id !== filters.devStageId) return false
  if (filters.category && card.category !== filters.category) return false
  if (
    filters.priorities &&
    filters.priorities.length > 0 &&
    !filters.priorities.includes(card.priority)
  ) {
    return false
  }
  const q = filters.tagQuery?.trim().toLowerCase()
  if (q) {
    const matchesTag = card.tags.some((t) => t.toLowerCase().includes(q))
    const matchesTitle = card.title.toLowerCase().includes(q)
    if (!matchesTag && !matchesTitle) return false
  }
  return true
}

function compareSequenceEntries(a: SequenceEntry, b: SequenceEntry): number {
  if (a.state.order !== b.state.order) return a.state.order - b.state.order
  const pa = PRIORITY_RANK[a.card.priority]
  const pb = PRIORITY_RANK[b.card.priority]
  if (pa !== pb) return pa - pb
  if (a.unblocksCount !== b.unblocksCount) return b.unblocksCount - a.unblocksCount
  if (a.card.due_date !== b.card.due_date) {
    if (!a.card.due_date) return 1
    if (!b.card.due_date) return -1
    return a.card.due_date.localeCompare(b.card.due_date)
  }
  if (a.card.task_state_order !== b.card.task_state_order) {
    return a.card.task_state_order - b.card.task_state_order
  }
  return a.card.title.localeCompare(b.card.title)
}

export function getSequenceTiers(
  project: ProjectFile,
  filters?: SequenceFilters
): SequenceTiers {
  const stateById = new Map(project.task_states.map((s) => [s.id, s]))

  // Count how many incomplete task cards each card directly blocks.
  const unblockCounts = new Map<string, number>()
  for (const c of project.cards) {
    if (c.card_type !== 'task' || isCardComplete(project, c)) continue
    for (const bid of c.blocking_card_ids) {
      unblockCounts.set(bid, (unblockCounts.get(bid) ?? 0) + 1)
    }
  }

  const active: SequenceEntry[] = []
  const ready: SequenceEntry[] = []
  const blocked: SequenceEntry[] = []

  for (const card of project.cards) {
    if (card.card_type !== 'task' || !card.task_state_id) continue
    const state = stateById.get(card.task_state_id)
    if (!state || state.is_complete) continue
    if (!matchesSequenceFilters(card, filters)) continue

    const incompleteBlockers = getIncompleteBlockers(project, card.id)
    const entry: SequenceEntry = {
      card,
      state,
      incompleteBlockers,
      unblocksCount: unblockCounts.get(card.id) ?? 0
    }

    if (incompleteBlockers.length > 0) {
      blocked.push(entry)
    } else if (state.is_active) {
      active.push(entry)
    } else {
      ready.push(entry)
    }
  }

  active.sort(compareSequenceEntries)
  ready.sort(compareSequenceEntries)
  blocked.sort((a, b) => {
    const pa = PRIORITY_RANK[a.card.priority]
    const pb = PRIORITY_RANK[b.card.priority]
    if (pa !== pb) return pa - pb
    if (a.incompleteBlockers.length !== b.incompleteBlockers.length) {
      return a.incompleteBlockers.length - b.incompleteBlockers.length
    }
    return compareSequenceEntries(a, b)
  })

  return { active, ready, blocked }
}
