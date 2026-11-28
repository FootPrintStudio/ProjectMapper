import { useEffect, useRef } from 'react'
import { renderMarkdown } from '../../lib/markdown'
import { toggleTaskAtLine, wireTaskCheckboxes } from '../../lib/taskLists'

interface ScratchpadPreviewProps {
  markdown: string
  onMarkdownChange: (markdown: string) => void
}

export function ScratchpadPreview({ markdown, onMarkdownChange }: ScratchpadPreviewProps) {
  const ref = useRef<HTMLDivElement>(null)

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
  }, [markdown, onMarkdownChange])

  return <div ref={ref} className="scratchpad__preview markdown-body" />
}
