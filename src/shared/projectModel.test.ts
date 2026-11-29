import { describe, expect, it } from 'vitest'
import {
  addCard,
  changeCardType,
  createEmptyProject,
  getBlockersForMove,
  getRelatedTaskRollup,
  getSequenceTiers,
  getTasksInState,
  linkRelatedCards,
  moveCardToDeckPosition,
  moveTaskToStatePosition,
  parseProjectFile,
  removeTaskState,
  unlinkRelatedCards,
  updateCard,
  wouldCreateBlockerCycle
} from './projectModel'

function projectWithTasks(...titles: string[]) {
  let p = createEmptyProject()
  const state = p.task_states[0]
  for (const t of titles) p = addCard(p, { title: t, cardType: 'task', taskStateId: state.id })
  return { p, state, cards: p.cards }
}

describe('parseProjectFile & v1->v2 migration', () => {
  it('rejects non-objects and unsupported schema versions', () => {
    expect(() => parseProjectFile(null)).toThrow()
    expect(() => parseProjectFile([])).toThrow()
    expect(() => parseProjectFile('x')).toThrow()
    expect(() => parseProjectFile({ schema_version: 3 })).toThrow(/schema/i)
    expect(() => parseProjectFile({ schema_version: 0 })).toThrow(/schema/i)
  })

  it('round-trips an empty v2 project with default active & complete states', () => {
    const p = createEmptyProject()
    expect(p.schema_version).toBe(2)
    const parsed = parseProjectFile(JSON.parse(JSON.stringify(p)))
    expect(parsed.task_states.map((s) => s.id)).toEqual(p.task_states.map((s) => s.id))
    expect(parsed.task_states.filter((s) => s.is_complete)).toHaveLength(1)
    expect(parsed.task_states.filter((s) => s.is_active)).toHaveLength(1)
    expect(parsed.task_states.find((s) => s.is_active)?.title).toBe('In Progress')
  })

  it('losslessly migrates a v1 project file into schema_version 2', () => {
    const v1Raw = {
      schema_version: 1,
      id: 'proj-1',
      title: 'Legacy Project',
      roadmap_columns: [{ id: 'col-alpha', title: 'Alpha', order: 0, value: 30, description: 'Stage desc' }],
      roadmap_rows: [{ id: 'row-combat', title: 'Combat', order: 0, hue: 120, description: 'Channel desc' }],
      kanban_columns: [
        { id: 'k-todo', title: 'To Do', order: 0, is_complete: false, hue: 200 },
        { id: 'k-prog', title: 'In Progress', order: 1, is_complete: false, hue: 40 },
        { id: 'k-done', title: 'Done', order: 2, is_complete: true, hue: 140 }
      ],
      reopen_kanban_column_id: 'k-todo',
      tasks: [
        {
          id: 'task-1',
          title: 'Build Sword',
          priority: 'high',
          due_date: '2026-12-01',
          tags: ['combat', 'weapon'],
          category: 'Gameplay',
          roadmap_column_id: 'col-alpha',
          roadmap_row_id: 'row-combat',
          kanban_column_id: 'k-prog',
          kanban_order: 0,
          roadmap_order: 0,
          description: 'Melee weapon',
          blocking_task_ids: ['task-2'],
          scratchpad: '## Mesh\n- [x] Blockout\n- [ ] UV',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-02T00:00:00.000Z'
        },
        {
          id: 'task-2',
          title: 'Concept Sword',
          priority: 'critical',
          due_date: null,
          tags: [],
          category: null,
          roadmap_column_id: null,
          roadmap_row_id: null,
          kanban_column_id: 'k-todo',
          kanban_order: 0,
          roadmap_order: 0,
          description: '',
          blocking_task_ids: [],
          scratchpad: '',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z'
        }
      ]
    }

    const migrated = parseProjectFile(v1Raw)
    expect(migrated.schema_version).toBe(2)
    expect(migrated.dev_stages[0]).toMatchObject({ id: 'col-alpha', title: 'Alpha', value: 30 })
    expect(migrated.dev_channels[0]).toMatchObject({ id: 'row-combat', title: 'Combat', hue: 120 })
    expect(migrated.reopen_task_state_id).toBe('k-todo')
    expect(migrated.task_states.find((s) => s.id === 'k-prog')?.is_active).toBe(true)
    expect(migrated.task_states.find((s) => s.id === 'k-todo')?.is_active).toBe(false)
    expect(migrated.task_states.find((s) => s.id === 'k-done')?.is_complete).toBe(true)

    expect(migrated.cards).toHaveLength(2)
    const sword = migrated.cards.find((c) => c.id === 'task-1')!
    expect(sword.card_type).toBe('task')
    expect(sword.dev_stage_id).toBe('col-alpha')
    expect(sword.dev_channel_id).toBe('row-combat')
    expect(sword.task_state_id).toBe('k-prog')
    expect(sword.blocking_card_ids).toEqual(['task-2'])
    expect(sword.related_card_ids).toEqual([])
    expect(sword.scratchpad).toContain('Blockout')
  })

  it('preserves decoupled dev_channel_id or dev_stage_id when only one is assigned', () => {
    const base = createEmptyProject()
    const parsed = parseProjectFile({
      ...base,
      cards: [
        { id: 'c1', card_type: 'design', title: 'Spec', dev_channel_id: base.dev_channels[0].id, dev_stage_id: null },
        { id: 'c2', card_type: 'asset', title: 'Hero Mesh', dev_channel_id: null, dev_stage_id: base.dev_stages[0].id }
      ]
    })
    expect(parsed.cards[0].dev_channel_id).toBe(base.dev_channels[0].id)
    expect(parsed.cards[0].dev_stage_id).toBeNull()
    expect(parsed.cards[0].task_state_id).toBeNull()
    expect(parsed.cards[1].dev_channel_id).toBeNull()
    expect(parsed.cards[1].dev_stage_id).toBe(base.dev_stages[0].id)
  })

  it('normalizes symmetric related_card_ids on load', () => {
    const base = createEmptyProject()
    const parsed = parseProjectFile({
      ...base,
      cards: [
        { id: 'feat', card_type: 'feature', title: 'Inventory', related_card_ids: ['task-a'] },
        { id: 'task-a', card_type: 'task', title: 'Slot UI', related_card_ids: [] }
      ]
    })
    expect(parsed.cards.find((c) => c.id === 'feat')!.related_card_ids).toEqual(['task-a'])
    expect(parsed.cards.find((c) => c.id === 'task-a')!.related_card_ids).toEqual(['feat'])
  })

  it('dedupes ids, repairs types and tags', () => {
    const base = createEmptyProject()
    const parsed = parseProjectFile({
      ...base,
      title: 42,
      cards: [
        { id: 'dup', title: 'A', tags: ['ui', 'ui', ' ', 7, 'bug'], description: null },
        { id: 'dup', title: 99, scratchpad: {} },
        null,
        'junk'
      ]
    })
    expect(parsed.title).toBe('Untitled')
    expect(parsed.cards).toHaveLength(2)
    expect(new Set(parsed.cards.map((c) => c.id)).size).toBe(2)
    expect(parsed.cards[0].tags).toEqual(['ui', 'bug'])
    expect(parsed.cards[0].description).toBe('')
    expect(parsed.cards[1].title).toBe('Untitled card')
    expect(parsed.cards[1].scratchpad).toBe('')
  })
})

describe('Card types, relations, and rollups', () => {
  it('links and unlinks related cards bidirectionally and computes task rollups', () => {
    let p = createEmptyProject()
    const done = p.task_states.find((s) => s.is_complete)!
    p = addCard(p, { title: 'Combat Feature', cardType: 'feature' })
    p = addCard(p, { title: 'Hitbox Task', cardType: 'task' })
    p = addCard(p, { title: 'VFX Task', cardType: 'task', taskStateId: done.id })
    p = addCard(p, { title: 'Combat Spec', cardType: 'design' })
    const [feature, task1, task2, design] = p.cards

    p = linkRelatedCards(p, feature.id, task1.id)
    p = linkRelatedCards(p, feature.id, task2.id)
    p = linkRelatedCards(p, feature.id, design.id)

    expect(p.cards.find((c) => c.id === feature.id)!.related_card_ids).toEqual([
      task1.id,
      task2.id,
      design.id
    ])
    expect(p.cards.find((c) => c.id === task1.id)!.related_card_ids).toEqual([feature.id])
    expect(getRelatedTaskRollup(p, feature.id)).toEqual({
      complete: 1,
      total: 2
    })

    p = unlinkRelatedCards(p, task1.id, feature.id)
    expect(p.cards.find((c) => c.id === feature.id)!.related_card_ids).not.toContain(task1.id)
    expect(p.cards.find((c) => c.id === task1.id)!.related_card_ids).toEqual([])
  })

  it('converts between Task and non-Task while preserving blocking links as related_card_ids', () => {
    let { p, cards } = projectWithTasks('Upstream', 'Downstream')
    const [up, down] = cards
    p = updateCard(p, down.id, { blocking_card_ids: [up.id] })

    // Convert Upstream from 'task' -> 'design'
    p = changeCardType(p, up.id, 'design')
    const upDesign = p.cards.find((c) => c.id === up.id)!
    const downAfter = p.cards.find((c) => c.id === down.id)!
    expect(upDesign.card_type).toBe('design')
    expect(upDesign.task_state_id).toBeNull()
    expect(downAfter.blocking_card_ids).toEqual([])
    expect(downAfter.related_card_ids).toContain(up.id)
    expect(upDesign.related_card_ids).toContain(down.id)

    // Convert back to 'task' -> receives reopen/incomplete task state
    p = changeCardType(p, up.id, 'task')
    const upTaskAgain = p.cards.find((c) => c.id === up.id)!
    expect(upTaskAgain.card_type).toBe('task')
    expect(upTaskAgain.task_state_id).toBe(p.task_states[0].id)
  })
})

describe('Sequence ranking & Deck ordering', () => {
  it('partitions tasks into Active Now, Up Next, and Blocked ordered by priority and downstream unblocks', () => {
    let p = createEmptyProject()
    const [todo, inProgress, done] = p.task_states
    p = addCard(p, { title: 'Low Ready', cardType: 'task', taskStateId: todo.id })
    p = addCard(p, { title: 'Bottleneck Ready', cardType: 'task', taskStateId: todo.id })
    p = addCard(p, { title: 'High Ready', cardType: 'task', taskStateId: todo.id })
    p = addCard(p, { title: 'Active Work', cardType: 'task', taskStateId: inProgress.id })
    p = addCard(p, { title: 'Blocked A', cardType: 'task', taskStateId: todo.id })
    p = addCard(p, { title: 'Finished', cardType: 'task', taskStateId: done.id })
    // Also add a non-task card which should never appear in Sequence
    p = addCard(p, { title: 'Design Doc', cardType: 'design' })

    const byTitle = (t: string) => p.cards.find((c) => c.title === t)!
    p = updateCard(p, byTitle('Low Ready').id, { priority: 'low' })
    p = updateCard(p, byTitle('Bottleneck Ready').id, { priority: 'medium' })
    p = updateCard(p, byTitle('High Ready').id, { priority: 'high' })
    p = updateCard(p, byTitle('Blocked A').id, {
      priority: 'critical',
      blocking_card_ids: [byTitle('Bottleneck Ready').id]
    })

    const tiers = getSequenceTiers(p)
    expect(tiers.active.map((e) => e.card.title)).toEqual(['Active Work'])
    expect(tiers.ready.map((e) => e.card.title)).toEqual([
      'High Ready',
      'Bottleneck Ready',
      'Low Ready'
    ])
    expect(tiers.ready.find((e) => e.card.title === 'Bottleneck Ready')?.unblocksCount).toBe(1)
    expect(tiers.blocked.map((e) => e.card.title)).toEqual(['Blocked A'])
  })

  it('mutates card grouping field and deck_order via moveCardToDeckPosition', () => {
    let { p, cards } = projectWithTasks('A', 'B')
    p = moveCardToDeckPosition(p, cards[0].id, 'category', 'UI', 0)
    expect(p.cards.find((c) => c.id === cards[0].id)!.category).toBe('UI')
    p = moveCardToDeckPosition(p, cards[1].id, 'type', 'asset', 0)
    expect(p.cards.find((c) => c.id === cards[1].id)!.card_type).toBe('asset')
    expect(p.cards.find((c) => c.id === cards[1].id)!.task_state_id).toBeNull()
  })
})

describe('Task states & blockers', () => {
  it('keeps orders contiguous in source and target task states', () => {
    const { p, cards } = projectWithTasks('A', 'B', 'C')
    const doing = p.task_states[1]
    const next = moveTaskToStatePosition(p, cards[1].id, doing.id, 0)
    expect(getTasksInState(next, p.task_states[0].id).map((t) => t.task_state_order)).toEqual([0, 1])
    expect(getTasksInState(next, doing.id).map((t) => t.title)).toEqual(['B'])
  })

  it('refuses to delete the complete state and migrates tasks when deleting a normal state', () => {
    const { p, cards, state } = projectWithTasks('A')
    const done = p.task_states.find((c) => c.is_complete)!
    expect(removeTaskState(p, done.id)).toBe(p)
    const other = p.task_states[1]
    const next = removeTaskState(p, state.id, other.id)
    expect(next.task_states.some((c) => c.id === state.id)).toBe(false)
    expect(next.cards.find((t) => t.id === cards[0].id)!.task_state_id).toBe(other.id)
  })

  it('detects direct and transitive cycles and gates moves into complete states', () => {
    let { p, cards } = projectWithTasks('A', 'B', 'C')
    const [a, b, c] = cards
    p = updateCard(p, a.id, { blocking_card_ids: [b.id] })
    p = updateCard(p, b.id, { blocking_card_ids: [c.id] })
    expect(wouldCreateBlockerCycle(p, b.id, a.id)).toBe(true)
    expect(wouldCreateBlockerCycle(p, c.id, a.id)).toBe(true)
    expect(wouldCreateBlockerCycle(p, a.id, c.id)).toBe(false)
    expect(wouldCreateBlockerCycle(p, a.id, a.id)).toBe(true)

    const done = p.task_states.find((s) => s.is_complete)!
    expect(getBlockersForMove(p, a.id, done.id).map((t) => t.id)).toEqual([b.id])
    expect(getBlockersForMove(p, a.id, p.task_states[1].id)).toEqual([])
  })
})
