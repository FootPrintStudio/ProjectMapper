import { CARD_TYPE_LABELS, type Card, type ProjectFile } from '../../shared/schema'
import { getDevLocationLabel } from '../../shared/projectModel'

export function filterCardsForSearch(project: ProjectFile, query: string): Card[] {
  const q = query.trim().toLowerCase()
  if (!q) return project.cards
  return project.cards.filter((c) => {
    if (c.title.toLowerCase().includes(q)) return true
    if (CARD_TYPE_LABELS[c.card_type].toLowerCase().includes(q)) return true
    if (c.tags.some((tag) => tag.toLowerCase().includes(q))) return true
    if (c.category?.toLowerCase().includes(q)) return true
    const loc = getDevLocationLabel(project, c)
    if (loc?.toLowerCase().includes(q)) return true
    return false
  })
}
