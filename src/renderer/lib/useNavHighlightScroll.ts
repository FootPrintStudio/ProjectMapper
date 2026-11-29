import { useEffect } from 'react'
import { useProjectStore } from '../store/projectStore'
import { deckBucketDomId, kanbanColumnDomId, roadmapCellDomId } from './navigation'

function useFlashElement(domId: string | null) {
  const clearNavHighlight = useProjectStore((s) => s.clearNavHighlight)

  useEffect(() => {
    if (!domId) return

    let cleanupFlash: (() => void) | undefined

    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(domId)
      if (!el) {
        clearNavHighlight()
        return
      }
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' })
      el.classList.add('nav-flash')
      const timer = window.setTimeout(() => {
        el.classList.remove('nav-flash')
        clearNavHighlight()
      }, 1200)
      cleanupFlash = () => {
        window.clearTimeout(timer)
        el.classList.remove('nav-flash')
      }
    })

    return () => {
      cancelAnimationFrame(frame)
      cleanupFlash?.()
    }
  }, [domId, clearNavHighlight])
}

export function useRoadmapNavHighlightScroll(
  target: { channelId: string; stageId: string } | null
) {
  useFlashElement(target ? roadmapCellDomId(target.channelId, target.stageId) : null)
}

export function useKanbanNavHighlightScroll(target: { stateId: string } | null) {
  useFlashElement(target ? kanbanColumnDomId(target.stateId) : null)
}

export function useDeckNavHighlightScroll(target: { bucketKey: string } | null) {
  useFlashElement(target ? deckBucketDomId(target.bucketKey) : null)
}
