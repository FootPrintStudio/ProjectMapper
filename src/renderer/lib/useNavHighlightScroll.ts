import { useEffect } from 'react'
import { useProjectStore } from '../store/projectStore'
import { kanbanColumnDomId, roadmapCellDomId } from './navigation'

export function useRoadmapNavHighlightScroll(
  target: { rowId: string; colId: string } | null
) {
  const clearNavHighlight = useProjectStore((s) => s.clearNavHighlight)

  useEffect(() => {
    if (!target) return

    let cleanupFlash: (() => void) | undefined

    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(roadmapCellDomId(target.rowId, target.colId))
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
  }, [target, clearNavHighlight])
}

export function useKanbanNavHighlightScroll(
  target: { columnId: string } | null
) {
  const clearNavHighlight = useProjectStore((s) => s.clearNavHighlight)

  useEffect(() => {
    if (!target) return

    let cleanupFlash: (() => void) | undefined

    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(kanbanColumnDomId(target.columnId))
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
  }, [target, clearNavHighlight])
}
