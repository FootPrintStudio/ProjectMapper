import { useEffect, useRef } from 'react'
import { CARD_TYPE_SHORT_LABELS } from '../../../shared/schema'
import { getTaskStateForCard, isCardComplete } from '../../../shared/projectModel'
import { renderMarkdown } from '../../lib/markdown'
import {
  getScratchpadChecklistProgress,
  getScratchpadSubtrackers,
  toggleTaskAtLine,
  wireTaskCheckboxes
} from '../../lib/taskLists'
import { useProjectStore } from '../../store/projectStore'

interface ScratchpadPreviewProps {
  markdown: string
  onMarkdownChange: (markdown: string) => void
  scope?: 'panel' | 'page'
}

export function ScratchpadPreview({
  markdown,
  onMarkdownChange,
  scope = 'panel'
}: ScratchpadPreviewProps) {
  const ref = useRef<HTMLDivElement>(null)
  const project = useProjectStore((s) => s.project)
  const selectCard = useProjectStore((s) => s.selectCard)
  const openCardPage = useProjectStore((s) => s.openCardPage)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    el.innerHTML = renderMarkdown(markdown)
    wireTaskCheckboxes(
      el,
      () => markdown,
      (lineIndex, checked) => {
        const next = toggleTaskAtLine(markdown, lineIndex, checked)
        if (next !== markdown) onMarkdownChange(next)
      }
    )

    // Inject inline subtracker progress meters onto headings that contain checklists.
    const subtrackers = getScratchpadSubtrackers(markdown)
    if (subtrackers.length > 0) {
      const headingEls = el.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6')
      for (const sub of subtrackers) {
        if (sub.headingOrdinal === null) continue
        const targetHeading = headingEls[sub.headingOrdinal]
        if (!targetHeading) continue
        const pct = Math.round((sub.done / sub.total) * 100)
        const meter = document.createElement('span')
        meter.className = `subtracker-inline ${sub.done === sub.total ? 'subtracker-inline--done' : ''}`
        const track = document.createElement('span')
        track.className = 'subtracker-inline__bar'
        const fill = document.createElement('span')
        fill.className = 'subtracker-inline__fill'
        fill.style.width = `${pct}%`
        track.appendChild(fill)
        const label = document.createElement('span')
        label.className = 'subtracker-inline__text'
        label.textContent = `${sub.done}/${sub.total}`
        meter.appendChild(track)
        meter.appendChild(label)
        targetHeading.classList.add('heading-with-subtracker')
        targetHeading.appendChild(meter)
      }
    }

    // Hydrate internal pm-card://<cardId> links into rich interactive Card chips.
    const anchors = el.querySelectorAll<HTMLAnchorElement>('a[href^="pm-card://"]')
    anchors.forEach((a) => {
      const rawHref = a.getAttribute('href') ?? ''
      const refId = rawHref.replace(/^pm-card:\/\//i, '').trim()
      const target = project.cards.find((c) => c.id === refId)
      a.classList.add('pm-card-embed')

      if (!target) {
        a.classList.add('pm-card-embed--missing')
        a.title = 'Referenced card no longer exists'
        a.addEventListener('click', (e) => {
          e.preventDefault()
          e.stopPropagation()
        })
        return
      }

      a.dataset.cardType = target.card_type
      const complete = isCardComplete(project, target)
      if (complete) a.classList.add('pm-card-embed--complete')

      const state = getTaskStateForCard(project, target)
      const check = getScratchpadChecklistProgress(target.scratchpad)
      const statusText = state
        ? state.title
        : check
          ? `${check.done}/${check.total}`
          : null

      a.textContent = ''
      const badge = document.createElement('span')
      badge.className = 'pm-card-embed__type'
      badge.textContent = CARD_TYPE_SHORT_LABELS[target.card_type]
      a.appendChild(badge)

      const titleSpan = document.createElement('span')
      titleSpan.className = 'pm-card-embed__title'
      titleSpan.textContent = target.title
      a.appendChild(titleSpan)

      if (statusText) {
        const meta = document.createElement('span')
        meta.className = 'pm-card-embed__status'
        meta.textContent = statusText
        a.appendChild(meta)
      }

      a.title =
        scope === 'page'
          ? 'Click to open Card Page · Alt+Click to inspect in Side Panel'
          : 'Click to inspect · Ctrl+Click to open Card Page'

      a.addEventListener('click', (e) => {
        e.preventDefault()
        e.stopPropagation()
        if (scope === 'page') {
          if (e.altKey) selectCard(target.id)
          else openCardPage(target.id)
        } else if (e.ctrlKey || e.metaKey) {
          openCardPage(target.id)
        } else {
          selectCard(target.id)
        }
      })
    })
  }, [markdown, onMarkdownChange, project, scope, selectCard, openCardPage])

  return <div ref={ref} className="scratchpad__preview markdown-body" />
}
