import { useCallback, useEffect, useRef, useState } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { markdown } from '@codemirror/lang-markdown'
import { EditorView } from '@codemirror/view'
import { scratchpadBasicSetup, scratchpadEditorTheme } from '../../lib/scratchpadEditorTheme'
import { formatTaskUpdatedAt } from '../../lib/formatDate'
import { maybePromptCompleteFromChecklist } from '../../lib/scratchpadCompletePrompt'
import { isScratchpadChecklistFullyChecked } from '../../lib/taskLists'
import {
  readBoolPref,
  SCRATCHPAD_COMPLETE_PROMPT_KEY,
  SCRATCHPAD_SPLIT_KEY,
  writeBoolPref
} from '../../lib/scratchpadPreferences'
import { requestConfirm, useConfirmStore } from '../../store/confirmStore'
import { useProjectStore } from '../../store/projectStore'
import { ScratchpadPreview } from './ScratchpadPreview'

interface ScratchpadProps {
  taskId: string
}

export function Scratchpad({ taskId }: ScratchpadProps) {
  const task = useProjectStore((s) => s.project.tasks.find((t) => t.id === taskId))
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(task?.scratchpad ?? '')
  const [splitPreview, setSplitPreview] = useState(() =>
    readBoolPref(SCRATCHPAD_SPLIT_KEY, false)
  )
  const [completePrompt, setCompletePrompt] = useState(() =>
    readBoolPref(SCRATCHPAD_COMPLETE_PROMPT_KEY, true)
  )

  const draftRef = useRef(draft)
  draftRef.current = draft
  const editingRef = useRef(editing)
  editingRef.current = editing
  /** Scratchpad text when editing began; Cancel restores it. */
  const baselineRef = useRef(task?.scratchpad ?? '')

  /** Write text to the task. Returns true when it actually changed. */
  const commit = useCallback(
    (text: string): boolean => {
      const state = useProjectStore.getState()
      const current = state.project.tasks.find((t) => t.id === taskId)
      if (!current || current.scratchpad === text) return false
      state.updateTask(taskId, { scratchpad: text })
      return true
    },
    [taskId]
  )

  // Switching tasks or closing the panel: flush anything typed since the last auto-commit.
  useEffect(() => {
    const current = useProjectStore.getState().project.tasks.find((t) => t.id === taskId)
    setDraft(current?.scratchpad ?? '')
    setEditing(false)
    return () => {
      if (editingRef.current) commit(draftRef.current)
    }
  }, [taskId, commit])

  useEffect(() => {
    if (!editing) {
      setDraft(task?.scratchpad ?? '')
    }
  }, [task?.scratchpad, editing])

  const startEditing = () => {
    baselineRef.current = task?.scratchpad ?? ''
    setEditing(true)
  }

  /** Ask to complete the task only when the checklist *becomes* fully checked. */
  const promptIfCompleted = useCallback(
    (before: string, after: string) => {
      if (!isScratchpadChecklistFullyChecked(before) && isScratchpadChecklistFullyChecked(after)) {
        void maybePromptCompleteFromChecklist(taskId, after)
      }
    },
    [taskId]
  )

  const saveAndClose = useCallback(() => {
    commit(draftRef.current)
    setEditing(false)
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
  }, [commit])

  const handlePreviewChange = useCallback(
    (text: string) => {
      const before = useProjectStore.getState().project.tasks.find((t) => t.id === taskId)?.scratchpad ?? ''
      commit(text)
      if (editingRef.current) setDraft(text)
      promptIfCompleted(before, text)
    },
    [commit, promptIfCompleted, taskId]
  )

  // Edits are auto-committed (so autosave and crash recovery see them) but never prompt.
  useEffect(() => {
    if (!editing) return
    const t = setTimeout(() => commit(draft), 500)
    return () => clearTimeout(t)
  }, [draft, editing, commit])

  useEffect(() => {
    if (!editing) return
    const onKey = (e: KeyboardEvent) => {
      if (useConfirmStore.getState().open) return
      // Escape keeps your work (same as Done); use Cancel to discard edits.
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

  if (!task) return null

  const updatedLabel = formatTaskUpdatedAt(task.updated_at)
  const editorExtensions = [
    markdown(),
    scratchpadEditorTheme,
    ...(splitPreview ? [EditorView.lineWrapping] : [])
  ]

  return (
    <div className="scratchpad">
      <div className="panel-bar panel-bar--stacked">
        <div className="panel-bar__lead">
          <strong className="panel-bar__title">Scratchpad</strong>
          {updatedLabel && (
            <span className="panel-bar__meta">Task updated {updatedLabel}</span>
          )}
        </div>
        <div className="panel-bar__actions">
          <label className="panel-bar__toggle" title="When all checklist items are checked">
            <input
              type="checkbox"
              checked={completePrompt}
              onChange={toggleCompletePrompt}
            />
            Ask when done
          </label>
          {editing && (
            <button
              type="button"
              className={`btn ${splitPreview ? 'btn--active' : ''}`}
              onClick={toggleSplitPreview}
            >
              Split preview
            </button>
          )}
          {editing ? (
            <>
              <button type="button" className="btn btn--primary" onClick={saveAndClose}>
                Done (Ctrl+Enter / Esc)
              </button>
              <button
                type="button"
                className="btn"
                title="Discard everything typed since you started editing"
                onClick={() => void cancelEditing()}
              >
                Cancel
              </button>
            </>
          ) : (
            <button type="button" className="btn" onClick={startEditing}>
              Edit
            </button>
          )}
        </div>
      </div>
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
                <ScratchpadPreview markdown={draft} onMarkdownChange={handlePreviewChange} />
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
        ) : (
          <ScratchpadPreview
            markdown={task.scratchpad}
            onMarkdownChange={handlePreviewChange}
          />
        )}
      </div>
    </div>
  )
}
