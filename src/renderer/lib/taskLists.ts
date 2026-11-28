/**
 * GFM task list line with optional leading indent (spaces or tabs).
 */
export const TASK_LINE =
  /^(\s*)((?:[-*+]|\d+\.))(\s+)\[([ xX])\](\s*)(.*)$/

export function isTaskLine(line: string): boolean {
  return TASK_LINE.test(line)
}

/**
 * Task line that may sit inside blockquotes (`> - [ ] item`). marked renders those as
 * checkboxes too, so they must be counted to keep checkbox N aligned with source line N.
 */
const TASK_LINE_QUOTED =
  /^(\s*(?:>\s?)*\s*)((?:[-*+]|\d+\.))(\s+)\[([ xX])\](\s*)(.*)$/

const FENCE = /^\s{0,3}(`{3,}|~{3,})/

interface ScannedTask {
  line: number
  checked: boolean
}

/** Task items in render order, ignoring anything inside fenced code blocks. */
function scanTasks(markdown: string): ScannedTask[] {
  const found: ScannedTask[] = []
  let fence: { char: string; length: number } | null = null
  markdown.split('\n').forEach((line, i) => {
    const f = line.match(FENCE)
    if (fence) {
      if (f && f[1][0] === fence.char && f[1].length >= fence.length && !line.replace(FENCE, '').trim()) {
        fence = null
      }
      return
    }
    if (f) {
      fence = { char: f[1][0], length: f[1].length }
      return
    }
    const m = line.match(TASK_LINE_QUOTED)
    if (m) found.push({ line: i, checked: m[4].toLowerCase() === 'x' })
  })
  return found
}

export interface ChecklistProgress {
  done: number
  total: number
}

/** Count GFM task list items in markdown. Returns null when there are none. */
export function getScratchpadChecklistProgress(markdown: string): ChecklistProgress | null {
  const tasks = scanTasks(markdown)
  const done = tasks.filter((t) => t.checked).length
  return tasks.length > 0 ? { done, total: tasks.length } : null
}

export function isScratchpadChecklistFullyChecked(markdown: string): boolean {
  const progress = getScratchpadChecklistProgress(markdown)
  return progress !== null && progress.done === progress.total
}

export function getTaskLineIndices(markdown: string): number[] {
  return scanTasks(markdown).map((t) => t.line)
}

export function toggleTaskAtLine(
  markdown: string,
  lineIndex: number,
  checked: boolean
): string {
  const lines = markdown.split('\n')
  const line = lines[lineIndex]
  if (line === undefined) return markdown
  const m = line.match(TASK_LINE_QUOTED)
  if (!m) return markdown
  const mark = checked ? 'x' : ' '
  lines[lineIndex] = `${m[1]}${m[2]}${m[3]}[${mark}]${m[5]}${m[6]}`
  return lines.join('\n')
}

export function wireTaskCheckboxes(
  container: HTMLElement,
  getMarkdown: () => string,
  onToggle: (lineIndex: number, checked: boolean) => void
): void {
  const lineIndices = getTaskLineIndices(getMarkdown())
  const boxes = container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')

  boxes.forEach((box, i) => {
    const lineIndex = lineIndices[i]
    if (lineIndex === undefined) return

    box.disabled = false
    box.removeAttribute('disabled')
    box.dataset.taskLine = String(lineIndex)

    const stop = (e: Event) => e.stopPropagation()
    box.addEventListener('mousedown', stop)
    box.addEventListener('click', stop)
    box.addEventListener('dblclick', stop)

    box.addEventListener('change', () => {
      onToggle(lineIndex, box.checked)
    })
  })
}
