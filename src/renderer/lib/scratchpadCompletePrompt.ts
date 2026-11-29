import { completeTaskCard, isCardComplete } from '../../shared/projectModel'
import { requestConfirm } from '../store/confirmStore'
import { useProjectStore } from '../store/projectStore'
import { isScratchpadChecklistFullyChecked } from './taskLists'
import { readBoolPref, SCRATCHPAD_COMPLETE_PROMPT_KEY } from './scratchpadPreferences'

export async function maybePromptCompleteFromChecklist(
  cardId: string,
  markdown: string
): Promise<void> {
  if (!readBoolPref(SCRATCHPAD_COMPLETE_PROMPT_KEY, true)) return

  const store = useProjectStore.getState()
  const card = store.project.cards.find((c) => c.id === cardId)
  if (!card || card.card_type !== 'task' || isCardComplete(store.project, card)) return
  if (!isScratchpadChecklistFullyChecked(markdown)) return

  const ok = await requestConfirm('All checklist items are done. Mark this task complete?')
  if (!ok) return

  const result = completeTaskCard(useProjectStore.getState().project, cardId)
  if (result.blockers.length > 0) {
    store.setBlockerWarning(
      `Blocked by: ${result.blockers.map((t) => t.title).join(', ')}`
    )
    return
  }
  useProjectStore.setState({ project: result.project, dirty: true })
}
