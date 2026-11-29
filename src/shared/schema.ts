export type CardPriority = 'low' | 'medium' | 'high' | 'critical'
export type TaskPriority = CardPriority

export type CardType = 'task' | 'asset' | 'design' | 'feature'

export const CARD_TYPES: readonly CardType[] = ['task', 'asset', 'design', 'feature'] as const

export const CARD_TYPE_LABELS: Record<CardType, string> = {
  task: 'Task',
  asset: 'Asset Tracker',
  design: 'Design Block',
  feature: 'Feature Map'
}

export const CARD_TYPE_SHORT_LABELS: Record<CardType, string> = {
  task: 'Task',
  asset: 'Asset',
  design: 'Design',
  feature: 'Feature'
}

/** Distinct hues used for Card Type headers/decks. */
export const CARD_TYPE_HUES: Record<CardType, number> = {
  task: 210,
  asset: 34,
  design: 278,
  feature: 156
}

export interface DevStage {
  id: string
  title: string
  description?: string
  /** Grayscale lightness 0–100. */
  value: number
  order: number
}

export interface DevChannel {
  id: string
  title: string
  description?: string
  /** Hue 0–360. */
  hue: number
  order: number
}

export interface TaskState {
  id: string
  title: string
  order: number
  /** Feeds the Active Now tier in Sequence view (always false when is_complete is true). */
  is_active: boolean
  is_complete: boolean
  /** Hue 0–360 for column tint. */
  hue: number
}

export interface Card {
  id: string
  card_type: CardType
  title: string
  priority: CardPriority
  due_date: string | null
  tags: string[]
  category: string | null
  dev_stage_id: string | null
  dev_channel_id: string | null
  /** Non-null iff card_type === 'task'. */
  task_state_id: string | null
  task_state_order: number
  /** Order within a roadmap grid cell (lower first). */
  roadmap_order: number
  /** Order within a Deck container (lower first). */
  deck_order: number
  description: string
  /** Upstream Task cards that must complete before this Task card can complete. */
  blocking_card_ids: string[]
  /** Symmetric reference links across any Card types (Assets, Design Blocks, Feature Maps, Tasks). */
  related_card_ids: string[]
  scratchpad: string
  created_at: string
  updated_at: string
}

export interface ProjectFile {
  schema_version: 2
  title: string
  dev_stages: DevStage[]
  dev_channels: DevChannel[]
  task_states: TaskState[]
  categories: string[]
  /** Task State used when a completed Task card is reopened. */
  reopen_task_state_id: string | null
  cards: Card[]
}

export type DeckGroupBy = 'category' | 'channel' | 'stage' | 'type'

export type ActiveTab = 'roadmap' | 'kanban' | 'decks' | 'sequence' | 'card'
