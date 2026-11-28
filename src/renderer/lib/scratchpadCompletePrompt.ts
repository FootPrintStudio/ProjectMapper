import { completeTask, isTaskComplete } from '../../shared/projectModel'
import { requestConfirm } from '../store/confirmStore'
import { useProjectStore } from '../store/projectStore'
import { isScratchpadChecklistFullyChecked } from './taskLists'
import { readBoolPref, SCRATCHPAD_COMPLETE_PROMPT_KEY } from './scratchpadPreferences'

export async function maybePromptCompleteFromChecklist(
  taskId: string,
  markdown: string
): Promise<void> {
  if (!readBoolPref(SCRATCHPAD_COMPLETE_PROMPT_KEY, true)) return

  const store = useProjectStore.getState()
  const task = store.project.tasks.find((t) => t.id === taskId)
  if (!task || isTaskComplete(store.project, task)) return
  if (!isScratchpadChecklistFullyChecked(markdown)) return

  const ok = await requestConfirm('All checklist items are done. Mark this task complete?')
  if (!ok) return

  const result = completeTask(useProjectStore.getState().project, taskId)
  if (result.blockers.length > 0) {
    store.setBlockerWarning(
      `Blocked by: ${result.blockers.map((t) => t.title).join(', ')}`
    )
    return
  }
  useProjectStore.setState({ project: result.project, dirty: true })
}
