import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import CodeMirror from '@uiw/react-codemirror'
import { markdown } from '@codemirror/lang-markdown'
import { EditorView } from '@codemirror/view'
import { CARD_TYPE_LABELS, type CardType } from '../../../shared/schema'
import type { ScratchpadDropData } from '../../dnd/types'
import { scratchpadBasicSetup, scratchpadEditorTheme } from '../../lib/scratchpadEditorTheme'
import { formatTaskUpdatedAt } from '../../lib/formatDate'
import { maybePromptCompleteFromChecklist } from '../../lib/scratchpadCompletePrompt'
import {
  getScratchpadSubtrackers,
  isScratchpadChecklistFullyChecked
} from '../../lib/taskLists'
import {
  readBoolPref,
  SCRATCHPAD_COMPLETE_PROMPT_KEY,
  SCRATCHPAD_SPLIT_KEY,
  writeBoolPref
} from '../../lib/scratchpadPreferences'
import { requestConfirm, useConfirmStore } from '../../store/confirmStore'
import { useProjectStore } from '../../store/projectStore'
import { ScratchpadPreview } from './ScratchpadPreview'

const STARTER_TEMPLATES: Record<CardType, { label: string; body: string }> = {
  task: {
    label: 'Task Breakdown',
    body: [
      '## Objective',
      'Describe the goal and acceptance criteria.',
      '',
      '### Implementation Steps',
      '- [ ] Core implementation',
      '- [ ] Edge cases & validation',
      '- [ ] Verification',
      ''
    ].join('\n')
  },
  asset: {
    label: 'Asset Pipeline',
    body: [
      '## Asset Spec',
      'Dimensions, polycount/resolution budget, and style notes.',
      '',
      '### Concept & Blockout',
      '- [ ] Reference board gathered',
      '- [ ] Greybox / rough pass',
      '',
      '### Production Pass',
      '- [ ] Final geometry / illustration',
      '- [ ] Materials / textures / animation',
      '',
      '### Engine Integration',
      '- [ ] Imported & named cleanly',
      '- [ ] In-scene verification',
      ''
    ].join('\n')
  },
  design: {
    label: 'Design Block Spec',
    body: [
      '## Design Pillar & Intent',
      'Core player/user experience and problem solved.',
      '',
      '## Mechanics & Rules',
      '- Core loop interaction:',
      '- Constraints & edge cases:',
      '',
      '### Open Questions',
      '- [ ] Validate tuning numbers',
      '- [ ] Confirm UI feedback cues',
      ''
    ].join('\n')
  },
  feature: {
    label: 'Feature Map Hub',
    body: [
      '## Feature Overview',
      'High-level scope, user flow, and linked cards.',
      '',
      '### Systems & Engineering',
      '- [ ] Data model & state',
      '- [ ] UI & interaction flow',
      '',
      '### Content & Polish',
      '- [ ] Art / audio assets integrated',
      '- [ ] Playtest & sign-off',
      ''
    ].join('\n')
  }
}

interface ScratchpadProps {
  cardId: string
  scope?: 'panel' | 'page'
}

export function Scratchpad({ cardId, scope = 'panel' }: ScratchpadProps) {
  const project = useProjectStore((s) => s.project)
  const linkRelated = useProjectStore((s) => s.linkRelated)
  const card = project.cards.find((c) => c.id === cardId)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(card?.scratchpad ?? '')
  const [embedPickerOpen, setEmbedPickerOpen] = useState(false)
  const [splitPreview, setSplitPreview] = useState(() =>
    readBoolPref(SCRATCHPAD_SPLIT_KEY, scope === 'page')
  )
  const [completePrompt, setCompletePrompt] = useState(() =>
    readBoolPref(SCRATCHPAD_COMPLETE_PROMPT_KEY, true)
  )

  const dropData: ScratchpadDropData = { kind: 'scratchpad-drop', targetCardId: cardId }
  const { setNodeRef: setDropRef, isOver: isOverDrop } = useDroppable({
    id: `scratchpad-drop-${scope}-${cardId}`,
    data: dropData
  })

  const draftRef = useRef(draft)
  draftRef.current = draft
  const editingRef = useRef(editing)
  editingRef.current = editing
  const baselineRef = useRef(card?.scratchpad ?? '')
  const lastCommittedRef = useRef(card?.scratchpad ?? '')

  const commit = useCallback(
    (text: string): boolean => {
      const state = useProjectStore.getState()
      const current = state.project.cards.find((c) => c.id === cardId)
      if (!current || current.scratchpad === text) return false
      lastCommittedRef.current = text
      state.updateCard(cardId, { scratchpad: text })
      return true
    },
    [cardId]
  )

  useEffect(() => {
    const current = useProjectStore.getState().project.cards.find((c) => c.id === cardId)
    const initial = current?.scratchpad ?? ''
    lastCommittedRef.current = initial
    setDraft(initial)
    setEditing(false)
    setEmbedPickerOpen(false)
    return () => {
      if (editingRef.current) commit(draftRef.current)
    }
  }, [cardId, commit])

  // Sync draft when external mutations (e.g. dropping a card into the scratchpad) arrive.
  useEffect(() => {
    const incoming = card?.scratchpad ?? ''
    if (!editing) {
      setDraft(incoming)
      lastCommittedRef.current = incoming
    } else if (incoming !== lastCommittedRef.current && incoming !== draftRef.current) {
      setDraft(incoming)
      lastCommittedRef.current = incoming
    }
  }, [card?.scratchpad, editing])

  const startEditing = () => {
    baselineRef.current = card?.scratchpad ?? ''
    setEditing(true)
  }

  const promptIfCompleted = useCallback(
    (before: string, after: string) => {
      if (!isScratchpadChecklistFullyChecked(before) && isScratchpadChecklistFullyChecked(after)) {
        void maybePromptCompleteFromChecklist(cardId, after)
      }
    },
    [cardId]
  )

  const saveAndClose = useCallback(() => {
    commit(draftRef.current)
    setEditing(false)
    setEmbedPickerOpen(false)
    promptIfCompleted(baselineRef.current, draftRef.current)
  }, [commit, promptIfCompleted])

  const cancelEditing = useCallback(async () => {
    if (draftRef.current !== baselineRef.current) {
      const ok = await requestConfirm('Discard your scratchpad edits?')
      if (!ok) return
    }
    commit(baselineRef.current)
    setDraft(baselineRef.current)
    setEditing(false)
    setEmbedPickerOpen(false)
  }, [commit])

  const handlePreviewChange = useCallback(
    (text: string) => {
      const before =
        useProjectStore.getState().project.cards.find((c) => c.id === cardId)?.scratchpad ?? ''
      commit(text)
      if (editingRef.current) setDraft(text)
      promptIfCompleted(before, text)
    },
    [commit, promptIfCompleted, cardId]
  )

  useEffect(() => {
    if (!editing) return
    const t = setTimeout(() => commit(draft), 500)
    return () => clearTimeout(t)
  }, [draft, editing, commit])

  useEffect(() => {
    if (!editing) return
    const onKey = (e: KeyboardEvent) => {
      if (useConfirmStore.getState().open) return
      if (e.key === 'Escape') {
        e.preventDefault()
        saveAndClose()
      }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        saveAndClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing, saveAndClose])

  const toggleSplitPreview = () => {
    setSplitPreview((prev) => {
      const next = !prev
      writeBoolPref(SCRATCHPAD_SPLIT_KEY, next)
      return next
    })
  }

  const toggleCompletePrompt = () => {
    setCompletePrompt((prev) => {
      const next = !prev
      writeBoolPref(SCRATCHPAD_COMPLETE_PROMPT_KEY, next)
      return next
    })
  }

  const appendSnippet = (snippet: string) => {
    const base = editing ? draft : (card?.scratchpad ?? '')
    const trimmed = base.trimEnd()
    const next = trimmed ? `${trimmed}\n\n${snippet}` : snippet
    setDraft(next)
    if (!editing) {
      baselineRef.current = card?.scratchpad ?? ''
      setEditing(true)
    }
    commit(next)
  }

  const insertCardEmbed = (targetId: string) => {
    const target = project.cards.find((c) => c.id === targetId)
    if (!target) return
    const safeTitle = target.title.replace(/[[\]]/g, '').trim() || 'Card'
    appendSnippet(`- [${safeTitle}](pm-card://${target.id})`)
    linkRelated(cardId, target.id)
    setEmbedPickerOpen(false)
  }

  const activeSource = editing ? draft : (card?.scratchpad ?? '')
  const subtrackers = useMemo(() => getScratchpadSubtrackers(activeSource), [activeSource])
  const otherCards = useMemo(
    () => project.cards.filter((c) => c.id !== cardId),
    [project.cards, cardId]
  )

  if (!card) return null

  const updatedLabel = formatTaskUpdatedAt(card.updated_at)
  const editorExtensions = [
    markdown(),
    scratchpadEditorTheme,
    EditorView.lineWrapping
  ]
  const starter = STARTER_TEMPLATES[card.card_type]

  return (
    <div
      ref={setDropRef}
      className={`scratchpad ${scope === 'page' ? 'scratchpad--page' : ''} ${isOverDrop ? 'drop-target--over' : ''}`}
    >
      <div className="panel-bar panel-bar--stacked">
        <div className="panel-bar__lead">
          <strong className="panel-bar__title">
            Scratchpad &amp; Subtrackers
          </strong>
          <span className="panel-bar__meta">
            {updatedLabel ? `Updated ${updatedLabel} · ` : ''}
            Drop any card here to embed
          </span>
        </div>
        <div className="panel-bar__actions">
          {card.card_type === 'task' && (
            <label className="panel-bar__toggle" title="When all checklist items are checked">
              <input
                type="checkbox"
                checked={completePrompt}
                onChange={toggleCompletePrompt}
              />
              Ask when done
            </label>
          )}
          {editing && (
            <button
              type="button"
              className={`btn btn--sm ${splitPreview ? 'btn--active' : ''}`}
              onClick={toggleSplitPreview}
            >
              Split preview
            </button>
          )}
          {editing ? (
            <>
              <button type="button" className="btn btn--sm btn--primary" onClick={saveAndClose}>
                Done (Ctrl+Enter)
              </button>
              <button
                type="button"
                className="btn btn--sm"
                title="Discard everything typed since you started editing"
                onClick={() => void cancelEditing()}
              >
                Cancel
              </button>
            </>
          ) : (
            <button type="button" className="btn btn--sm btn--primary" onClick={startEditing}>
              Edit Scratchpad
            </button>
          )}
        </div>
      </div>

      {/* Formatting & Starter Template Bar */}
      {(editing || !activeSource.trim()) && (
        <div className="scratchpad__toolbar">
          <button
            type="button"
            className="btn btn--sm"
            onClick={() =>
              appendSnippet('### Subtracker Name\n- [ ] Step 1\n- [ ] Step 2\n')
            }
          >
            + Subtracker
          </button>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => appendSnippet('- [ ] Checklist item\n')}
          >
            + Checklist
          </button>
          {otherCards.length > 0 && (
            <div className="scratchpad__embed-picker-wrap">
              <button
                type="button"
                className={`btn btn--sm ${embedPickerOpen ? 'btn--active' : ''}`}
                onClick={() => setEmbedPickerOpen((v) => !v)}
              >
                + Embed Card
              </button>
              {embedPickerOpen && (
                <div className="scratchpad__embed-dropdown">
                  {otherCards.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="scratchpad__embed-option"
                      onClick={() => insertCardEmbed(c.id)}
                    >
                      <span className="scratchpad__embed-type">
                        {CARD_TYPE_LABELS[c.card_type]}
                      </span>
                      <span className="scratchpad__embed-name">{c.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {!activeSource.trim() && (
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => appendSnippet(starter.body)}
              title={`Insert ${starter.label} markdown template`}
            >
              Template: {starter.label}
            </button>
          )}
        </div>
      )}

      {/* Subtracker Progress Strip */}
      {subtrackers.length > 0 && (
        <div className="subtracker-strip">
          {subtrackers.map((sub, idx) => {
            const pct = Math.round((sub.done / sub.total) * 100)
            const done = sub.done === sub.total
            return (
              <div
                key={`${sub.headingOrdinal ?? 'pre'}-${idx}`}
                className={`subtracker-chip ${done ? 'subtracker-chip--done' : ''}`}
                title={`${sub.title}: ${sub.done} of ${sub.total} (${pct}%)`}
              >
                <div className="subtracker-chip__top">
                  <span className="subtracker-chip__title">{sub.title}</span>
                  <span className="subtracker-chip__count">
                    {sub.done}/{sub.total}
                  </span>
                </div>
                <div className="subtracker-chip__bar">
                  <div className="subtracker-chip__fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className={`scratchpad__body ${editing && splitPreview ? 'scratchpad__body--split' : ''}`}>
        {editing ? (
          splitPreview ? (
            <div className="scratchpad__split">
              <div className="scratchpad__editor">
                <CodeMirror
                  value={draft}
                  height="100%"
                  theme="none"
                  basicSetup={scratchpadBasicSetup}
                  extensions={editorExtensions}
                  onChange={setDraft}
                />
              </div>
              <div className="scratchpad__preview-pane">
                <ScratchpadPreview
                  markdown={draft}
                  onMarkdownChange={handlePreviewChange}
                  scope={scope}
                />
              </div>
            </div>
          ) : (
            <div className="scratchpad__editor">
              <CodeMirror
                value={draft}
                height="100%"
                theme="none"
                basicSetup={scratchpadBasicSetup}
                extensions={editorExtensions}
                onChange={setDraft}
              />
            </div>
          )
        ) : activeSource.trim() ? (
          <ScratchpadPreview
            markdown={card.scratchpad}
            onMarkdownChange={handlePreviewChange}
            scope={scope}
          />
        ) : (
          <div className="scratchpad__empty">
            <p>
              No planning notes or subtrackers yet. Click <strong>Edit Scratchpad</strong>, drop a
              card here to reference it, or start from the{' '}
              <strong>{starter.label}</strong> template above.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
