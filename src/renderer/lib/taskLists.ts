/**
 * GFM task list line with optional leading indent (spaces or tabs).
 */
export const TASK_LINE =
  /^(\s*)((?:[-*+]|\d+\.))(\s+)\[([ xX])\](\s*)(.*)$/

export function isTaskLine(line: string): boolean {
  return TASK_LINE.test(line)
}

export interface ChecklistProgress {
  done: number
  total: number
}

/** Count GFM task list items in markdown. Returns null when there are none. */
export function getScratchpadChecklistProgress(markdown: string): ChecklistProgress | null {
  let done = 0
  let total = 0
  for (const line of markdown.split('\n')) {
    const m = line.match(TASK_LINE)
    if (!m) continue
    total++
    if (m[4].toLowerCase() === 'x') done++
  }
  return total > 0 ? { done, total } : null
}

export function isScratchpadChecklistFullyChecked(markdown: string): boolean {
  const progress = getScratchpadChecklistProgress(markdown)
  return progress !== null && progress.done === progress.total
}

export function getTaskLineIndices(markdown: string): number[] {
  const lines = markdown.split('\n')
  const indices: number[] = []
  lines.forEach((line, i) => {
    if (isTaskLine(line)) indices.push(i)
  })
  return indices
}

export function toggleTaskAtLine(
  markdown: string,
  lineIndex: number,
  checked: boolean
): string {
  const lines = markdown.split('\n')
  const line = lines[lineIndex]
  if (line === undefined) return markdown
  const m = line.match(TASK_LINE)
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
