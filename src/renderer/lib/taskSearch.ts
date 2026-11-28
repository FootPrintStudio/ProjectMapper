import type { Task } from '../../shared/schema'

export function filterTasksForSearch(tasks: Task[], query: string): Task[] {
  const q = query.trim().toLowerCase()
  if (!q) return tasks
  return tasks.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.tags.some((tag) => tag.toLowerCase().includes(q)) ||
      (t.category?.toLowerCase().includes(q) ?? false)
  )
}
