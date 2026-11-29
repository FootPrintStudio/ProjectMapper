import {
  SortableContext,
  horizontalListSortingStrategy
} from '@dnd-kit/sortable'
import { useProjectStore } from '../../store/projectStore'
import { getTasksInState } from '../../../shared/projectModel'
import { KanbanColumnView } from './KanbanColumn'
import { UnplacedTasksZone } from '../../components/UnplacedTasksZone'
import { useKanbanNavHighlightScroll } from '../../lib/useNavHighlightScroll'

export function KanbanBoard() {
  const project = useProjectStore((s) => s.project)
  const navHighlight = useProjectStore((s) => s.navHighlight)
  const addTaskState = useProjectStore((s) => s.addTaskState)
  const addCard = useProjectStore((s) => s.addCard)

  const stateIds = project.task_states.map((s) => `state-${s.id}`)

  const kanbanNavTarget =
    navHighlight?.kind === 'kanban-column' ? navHighlight : null

  useKanbanNavHighlightScroll(kanbanNavTarget)

  const nonTaskCount = project.cards.filter((c) => c.card_type !== 'task').length

  return (
    <div className="kanban-board">
      <div className="view-toolbar">
        <div className="view-toolbar__group">
          <button type="button" className="btn" onClick={() => addTaskState()}>
            + Task State
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => addCard({ cardType: 'task' })}
          >
            + Task Card
          </button>
        </div>
        <span className="view-toolbar__hint">
          Kanban tracks actionable <strong>Task</strong> cards across Task States (● marks Active
          states for Sequence).
          {nonTaskCount > 0
            ? ` ${nonTaskCount} Asset/Design/Feature card${nonTaskCount === 1 ? ' is' : 's are'} in Roadmap & Decks.`
            : ''}
        </span>
      </div>
      <SortableContext items={stateIds} strategy={horizontalListSortingStrategy}>
        <div className="kanban-columns">
          {project.task_states.map((state) => (
            <KanbanColumnView
              key={state.id}
              state={state}
              cards={getTasksInState(project, state.id)}
            />
          ))}
        </div>
      </SortableContext>
      <UnplacedTasksZone view="kanban" />
    </div>
  )
}
