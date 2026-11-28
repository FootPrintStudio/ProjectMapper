import { TASK_LINE } from './taskLists'

const LIST_LINE = /^(\s*)((?:[-*+]|\d+\.))(\s+)(.*)$/

function indentForDepth(rawIndent: string): string {
  const expanded = rawIndent.replace(/\t/g, '  ')
  const depth = Math.max(0, Math.round(expanded.length / 2))
  return ' '.repeat(depth * 2)
}

function normalizeListLine(line: string): string {
  const task = line.match(TASK_LINE)
  if (task) {
    const indent = indentForDepth(task[1])
    return `${indent}${task[2]}${task[3]}[${task[4]}]${task[5]}${task[6]}`
  }

  const list = line.match(LIST_LINE)
  if (list) {
    const indent = indentForDepth(list[1])
    return `${indent}${list[2]}${list[3]}${list[4]}`
  }

  return line
}

export function isListLine(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed) return false
  return TASK_LINE.test(line) || LIST_LINE.test(line)
}

export function normalizeListMarkdown(md: string): string {
  return md
    .split('\n')
    .map((line) => (isListLine(line) ? normalizeListLine(line) : line))
    .join('\n')
}
