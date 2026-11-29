import { describe, expect, it } from 'vitest'
import {
  addCard,
  createEmptyProject,
  getTasksInState,
  placeCardOnRoadmap,
  updateCard
} from '../../shared/projectModel'
import type { ProjectFile } from '../../shared/schema'
import { resolveDrop } from './resolveDrop'
import type { CardDragData, OverData } from './types'

function setup() {
  let p: ProjectFile = createEmptyProject()
  const [todo, doing, done] = p.task_states
  p = addCard(p, { title: 'A', cardType: 'task', taskStateId: todo.id })
  p = addCard(p, { title: 'B', cardType: 'task', taskStateId: todo.id })
  p = addCard(p, { title: 'C', cardType: 'task', taskStateId: todo.id })
  p = addCard(p, { title: 'Spec', cardType: 'design' })
  const [a, b, c, spec] = p.cards
  return { p, todo, doing, done, a, b, c, spec }
}

const kanbanDrag = (cardId: string): CardDragData => ({
  kind: 'card',
  cardId,
  source: 'kanban',
  surface: 'kanban'
})
const roadmapDrag = (cardId: string): CardDragData => ({
  kind: 'card',
  cardId,
  source: 'roadmap',
  surface: 'roadmap'
})
const decksDrag = (cardId: string): CardDragData => ({
  kind: 'card',
  cardId,
  source: 'decks',
  surface: 'decks'
})
const sequenceDrag = (cardId: string): CardDragData => ({
  kind: 'card',
  cardId,
  source: 'sequence',
  surface: 'sequence'
})

describe('resolveDrop', () => {
  it('ignores a drop with no target or mismatched active tab', () => {
    const { p, a, doing, done } = setup()
    expect(resolveDrop(p, 'roadmap', roadmapDrag(a.id), undefined)).toEqual({})
    const overDone: OverData = { kind: 'kanban-drop', stateId: done.id, tab: 'kanban' }
    expect(resolveDrop(p, 'roadmap', roadmapDrag(a.id), overDone).project).toBeUndefined()
    const overDoing: OverData = { kind: 'kanban-drop', stateId: doing.id, tab: 'kanban' }
    expect(resolveDrop(p, 'roadmap', kanbanDrag(a.id), overDoing).project).toBeUndefined()
  })

  it('moves and reorders tasks across kanban task states while enforcing blockers', () => {
    let { p, a, b, c, todo, doing, done } = setup()
    const moved = resolveDrop(p, 'kanban', kanbanDrag(a.id), {
      kind: 'kanban-drop',
      stateId: doing.id,
      tab: 'kanban'
    }).project!
    expect(getTasksInState(moved, doing.id).map((t) => t.title)).toEqual(['A'])
    expect(getTasksInState(moved, todo.id).map((t) => t.title)).toEqual(['B', 'C'])

    const reordered = resolveDrop(p, 'kanban', kanbanDrag(a.id), kanbanDrag(c.id)).project!
    expect(getTasksInState(reordered, todo.id).map((t) => t.title)).toEqual(['B', 'C', 'A'])

    p = updateCard(p, a.id, { blocking_card_ids: [b.id] })
    const blockedRes = resolveDrop(p, 'kanban', kanbanDrag(a.id), {
      kind: 'kanban-drop',
      stateId: done.id,
      tab: 'kanban'
    })
    expect(blockedRes.project).toBeUndefined()
    expect(blockedRes.warning).toContain('B')
  })

  it('places and clears cards on roadmap cells (including non-task cards)', () => {
    let { p, a, b, spec } = setup()
    const channel = p.dev_channels[0]
    const stage = p.dev_stages[0]
    const placed = resolveDrop(p, 'roadmap', roadmapDrag(spec.id), {
      kind: 'roadmap-cell',
      channelId: channel.id,
      stageId: stage.id,
      tab: 'roadmap'
    }).project!
    expect(placed.cards.find((c) => c.id === spec.id)!.dev_channel_id).toBe(channel.id)

    const cleared = resolveDrop(placed, 'roadmap', roadmapDrag(spec.id), {
      kind: 'unplaced-zone',
      tab: 'roadmap'
    }).project!
    expect(cleared.cards.find((c) => c.id === spec.id)!.dev_channel_id).toBeNull()

    p = placeCardOnRoadmap(p, a.id, channel.id, stage.id)
    p = placeCardOnRoadmap(p, b.id, channel.id, stage.id)
    const next = resolveDrop(p, 'roadmap', roadmapDrag(b.id), roadmapDrag(a.id)).project!
    const order = (id: string) => next.cards.find((t) => t.id === id)!.roadmap_order
    expect(order(b.id)).toBeLessThan(order(a.id))
  })

  it('mutates category, channel, stage, and card_type when dropping onto Decks', () => {
    const { p, a, spec } = setup()
    const catDrop = resolveDrop(p, 'decks', decksDrag(a.id), {
      kind: 'deck-drop',
      groupBy: 'category',
      bucketKey: 'UI',
      tab: 'decks'
    }).project!
    expect(catDrop.cards.find((c) => c.id === a.id)!.category).toBe('UI')

    const typeDrop = resolveDrop(p, 'decks', decksDrag(spec.id), {
      kind: 'deck-drop',
      groupBy: 'type',
      bucketKey: 'task',
      tab: 'decks'
    }).project!
    const converted = typeDrop.cards.find((c) => c.id === spec.id)!
    expect(converted.card_type).toBe('task')
    expect(converted.task_state_id).toBe(p.task_states[0].id)
  })

  it('promotes and demotes tasks between Active Now and Up Next in Sequence', () => {
    const { p, a, todo, doing } = setup()
    const promoted = resolveDrop(p, 'sequence', sequenceDrag(a.id), {
      kind: 'sequence-tier',
      tier: 'active',
      tab: 'sequence'
    }).project!
    expect(promoted.cards.find((c) => c.id === a.id)!.task_state_id).toBe(doing.id)

    const demoted = resolveDrop(promoted, 'sequence', sequenceDrag(a.id), {
      kind: 'sequence-tier',
      tier: 'ready',
      tab: 'sequence'
    }).project!
    expect(demoted.cards.find((c) => c.id === a.id)!.task_state_id).toBe(todo.id)
  })

  it('supports drag-to-link related cards, drag-to-block tasks, and drag-to-embed in scratchpad', () => {
    const { p, a, b, spec } = setup()

    // Related drop (bidirectional)
    const linked = resolveDrop(p, 'roadmap', roadmapDrag(spec.id), {
      kind: 'related-drop',
      targetCardId: a.id
    }).project!
    expect(linked.cards.find((c) => c.id === a.id)!.related_card_ids).toContain(spec.id)
    expect(linked.cards.find((c) => c.id === spec.id)!.related_card_ids).toContain(a.id)

    // Blocker drop rejects non-task blockers with a helpful warning
    const nonTaskBlocker = resolveDrop(p, 'roadmap', roadmapDrag(spec.id), {
      kind: 'blocker-drop',
      targetCardId: a.id
    })
    expect(nonTaskBlocker.project).toBeUndefined()
    expect(nonTaskBlocker.warning).toMatch(/not a Task card/i)

    // Valid task blocker drop
    const blocked = resolveDrop(p, 'kanban', kanbanDrag(b.id), {
      kind: 'blocker-drop',
      targetCardId: a.id
    }).project!
    expect(blocked.cards.find((c) => c.id === a.id)!.blocking_card_ids).toContain(b.id)

    // Scratchpad drop embeds pm-card:// link and links related_card_ids
    const embedded = resolveDrop(p, 'roadmap', roadmapDrag(spec.id), {
      kind: 'scratchpad-drop',
      targetCardId: a.id
    }).project!
    const updatedA = embedded.cards.find((c) => c.id === a.id)!
    expect(updatedA.scratchpad).toContain(`[Spec](pm-card://${spec.id})`)
    expect(updatedA.related_card_ids).toContain(spec.id)
  })

  it('reorders task states only with matching targets', () => {
    const { p, todo, done } = setup()
    const next = resolveDrop(
      p,
      'kanban',
      { kind: 'task-state', stateId: todo.id },
      { kind: 'task-state', stateId: done.id }
    ).project!
    expect(next.task_states[2].id).toBe(todo.id)
    expect(
      resolveDrop(
        p,
        'kanban',
        { kind: 'task-state', stateId: todo.id },
        { kind: 'kanban-drop', stateId: done.id, tab: 'kanban' }
      ).project
    ).toBeUndefined()
  })
})
