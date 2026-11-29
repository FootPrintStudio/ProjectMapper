import type { ActiveTab } from '../../shared/schema'

export type NavHighlight =
  | { kind: 'roadmap-cell'; channelId: string; stageId: string }
  | { kind: 'kanban-column'; stateId: string }
  | { kind: 'deck-bucket'; bucketKey: string }
  | null

export function roadmapCellDomId(channelId: string, stageId: string): string {
  return `roadmap-cell-${channelId}-${stageId}`
}

export function kanbanColumnDomId(stateId: string): string {
  return `kanban-col-${stateId}`
}

export function deckBucketDomId(bucketKey: string): string {
  return `deck-bucket-${encodeURIComponent(bucketKey)}`
}

export function cardDomId(surface: string, cardId: string): string {
  return `card-dom-${surface}-${cardId}`
}

export function navMatchesTab(highlight: NavHighlight, tab: ActiveTab): boolean {
  if (!highlight) return false
  if (highlight.kind === 'roadmap-cell') return tab === 'roadmap'
  if (highlight.kind === 'kanban-column') return tab === 'kanban'
  if (highlight.kind === 'deck-bucket') return tab === 'decks'
  return false
}
