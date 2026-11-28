import { useCallback, useEffect, useState } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { markdown } from '@codemirror/lang-markdown'
import { EditorView } from '@codemirror/view'
import { scratchpadBasicSetup, scratchpadEditorTheme } from '../../lib/scratchpadEditorTheme'
import { formatTaskUpdatedAt } from '../../lib/formatDate'
import { maybePromptCompleteFromChecklist } from '../../lib/scratchpadCompletePrompt'
import {
  readBoolPref,
  SCRATCHPAD_COMPLETE_PROMPT_KEY,
  SCRATCHPAD_SPLIT_KEY,
  writeBoolPref
} from '../../lib/scratchpadPreferences'
import { useProjectStore } from '../../store/projectStore'
import { ScratchpadPreview } from './ScratchpadPreview'

interface ScratchpadProps {
  taskId: string
}

export function Scratchpad({ taskId }: ScratchpadProps) {
  const task = useProjectStore((s) => s.project.tasks.find((t) => t.id === taskId))
  const updateTask = useProjectStore((s) => s.updateTask)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(task?.scratchpad ?? '')
  const [splitPreview, setSplitPreview] = useState(() =>
    readBoolPref(SCRATCHPAD_SPLIT_KEY, false)
  )
  const [completePrompt, setCompletePrompt] = useState(() =>
    readBoolPref(SCRATCHPAD_COMPLETE_PROMPT_KEY, true)
  )

  useEffect(() => {
    setDraft(task?.scratchpad ?? '')
    setEditing(false)
  }, [taskId])

  useEffect(() => {
    if (!editing) {
      setDraft(task?.scratchpad ?? '')
    }
  }, [task?.scratchpad, editing])

  const applyScratchpad = useCallback(
    (markdown: string, promptComplete = true) => {
      if (!task || markdown === task.scratchpad) {
        if (promptComplete) void maybePromptCompleteFromChecklist(taskId, markdown)
        return
      }
      updateTask(taskId, { scratchpad: markdown })
      setDraft(markdown)
      if (promptComplete) void maybePromptCompleteFromChecklist(taskId, markdown)
    },
    [task, taskId, updateTask]
  )

  const persistDraft = useCallback(() => {
    applyScratchpad(draft)
  }, [applyScratchpad, draft])

  const saveAndClose = useCallback(() => {
    persistDraft()
    setEditing(false)
  }, [persistDraft])

  const handlePreviewChange = useCallback(
    (markdown: string) => {
      applyScratchpad(markdown)
    },
    [applyScratchpad]
  )

  useEffect(() => {
    if (!editing) return
    const t = setTimeout(persistDraft, 500)
    return () => clearTimeout(t)
  }, [draft, editing, persistDraft])

  useEffect(() => {
    if (!editing) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDraft(task?.scratchpad ?? '')
        setEditing(false)
      }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        saveAndClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing, saveAndClose, task?.scratchpad])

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
                Done (Ctrl+Enter)
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setDraft(task.scratchpad)
                  setEditing(false)
                }}
              >
                Cancel
              </button>
            </>
          ) : (
            <button type="button" className="btn" onClick={() => setEditing(true)}>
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
