import {
  SortableContext,
  horizontalListSortingStrategy
} from '@dnd-kit/sortable'
import { useProjectStore } from '../../store/projectStore'
import { getTasksInKanbanColumn } from '../../../shared/projectModel'
import { KanbanColumnView } from './KanbanColumn'
import { UnplacedTasksZone } from '../../components/UnplacedTasksZone'
import { useKanbanNavHighlightScroll } from '../../lib/useNavHighlightScroll'

export function KanbanBoard() {
  const project = useProjectStore((s) => s.project)
  const navHighlight = useProjectStore((s) => s.navHighlight)
  const addKanbanColumn = useProjectStore((s) => s.addKanbanColumn)
  const addTask = useProjectStore((s) => s.addTask)

  const colIds = project.kanban_columns.map((c) => `kcol-${c.id}`)

  const kanbanNavTarget =
    navHighlight?.kind === 'kanban-column' ? navHighlight : null

  useKanbanNavHighlightScroll(kanbanNavTarget)

  return (
    <div className="kanban-board">
      <div className="view-toolbar">
        <button type="button" className="btn" onClick={() => addKanbanColumn()}>
          + Column
        </button>
        <button type="button" className="btn" onClick={() => addTask()}>
          + Task
        </button>
      </div>
      <SortableContext items={colIds} strategy={horizontalListSortingStrategy}>
        <div className="kanban-columns">
          {project.kanban_columns.map((col) => (
            <KanbanColumnView
              key={col.id}
              column={col}
              tasks={getTasksInKanbanColumn(project, col.id)}
            />
          ))}
        </div>
      </SortableContext>
      <UnplacedTasksZone view="kanban" />
    </div>
  )
}
