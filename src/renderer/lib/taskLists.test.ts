import { describe, expect, it } from 'vitest'
import {
  getScratchpadChecklistProgress,
  getScratchpadSubtrackers,
  getTaskLineIndices,
  isScratchpadChecklistFullyChecked,
  toggleTaskAtLine
} from './taskLists'

describe('checklist parsing & subtrackers', () => {
  const md = [
    '- [x] one',
    '```',
    '- [ ] inside code',
    '```',
    '> - [ ] quoted',
    '  - [X] nested',
    '~~~md',
    '- [ ] tilde code',
    '~~~',
    '1. [ ] numbered'
  ].join('\n')

  it('ignores fenced code but counts quoted and nested items', () => {
    expect(getTaskLineIndices(md)).toEqual([0, 4, 5, 9])
    expect(getScratchpadChecklistProgress(md)).toEqual({ done: 2, total: 4 })
  })

  it('toggles the correct line, preserving the quote prefix', () => {
    const next = toggleTaskAtLine(md, 4, true)
    expect(next.split('\n')[4]).toBe('> - [x] quoted')
    expect(next.split('\n')[2]).toBe('- [ ] inside code')
  })

  it('reports fully checked only when every real item is checked', () => {
    expect(isScratchpadChecklistFullyChecked('- [x] a\n```\n- [ ] b\n```')).toBe(true)
    expect(isScratchpadChecklistFullyChecked('- [x] a\n- [ ] b')).toBe(false)
    expect(isScratchpadChecklistFullyChecked('no list')).toBe(false)
  })

  it('groups checklist items into per-heading subtrackers while ignoring headings without tasks or inside code', () => {
    const pipelineMd = [
      '- [x] Loose note item',
      '## Concept & Reference',
      '- [x] Moodboard',
      '- [x] Silhouette pass',
      '## Notes Only',
      'Just prose here.',
      '```md',
      '## Fake Heading In Code',
      '- [ ] Fake task',
      '```',
      '### Modeling & Rigging',
      '- [x] High-poly sculpt',
      '- [ ] Low-poly retopo',
      '- [ ] Skinning'
    ].join('\n')

    const subs = getScratchpadSubtrackers(pipelineMd)
    expect(subs).toEqual([
      { headingOrdinal: null, level: 3, title: 'General', done: 1, total: 1 },
      { headingOrdinal: 0, level: 2, title: 'Concept & Reference', done: 2, total: 2 },
      { headingOrdinal: 2, level: 3, title: 'Modeling & Rigging', done: 1, total: 3 }
    ])
  })
})
