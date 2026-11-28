import { describe, expect, it } from 'vitest'
import {
  getScratchpadChecklistProgress,
  getTaskLineIndices,
  isScratchpadChecklistFullyChecked,
  toggleTaskAtLine
} from './taskLists'

describe('checklist parsing', () => {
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
})
