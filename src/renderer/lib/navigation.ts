import type { ActiveTab } from '../../shared/schema'

export type NavHighlight =
  | { kind: 'roadmap-cell'; rowId: string; colId: string }
  | { kind: 'kanban-column'; columnId: string }
  | null

export function roadmapCellDomId(rowId: string, colId: string): string {
  return `roadmap-cell-${rowId}-${colId}`
}

export function kanbanColumnDomId(columnId: string): string {
  return `kanban-col-${columnId}`
}

export function navMatchesTab(highlight: NavHighlight, tab: ActiveTab): boolean {
  if (!highlight) return false
  if (highlight.kind === 'roadmap-cell') return tab === 'roadmap'
  return tab === 'kanban'
}
