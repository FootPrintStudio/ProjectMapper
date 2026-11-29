import { useState, type MouseEvent } from 'react'
import { CARD_TYPES, CARD_TYPE_LABELS, type ActiveTab } from '../../shared/schema'
import { ContextMenu } from '../ui/ContextMenu'
import { RenameModal } from '../ui/RenameModal'
import { refocusWindow } from '../lib/refocusWindow'
import { requestConfirm } from '../store/confirmStore'
import { useProjectStore } from '../store/projectStore'
import { isCardComplete, isCardOnRoadmap } from '../../shared/projectModel'

export function useTaskContextMenu(
  cardId: string,
  cardTitle: string,
  source: ActiveTab = 'kanban'
) {
  const project = useProjectStore((s) => s.project)
  const updateCard = useProjectStore((s) => s.updateCard)
  const changeCardType = useProjectStore((s) => s.changeCardType)
  const removeCard = useProjectStore((s) => s.removeCard)
  const duplicateCard = useProjectStore((s) => s.duplicateCard)
  const selectCard = useProjectStore((s) => s.selectCard)
  const openCardPage = useProjectStore((s) => s.openCardPage)
  const toggleTaskComplete = useProjectStore((s) => s.toggleTaskComplete)
  const navigateToRoadmapCell = useProjectStore((s) => s.navigateToRoadmapCell)
  const navigateToTaskState = useProjectStore((s) => s.navigateToTaskState)
  const navigateToDeck = useProjectStore((s) => s.navigateToDeck)

  const card = project.cards.find((c) => c.id === cardId)

  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const [renaming, setRenaming] = useState(false)

  const onContextMenu = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    selectCard(cardId)
    setMenu({ x: e.clientX, y: e.clientY })
  }

  const menuItems = [
    ...(source !== 'card'
      ? [{ label: 'Open Card Page', onClick: () => openCardPage(cardId) }]
      : []),
    { label: 'Rename', onClick: () => setRenaming(true) },
    { label: 'Duplicate', onClick: () => duplicateCard(cardId) },
    ...(card && isCardOnRoadmap(card) && source !== 'roadmap'
      ? [
          {
            label: 'Show on Roadmap',
            onClick: () => {
              if (card.dev_channel_id && card.dev_stage_id) {
                navigateToRoadmapCell(card.id, card.dev_channel_id, card.dev_stage_id)
              }
            }
          }
        ]
      : []),
    ...(card && card.card_type === 'task' && card.task_state_id && source !== 'kanban'
      ? [
          {
            label: 'Show on Kanban',
            onClick: () => navigateToTaskState(card.id, card.task_state_id!)
          }
        ]
      : []),
    ...(card && source !== 'decks'
      ? [
          {
            label: 'Show in Decks',
            onClick: () => navigateToDeck(card.id)
          }
        ]
      : []),
    ...(card && card.card_type === 'task'
      ? [
          {
            label: isCardComplete(project, card) ? 'Mark incomplete' : 'Mark complete',
            onClick: () => toggleTaskComplete(cardId)
          }
        ]
      : []),
    ...(card
      ? CARD_TYPES.filter((t) => t !== card.card_type).map((t) => ({
          label: `Convert to ${CARD_TYPE_LABELS[t]}`,
          onClick: () => changeCardType(cardId, t)
        }))
      : []),
    {
      label: 'Delete',
      danger: true,
      onClick: () => {
        void requestConfirm('Delete this card?').then((ok) => {
          if (ok) removeCard(cardId)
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
          initialTitle={cardTitle}
          onSave={(title) => {
            updateCard(cardId, { title })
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
