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
  const selectedCardId = useProjectStore((s) => s.selectedCardId)
  const selectCard = useProjectStore((s) => s.selectCard)
  const removeCard = useProjectStore((s) => s.removeCard)
  const addCard = useProjectStore((s) => s.addCard)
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
      if (mod && e.key === '3') {
        e.preventDefault()
        setActiveTab('decks')
        return
      }
      if (mod && e.key === '4') {
        e.preventDefault()
        setActiveTab('sequence')
        return
      }
      if (mod && e.key === '5') {
        e.preventDefault()
        setActiveTab('card')
        return
      }

      if (mod && e.key.toLowerCase() === 't' && !typing) {
        e.preventDefault()
        addCard({ cardType: 'task' })
        return
      }

      if (mod && e.key.toLowerCase() === 'z' && !typing) {
        e.preventDefault()
        void undo()
        return
      }

      if (e.key === 'Escape' && !typing && selectedCardId) {
        e.preventDefault()
        selectCard(null)
        return
      }

      if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        !typing &&
        !mod &&
        !e.altKey &&
        selectedCardId
      ) {
        e.preventDefault()
        void requestConfirm('Delete this card?').then((ok) => {
          if (ok) removeCard(selectedCardId)
        })
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    setActiveTab,
    selectedCardId,
    selectCard,
    removeCard,
    addCard,
    undo,
    openSearch,
    closeSearch
  ])
}
