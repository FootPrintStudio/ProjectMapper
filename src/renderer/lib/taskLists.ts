/**
 * GFM task list line with optional leading indent (spaces or tabs).
 */
export const TASK_LINE =
  /^(\s*)((?:[-*+]|\d+\.))(\s+)\[([ xX])\](\s*)(.*)$/

export function isTaskLine(line: string): boolean {
  return TASK_LINE.test(line)
}

const TASK_LINE_QUOTED =
  /^(\s*(?:>\s?)*\s*)((?:[-*+]|\d+\.))(\s+)\[([ xX])\](\s*)(.*)$/

const HEADING_LINE = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/

const FENCE = /^\s{0,3}(`{3,}|~{3,})/

interface ScannedTask {
  line: number
  checked: boolean
  headingOrdinal: number | null
}

interface ScannedHeading {
  ordinal: number
  level: number
  title: string
}

function scanDocument(markdown: string): {
  tasks: ScannedTask[]
  headings: ScannedHeading[]
} {
  const tasks: ScannedTask[] = []
  const headings: ScannedHeading[] = []
  let fence: { char: string; length: number } | null = null
  let currentHeadingOrdinal: number | null = null

  markdown.split('\n').forEach((line, i) => {
    const f = line.match(FENCE)
    if (fence) {
      if (
        f &&
        f[1][0] === fence.char &&
        f[1].length >= fence.length &&
        !line.replace(FENCE, '').trim()
      ) {
        fence = null
      }
      return
    }
    if (f) {
      fence = { char: f[1][0], length: f[1].length }
      return
    }

    const h = line.match(HEADING_LINE)
    if (h) {
      const ordinal = headings.length
      headings.push({
        ordinal,
        level: h[1].length,
        title: h[2].trim()
      })
      currentHeadingOrdinal = ordinal
      return
    }

    const m = line.match(TASK_LINE_QUOTED)
    if (m) {
      tasks.push({
        line: i,
        checked: m[4].toLowerCase() === 'x',
        headingOrdinal: currentHeadingOrdinal
      })
    }
  })

  return { tasks, headings }
}

export interface ChecklistProgress {
  done: number
  total: number
}

export interface SubtrackerSection {
  /** Index among rendered h1..h6 elements in the document, or null for pre-heading items. */
  headingOrdinal: number | null
  title: string
  level: number
  done: number
  total: number
}

/** Count GFM task list items in markdown. Returns null when there are none. */
export function getScratchpadChecklistProgress(markdown: string): ChecklistProgress | null {
  const { tasks } = scanDocument(markdown)
  const done = tasks.filter((t) => t.checked).length
  return tasks.length > 0 ? { done, total: tasks.length } : null
}

/** Per-heading checklist subtrackers in document order (excludes headings without tasks). */
export function getScratchpadSubtrackers(markdown: string): SubtrackerSection[] {
  const { tasks, headings } = scanDocument(markdown)
  if (tasks.length === 0) return []

  const headingByOrd = new Map(headings.map((h) => [h.ordinal, h]))
  const buckets = new Map<number | null, { done: number; total: number }>()

  for (const t of tasks) {
    const key = t.headingOrdinal
    const bucket = buckets.get(key) ?? { done: 0, total: 0 }
    bucket.total += 1
    if (t.checked) bucket.done += 1
    buckets.set(key, bucket)
  }

  // Only treat as structured subtrackers when at least one heading owns tasks.
  const hasNamedHeading = [...buckets.keys()].some((k) => k !== null)
  if (!hasNamedHeading) return []

  const out: SubtrackerSection[] = []
  for (const [ord, counts] of buckets.entries()) {
    if (ord === null) {
      out.push({
        headingOrdinal: null,
        title: 'General',
        level: 3,
        done: counts.done,
        total: counts.total
      })
    } else {
      const h = headingByOrd.get(ord)
      if (h) {
        out.push({
          headingOrdinal: ord,
          title: h.title,
          level: h.level,
          done: counts.done,
          total: counts.total
        })
      }
    }
  }
  return out
}

export function isScratchpadChecklistFullyChecked(markdown: string): boolean {
  const progress = getScratchpadChecklistProgress(markdown)
  return progress !== null && progress.done === progress.total
}

export function getTaskLineIndices(markdown: string): number[] {
  return scanDocument(markdown).tasks.map((t) => t.line)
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
