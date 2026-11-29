import type { CardSurface } from './types'

export function kanbanCardDragId(cardId: string): string {
  return `kanban-card-${cardId}`
}

export function roadmapCardDragId(cardId: string): string {
  return `roadmap-card-${cardId}`
}

export function deckCardDragId(cardId: string): string {
  return `decks-card-${cardId}`
}

export function sequenceCardDragId(cardId: string): string {
  return `sequence-card-${cardId}`
}

export function unplacedCardDragId(tab: 'kanban' | 'roadmap', cardId: string): string {
  return `unplaced-${tab}-card-${cardId}`
}

export function cardDragIdForSurface(
  surface: CardSurface,
  cardId: string,
  scopeKey?: string
): string {
  switch (surface) {
    case 'roadmap':
      return roadmapCardDragId(cardId)
    case 'decks':
      return deckCardDragId(cardId)
    case 'sequence':
      return sequenceCardDragId(cardId)
    case 'unplaced-kanban':
      return unplacedCardDragId('kanban', cardId)
    case 'unplaced-roadmap':
      return unplacedCardDragId('roadmap', cardId)
    case 'relation':
      return `relation-${scopeKey ?? 'ctx'}-card-${cardId}`
    default:
      return kanbanCardDragId(cardId)
  }
}

export function cardIdFromDragId(id: string | number): string | null {
  const s = String(id)
  const rel = s.match(/^relation-[^-]+-card-(.+)$/)
  if (rel) return rel[1]
  const prefixed = s.match(/^(?:unplaced-)?(?:kanban|roadmap|decks|sequence)-card-(.+)$/)
  if (prefixed) return prefixed[1]
  const legacy = s.match(/^(?:unplaced-)?(?:kanban|roadmap)-task-(.+)$/)
  if (legacy) return legacy[1]
  if (s.startsWith('card-')) return s.slice(5)
  return null
}
