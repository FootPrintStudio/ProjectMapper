import type { ActiveTab } from '../../shared/schema'
import { useProjectStore } from '../store/projectStore'

/**
 * Both tabs stay mounted (to preserve scroll/layout), so hidden tabs must opt out of
 * drag-and-drop or their invisible droppables swallow drops meant for the visible tab.
 */
export function useTabActive(tab: ActiveTab): boolean {
  return useProjectStore((s) => s.activeTab === tab)
}
