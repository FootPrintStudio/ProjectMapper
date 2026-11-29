import type { ActiveTab, DeckGroupBy } from '../../shared/schema'

export type DragKind = 'card' | 'dev-channel' | 'dev-stage' | 'task-state'

/** Which UI surface a card is rendered on (gives every mounted instance a unique dnd id). */
export type CardSurface =
  | 'kanban'
  | 'roadmap'
  | 'unplaced-kanban'
  | 'unplaced-roadmap'
  | 'decks'
  | 'sequence'
  | 'relation'

export interface CardDragData {
  kind: 'card'
  cardId: string
  /** The tab the card lives on. Drops are honoured while that tab is active. */
  source: ActiveTab
  surface: CardSurface
  deckBucketKey?: string
  sequenceTier?: 'active' | 'ready' | 'blocked'
}

export interface DevChannelDragData {
  kind: 'dev-channel'
  channelId: string
}

export interface DevStageDragData {
  kind: 'dev-stage'
  stageId: string
}

export interface TaskStateDragData {
  kind: 'task-state'
  stateId: string
}

export type DragData =
  | CardDragData
  | DevChannelDragData
  | DevStageDragData
  | TaskStateDragData

export interface KanbanDropData {
  kind: 'kanban-drop'
  stateId: string
  tab: 'kanban'
}

export interface RoadmapCellDropData {
  kind: 'roadmap-cell'
  channelId: string
  stageId: string
  tab: 'roadmap'
}

export interface UnplacedZoneDropData {
  kind: 'unplaced-zone'
  tab: ActiveTab
}

export interface DeckDropData {
  kind: 'deck-drop'
  groupBy: DeckGroupBy
  bucketKey: string
  tab: 'decks'
}

export interface SequenceTierDropData {
  kind: 'sequence-tier'
  tier: 'active' | 'ready'
  tab: 'sequence'
}

export interface RelatedDropData {
  kind: 'related-drop'
  targetCardId: string
}

export interface BlockerDropData {
  kind: 'blocker-drop'
  targetCardId: string
}

export interface ScratchpadDropData {
  kind: 'scratchpad-drop'
  targetCardId: string
}

export type OverData =
  | DragData
  | KanbanDropData
  | RoadmapCellDropData
  | UnplacedZoneDropData
  | DeckDropData
  | SequenceTierDropData
  | RelatedDropData
  | BlockerDropData
  | ScratchpadDropData

export function isCardDrag(d: DragData): d is CardDragData {
  return d.kind === 'card'
}
