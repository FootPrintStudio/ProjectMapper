import DOMPurify, { type Config } from 'dompurify'
import { marked, type Tokens } from 'marked'
import { normalizeListMarkdown } from './listNormalize'

const PURIFY_CONFIG: Config = {
  ADD_TAGS: ['input'],
  ADD_ATTR: ['type', 'checked', 'data-task-line'],
  FORBID_ATTR: ['disabled'],
  ALLOWED_URI_REGEXP:
    /^(?:(?:https?|mailto|pm-card):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i
}

marked.setOptions({
  gfm: true,
  breaks: true,
  pedantic: false
})

marked.use({
  renderer: {
    checkbox({ checked }: { checked?: boolean }) {
      return `<input type="checkbox"${checked ? ' checked' : ''}>`
    },
    listitem(item: Tokens.ListItem) {
      if (!item.task) {
        const body = this.parser.parse(item.tokens, !!item.loose)
        return `<li>${body}</li>\n`
      }

      const checkbox = this.checkbox({ checked: !!item.checked })
      const inlineParts: string[] = []
      const blockParts: string[] = []

      for (const token of item.tokens) {
        const html = this.parser.parse([token], !!item.loose)
        if (token.type === 'list') blockParts.push(html)
        else inlineParts.push(html)
      }

      const content = inlineParts.join('').trim()
      const row = `<span class="task-list-item-row">${checkbox}<span class="task-list-item-content">${content}</span></span>`
      const blocks = blockParts.join('')
      return `<li class="task-list-item">${row}${blocks}</li>\n`
    }
  }
})

export function renderMarkdown(source: string): string {
  const text = normalizeListMarkdown(source ?? '')
  if (!text.trim()) return ''
  const raw = marked.parse(text, { async: false }) as string
  return DOMPurify.sanitize(raw, PURIFY_CONFIG) as string
}
