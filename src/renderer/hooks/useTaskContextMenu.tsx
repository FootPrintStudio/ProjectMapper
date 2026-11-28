import { useState, type MouseEvent } from 'react'
import { ContextMenu } from '../ui/ContextMenu'
import { RenameModal } from '../ui/RenameModal'
import { refocusWindow } from '../lib/refocusWindow'
import { requestConfirm } from '../store/confirmStore'
import { useProjectStore } from '../store/projectStore'
import { isTaskOnRoadmap } from '../../shared/projectModel'

export function useTaskContextMenu(
  taskId: string,
  taskTitle: string,
  source: 'kanban' | 'roadmap' = 'kanban'
) {
  const project = useProjectStore((s) => s.project)
  const updateTask = useProjectStore((s) => s.updateTask)
  const removeTask = useProjectStore((s) => s.removeTask)
  const duplicateTask = useProjectStore((s) => s.duplicateTask)
  const selectTask = useProjectStore((s) => s.selectTask)
  const toggleTaskComplete = useProjectStore((s) => s.toggleTaskComplete)
  const navigateToRoadmapCell = useProjectStore((s) => s.navigateToRoadmapCell)
  const navigateToKanbanColumn = useProjectStore((s) => s.navigateToKanbanColumn)

  const task = project.tasks.find((t) => t.id === taskId)

  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const [renaming, setRenaming] = useState(false)

  const onContextMenu = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    selectTask(taskId)
    setMenu({ x: e.clientX, y: e.clientY })
  }

  const menuItems = [
    { label: 'Rename', onClick: () => setRenaming(true) },
    { label: 'Duplicate', onClick: () => duplicateTask(taskId) },
    ...(task && isTaskOnRoadmap(task) && source !== 'roadmap'
      ? [
          {
            label: 'Show on roadmap',
            onClick: () => {
              if (task.roadmap_row_id && task.roadmap_column_id) {
                navigateToRoadmapCell(task.id, task.roadmap_row_id, task.roadmap_column_id)
              }
            }
          }
        ]
      : []),
    ...(task && source !== 'kanban'
      ? [
          {
            label: 'Show on kanban board',
            onClick: () => navigateToKanbanColumn(task.id, task.kanban_column_id)
          }
        ]
      : []),
    {
      label: task && project.kanban_columns.find((c) => c.id === task.kanban_column_id)?.is_complete
        ? 'Mark incomplete'
        : 'Mark complete',
      onClick: () => toggleTaskComplete(taskId)
    },
    {
      label: 'Delete',
      danger: true,
      onClick: () => {
        void requestConfirm('Delete this task?').then((ok) => {
          if (ok) removeTask(taskId)
        })
      }
    }
  ]

  const overlays = (
    <>
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={menuItems}
        />
      )}
      {renaming && (
        <RenameModal
          initialTitle={taskTitle}
          onSave={(title) => {
            updateTask(taskId, { title })
            setRenaming(false)
          }}
          onClose={() => {
            setRenaming(false)
            refocusWindow()
          }}
        />
      )}
    </>
  )

  return { onContextMenu, overlays }
}
