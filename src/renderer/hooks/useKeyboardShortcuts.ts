import { useEffect } from 'react'
import { useConfirmStore, requestConfirm } from '../store/confirmStore'
import { useProjectStore } from '../store/projectStore'
import { useSearchStore } from '../store/searchStore'

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (target.closest('.cm-editor')) return true
  return false
}

function isModKey(e: KeyboardEvent): boolean {
  return e.metaKey || e.ctrlKey
}

export function useKeyboardShortcuts(): void {
  const setActiveTab = useProjectStore((s) => s.setActiveTab)
  const selectedTaskId = useProjectStore((s) => s.selectedTaskId)
  const selectTask = useProjectStore((s) => s.selectTask)
  const removeTask = useProjectStore((s) => s.removeTask)
  const undo = useProjectStore((s) => s.undo)
  const openSearch = useSearchStore((s) => s.openSearch)
  const closeSearch = useSearchStore((s) => s.closeSearch)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (useConfirmStore.getState().open) return

      const mod = isModKey(e)
      const typing = isTypingTarget(e.target)

      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (useSearchStore.getState().open) useSearchStore.getState().closeSearch()
        else openSearch()
        return
      }

      if (useSearchStore.getState().open && e.key === 'Escape') {
        e.preventDefault()
        closeSearch()
        return
      }

      if (useSearchStore.getState().open) return

      if (mod && e.key === '1') {
        e.preventDefault()
        setActiveTab('roadmap')
        return
      }

      if (mod && e.key === '2') {
        e.preventDefault()
        setActiveTab('kanban')
        return
      }

      if (mod && e.key.toLowerCase() === 'z' && !typing) {
        e.preventDefault()
        undo()
        return
      }

      if (e.key === 'Escape' && !typing && selectedTaskId) {
        e.preventDefault()
        selectTask(null)
        return
      }

      if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        !typing &&
        !mod &&
        !e.altKey &&
        selectedTaskId
      ) {
        e.preventDefault()
        void requestConfirm('Delete this task?').then((ok) => {
          if (ok) removeTask(selectedTaskId)
        })
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    setActiveTab,
    selectedTaskId,
    selectTask,
    removeTask,
    undo,
    openSearch,
    closeSearch
  ])
}
