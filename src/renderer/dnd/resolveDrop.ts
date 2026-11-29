import type { ActiveTab, Card, DeckGroupBy, ProjectFile } from '../../shared/schema'
import {
  clearRoadmapPlacement,
  getBlockersForMove,
  getCardDeckBucketKey,
  getCardsInDeckBucket,
  getTasksInState,
  isCardOnRoadmap,
  linkRelatedCards,
  moveCardToDeckPosition,
  moveTaskToStatePosition,
  placeCardOnRoadmap,
  reorderDevChannel,
  reorderDevStage,
  reorderRoadmapCardsInCell,
  reorderTaskState,
  updateCard,
  wouldCreateBlockerCycle
} from '../../shared/projectModel'
import type { DragData, OverData } from './types'

export interface DropResult {
  project?: ProjectFile
  warning?: string
}

const IGNORE: DropResult = {}

function moveToTaskState(
  project: ProjectFile,
  card: Card,
  stateId: string,
  index: number
): DropResult {
  if (card.card_type !== 'task') {
    return { warning: 'Only Task cards have a Task State on the Kanban board.' }
  }
  const state = project.task_states.find((s) => s.id === stateId)
  if (!state) return IGNORE

  const blockers = getBlockersForMove(project, card.id, stateId)
  if (blockers.length > 0) {
    return { warning: `Blocked by: ${blockers.map((t) => t.title).join(', ')}` }
  }

  const next = moveTaskToStatePosition(project, card.id, stateId, index)
  return next === project ? IGNORE : { project: next }
}

function resolveSequenceTargetStateId(
  project: ProjectFile,
  tier: 'active' | 'ready'
): string | null {
  if (tier === 'active') {
    return project.task_states.find((s) => s.is_active && !s.is_complete)?.id ?? null
  }
  if (
    project.reopen_task_state_id &&
    project.task_states.some(
      (s) => s.id === project.reopen_task_state_id && !s.is_active && !s.is_complete
    )
  ) {
    return project.reopen_task_state_id
  }
  return project.task_states.find((s) => !s.is_active && !s.is_complete)?.id ?? null
}

function appendCardEmbedToScratchpad(scratchpad: string, card: Card): string {
  const safeTitle = card.title.replace(/[[\]]/g, '').trim() || 'Card'
  const link = `- [${safeTitle}](pm-card://${card.id})`
  if (scratchpad.includes(`(pm-card://${card.id})`)) return scratchpad
  const trimmed = scratchpad.trimEnd()
  return trimmed ? `${trimmed}\n${link}\n` : `${link}\n`
}

function dropCard(
  project: ProjectFile,
  activeTab: ActiveTab,
  drag: Extract<DragData, { kind: 'card' }>,
  over: OverData,
  decksGroupBy: DeckGroupBy = 'category'
): DropResult {
  if (drag.source !== activeTab) return IGNORE

  const card = project.cards.find((c) => c.id === drag.cardId)
  if (!card) return IGNORE

  switch (over.kind) {
    case 'related-drop': {
      if (over.targetCardId === card.id) return IGNORE
      const next = linkRelatedCards(project, over.targetCardId, card.id)
      return next === project ? IGNORE : { project: next }
    }

    case 'blocker-drop': {
      if (over.targetCardId === card.id) return IGNORE
      const target = project.cards.find((c) => c.id === over.targetCardId)
      if (!target || target.card_type !== 'task') return IGNORE
      if (card.card_type !== 'task') {
        return {
          warning: `"${card.title}" is not a Task card — link it under Related Cards instead.`
        }
      }
      if (target.blocking_card_ids.includes(card.id)) return IGNORE
      if (wouldCreateBlockerCycle(project, target.id, card.id)) {
        return {
          warning: `Cannot block "${target.title}" on "${card.title}": circular dependency.`
        }
      }
      return {
        project: updateCard(project, target.id, {
          blocking_card_ids: [...target.blocking_card_ids, card.id]
        })
      }
    }

    case 'scratchpad-drop': {
      if (over.targetCardId === card.id) return IGNORE
      const target = project.cards.find((c) => c.id === over.targetCardId)
      if (!target) return IGNORE
      const nextScratchpad = appendCardEmbedToScratchpad(target.scratchpad, card)
      let next =
        nextScratchpad !== target.scratchpad
          ? updateCard(project, target.id, { scratchpad: nextScratchpad })
          : project
      next = linkRelatedCards(next, target.id, card.id)
      return next === project ? IGNORE : { project: next }
    }

    case 'unplaced-zone': {
      if (over.tab !== activeTab || !isCardOnRoadmap(card)) return IGNORE
      return { project: clearRoadmapPlacement(project, card.id) }
    }

    case 'roadmap-cell': {
      if (activeTab !== 'roadmap') return IGNORE
      if (card.dev_channel_id === over.channelId && card.dev_stage_id === over.stageId) {
        return IGNORE
      }
      return {
        project: placeCardOnRoadmap(
          project,
          card.id,
          over.channelId,
          over.stageId,
          card.category
        )
      }
    }

    case 'kanban-drop': {
      if (activeTab !== 'kanban') return IGNORE
      const inState = getTasksInState(project, over.stateId).filter((c) => c.id !== card.id)
      return moveToTaskState(project, card, over.stateId, inState.length)
    }

    case 'deck-drop': {
      if (activeTab !== 'decks') return IGNORE
      const inBucket = getCardsInDeckBucket(project, over.groupBy, over.bucketKey).filter(
        (c) => c.id !== card.id
      )
      const next = moveCardToDeckPosition(
        project,
        card.id,
        over.groupBy,
        over.bucketKey,
        inBucket.length
      )
      return next === project ? IGNORE : { project: next }
    }

    case 'sequence-tier': {
      if (activeTab !== 'sequence' || card.card_type !== 'task') return IGNORE
      const stateId = resolveSequenceTargetStateId(project, over.tier)
      if (!stateId) {
        return {
          warning:
            over.tier === 'active'
              ? 'Mark at least one Task State as Active on the Kanban board first.'
              : 'No queued non-active Task State is configured.'
        }
      }
      if (card.task_state_id === stateId) return IGNORE
      const inState = getTasksInState(project, stateId).filter((c) => c.id !== card.id)
      return moveToTaskState(project, card, stateId, inState.length)
    }

    case 'card': {
      if (over.source !== activeTab || over.cardId === card.id) return IGNORE
      if (over.surface === 'relation' || over.surface.startsWith('unplaced-')) return IGNORE
      const overCard = project.cards.find((c) => c.id === over.cardId)
      if (!overCard) return IGNORE

      if (activeTab === 'kanban') {
        if (!overCard.task_state_id) return IGNORE
        const tasks = getTasksInState(project, overCard.task_state_id)
        const index = tasks.findIndex((c) => c.id === overCard.id)
        return moveToTaskState(project, card, overCard.task_state_id, Math.max(0, index))
      }

      if (activeTab === 'roadmap') {
        const channelId = overCard.dev_channel_id
        const stageId = overCard.dev_stage_id
        if (!channelId || !stageId) return IGNORE
        const sameCell =
          card.dev_channel_id === channelId && card.dev_stage_id === stageId

        let next = project
        if (!(sameCell && card.category === overCard.category)) {
          next = placeCardOnRoadmap(next, card.id, channelId, stageId, overCard.category)
        }
        next = reorderRoadmapCardsInCell(
          next,
          channelId,
          stageId,
          overCard.category,
          card.id,
          overCard.id
        )
        return next === project ? IGNORE : { project: next }
      }

      if (activeTab === 'decks') {
        const groupBy = decksGroupBy
        const bucketKey = over.deckBucketKey ?? getCardDeckBucketKey(overCard, groupBy)
        const bucketCards = getCardsInDeckBucket(project, groupBy, bucketKey)
        const index = bucketCards.findIndex((c) => c.id === overCard.id)
        const next = moveCardToDeckPosition(
          project,
          card.id,
          groupBy,
          bucketKey,
          Math.max(0, index)
        )
        return next === project ? IGNORE : { project: next }
      }

      if (activeTab === 'sequence') {
        if (card.card_type !== 'task' || !overCard.task_state_id) return IGNORE
        const tasks = getTasksInState(project, overCard.task_state_id)
        const index = tasks.findIndex((c) => c.id === overCard.id)
        return moveToTaskState(project, card, overCard.task_state_id, Math.max(0, index))
      }

      return IGNORE
    }

    default:
      return IGNORE
  }
}

function dropStructure(project: ProjectFile, drag: DragData, over: OverData): DropResult {
  if (drag.kind === 'task-state' && over.kind === 'task-state') {
    const index = project.task_states.findIndex((s) => s.id === over.stateId)
    const from = project.task_states.findIndex((s) => s.id === drag.stateId)
    if (index < 0 || from < 0 || index === from) return IGNORE
    return { project: reorderTaskState(project, drag.stateId, index) }
  }
  if (drag.kind === 'dev-stage' && over.kind === 'dev-stage') {
    const index = project.dev_stages.findIndex((s) => s.id === over.stageId)
    const from = project.dev_stages.findIndex((s) => s.id === drag.stageId)
    if (index < 0 || from < 0 || index === from) return IGNORE
    return { project: reorderDevStage(project, drag.stageId, index) }
  }
  if (drag.kind === 'dev-channel' && over.kind === 'dev-channel') {
    const index = project.dev_channels.findIndex((c) => c.id === over.channelId)
    const from = project.dev_channels.findIndex((c) => c.id === drag.channelId)
    if (index < 0 || from < 0 || index === from) return IGNORE
    return { project: reorderDevChannel(project, drag.channelId, index) }
  }
  return IGNORE
}

export function resolveDrop(
  project: ProjectFile,
  activeTab: ActiveTab,
  drag: DragData | undefined,
  over: OverData | undefined,
  decksGroupBy: 'category' | 'channel' | 'stage' | 'type' = 'category'
): DropResult {
  if (!drag || !over) return IGNORE
  if (drag.kind === 'card') return dropCard(project, activeTab, drag, over, decksGroupBy)
  return dropStructure(project, drag, over)
}
