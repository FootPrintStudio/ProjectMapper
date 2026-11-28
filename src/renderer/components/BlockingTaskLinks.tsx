import { getBlockingTaskRefs } from '../../shared/projectModel'
import { useProjectStore } from '../store/projectStore'

interface BlockingTaskLinksProps {
  taskId: string
}

export function BlockingTaskLinks({ taskId }: BlockingTaskLinksProps) {
  const project = useProjectStore((s) => s.project)
  const selectTask = useProjectStore((s) => s.selectTask)
  const blockers = getBlockingTaskRefs(project, taskId)

  if (blockers.length === 0) return null

  const stopBubble = (e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation()
  }

  return (
    <div className="blocking-links">
      <span className="overline blocking-links__label">Blocked by</span>
      <div className="blocking-links__items">
        {blockers.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`blocking-links__item ${
              b.complete ? 'blocking-links__item--complete' : 'blocking-links__item--incomplete'
            }`}
            title={b.complete ? `${b.title} (complete)` : `${b.title} (incomplete)`}
            onClick={(e) => {
              stopBubble(e)
              selectTask(b.id)
            }}
            onPointerDown={stopBubble}
          >
            {b.title}
          </button>
        ))}
      </div>
    </div>
  )
}
