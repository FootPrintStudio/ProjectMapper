import type { TaskPriority } from '../../shared/schema'

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  return <span className={`priority-badge priority-badge--${priority}`}>{priority}</span>
}
