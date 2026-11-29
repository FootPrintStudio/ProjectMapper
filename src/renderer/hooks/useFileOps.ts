import { useCallback, useEffect, useRef, useState } from 'react'
import { createEmptyProject, parseProjectFile } from '../../shared/projectModel'
import type { ProjectFile } from '../../shared/schema'
import type { OpenOutcome } from '../../shared/ipcTypes'
import { suggestedFileName, titleFromFilePath } from '../../shared/filePath'
import { loadProjectFromData, useProjectStore } from '../store/projectStore'
import { useSearchStore } from '../store/searchStore'
import { useUpdateStore } from '../store/updateStore'
import { requestChoice, requestNotice } from '../store/confirmStore'
import { registerUnsavedGuard } from '../lib/unsavedGuard'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

const AUTO_SAVE_MS = 2500
const SAVED_FADE_MS = 2000
const RECOVERY_MS = 3000

let startupHandled = false

function projectWithTitleFromPath(project: ProjectFile, filePath: string): ProjectFile {
  const title = titleFromFilePath(filePath)
  return title === project.title ? project : { ...project, title }
}

/** Show the result of an open attempt. Returns true when a project was loaded. */
async function applyOpenOutcome(outcome: OpenOutcome): Promise<boolean> {
  if (!outcome) return false
  if (!outcome.ok) {
    await requestNotice(outcome.error, 'Could not open file')
    return false
  }
  try {
    loadProjectFromData(outcome.data, outcome.filePath)
    return true
  } catch (err) {
    await requestNotice(
      `The file could not be read: ${err instanceof Error ? err.message : String(err)}`,
      'Could not open file'
    )
    return false
  }
}

async function offerRecovery(): Promise<void> {
  const recovery = await window.projectMapper.recovery.get()
  if (!recovery) return
  const when = new Date(recovery.savedAt)
  const whenLabel = Number.isNaN(when.getTime()) ? 'a previous session' : when.toLocaleString()
  const name = recovery.filePath ? ` for "${titleFromFilePath(recovery.filePath)}"` : ''
  const choice = await requestChoice(
    `Unsaved work${name} from ${whenLabel} was recovered after the app closed unexpectedly. Restore it?`,
    [
      { id: 'discard', label: 'Discard', variant: 'danger' },
      { id: 'restore', label: 'Restore', variant: 'primary' }
    ],
    'Recover unsaved work'
  )
  if (choice === 'restore') {
    try {
      const project = parseProjectFile(recovery.data)
      if (recovery.filePath) project.title = titleFromFilePath(recovery.filePath)
      useProjectStore.getState().setProject(project, recovery.filePath)
      useProjectStore.setState({ dirty: true })
      return
    } catch {
      await requestNotice('The recovered data was damaged and could not be restored.')
    }
  }
  await window.projectMapper.recovery.clear()
}

export function useFileOps() {
  const project = useProjectStore((s) => s.project)
  const filePath = useProjectStore((s) => s.filePath)
  const dirty = useProjectStore((s) => s.dirty)
  const setProject = useProjectStore((s) => s.setProject)
  const addCard = useProjectStore((s) => s.addCard)
  const setActiveTab = useProjectStore((s) => s.setActiveTab)

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** Saves are serialised so a manual save never silently no-ops behind an in-flight one. */
  const saveChainRef = useRef<Promise<unknown>>(Promise.resolve())
  const wroteRecoveryRef = useRef(false)

  const clearSaveTimers = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    if (fadeTimerRef.current) {
      clearTimeout(fadeTimerRef.current)
      fadeTimerRef.current = null
    }
  }, [])

  const persistToFile = useCallback(
    (path: string, interactive: boolean): Promise<boolean> => {
      const run = async (): Promise<boolean> => {
        setSaveStatus('saving')
        // Write a snapshot, then only record path/title. Edits made while the write was in
        // flight stay in the store and keep the project dirty (never overwritten by the snapshot).
        const snapshot = useProjectStore.getState().project
        try {
          await window.projectMapper.writeFile(path, projectWithTitleFromPath(snapshot, path))
          useProjectStore.getState().markSaved(snapshot, path)
          setSaveStatus('saved')
          if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current)
          fadeTimerRef.current = setTimeout(() => setSaveStatus('idle'), SAVED_FADE_MS)
          return true
        } catch (err) {
          setSaveStatus('error')
          if (interactive) {
            await requestNotice(
              `The project could not be saved: ${err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(err)}`,
              'Save failed'
            )
          }
          return false
        }
      }
      const next = saveChainRef.current.then(run, run)
      saveChainRef.current = next
      return next
    },
    []
  )

  const saveAs = useCallback(async (): Promise<boolean> => {
    clearSaveTimers()
    const state = useProjectStore.getState()
    const suggested = suggestedFileName(
      state.filePath ? titleFromFilePath(state.filePath) : state.project.title
    )
    const path = await window.projectMapper.saveDialog(suggested)
    if (!path) return false
    return persistToFile(path, true)
  }, [clearSaveTimers, persistToFile])

  const save = useCallback(async (): Promise<boolean> => {
    clearSaveTimers()
    const path = useProjectStore.getState().filePath
    if (!path) return saveAs()
    return persistToFile(path, true)
  }, [saveAs, clearSaveTimers, persistToFile])

  /** Save / Discard / Cancel when there is unsaved work. True = safe to continue. */
  const resolveUnsaved = useCallback(async (): Promise<boolean> => {
    if (!useProjectStore.getState().dirty) return true
    const choice = await requestChoice(
      'This project has unsaved changes.',
      [
        { id: 'cancel', label: 'Cancel' },
        { id: 'discard', label: 'Discard changes', variant: 'danger' },
        { id: 'save', label: 'Save', variant: 'primary' }
      ],
      'Unsaved changes'
    )
    if (choice === 'save') return save()
    return choice === 'discard'
  }, [save])

  useEffect(() => {
    registerUnsavedGuard(resolveUnsaved)
    return () => registerUnsavedGuard(null)
  }, [resolveUnsaved])

  const open = useCallback(async () => {
    if (!(await resolveUnsaved())) return
    clearSaveTimers()
    setSaveStatus('idle')
    await applyOpenOutcome(await window.projectMapper.openDialog())
  }, [clearSaveTimers, resolveUnsaved])

  const openPath = useCallback(
    async (path: string) => {
      if (!(await resolveUnsaved())) return
      clearSaveTimers()
      setSaveStatus('idle')
      await applyOpenOutcome(await window.projectMapper.openPath(path))
    },
    [clearSaveTimers, resolveUnsaved]
  )

  const newProject = useCallback(async () => {
    if (!(await resolveUnsaved())) return
    clearSaveTimers()
    setSaveStatus('idle')
    setProject(createEmptyProject(), null)
  }, [setProject, clearSaveTimers, resolveUnsaved])

  // Auto-save (only for projects that already have a file).
  useEffect(() => {
    if (!filePath || !dirty) return

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      void persistToFile(filePath, false)
    }, AUTO_SAVE_MS)

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current)
        saveTimerRef.current = null
      }
    }
  }, [project, filePath, dirty, persistToFile])

  // Tell the main process whether closing would lose work.
  useEffect(() => {
    void window.projectMapper.setDirty(dirty)
  }, [dirty])

  // Crash recovery copy of unsaved work; removed again as soon as the project is clean.
  useEffect(() => {
    if (!dirty) {
      if (wroteRecoveryRef.current) {
        wroteRecoveryRef.current = false
        void window.projectMapper.recovery.clear()
      }
      return
    }
    const t = setTimeout(() => {
      wroteRecoveryRef.current = true
      void window.projectMapper.recovery.write(filePath, project).catch(() => {})
    }, RECOVERY_MS)
    return () => clearTimeout(t)
  }, [project, filePath, dirty])

  // Window close / Quit: ask before losing unsaved work.
  useEffect(() => {
    let busy = false
    return window.projectMapper.onRequestClose(() => {
      if (busy) return
      busy = true
      void (async () => {
        try {
          if (await resolveUnsaved()) {
            await window.projectMapper.recovery.clear()
            await window.projectMapper.confirmClose()
          }
        } finally {
          busy = false
        }
      })()
    })
  }, [resolveUnsaved])

  useEffect(() => {
    const unsub = window.projectMapper.onMenuAction((action, payload) => {
      if (action === 'new') void newProject()
      else if (action === 'open') void open()
      else if (action === 'open-recent' && payload) void openPath(payload)
      else if (action === 'save') void save()
      else if (action === 'save-as') void saveAs()
      else if (action === 'add-card') {
        const cardType =
          payload === 'asset' || payload === 'design' || payload === 'feature'
            ? payload
            : 'task'
        addCard({ cardType })
      } else if (action === 'find-card') useSearchStore.getState().openSearch()
      else if (
        action === 'switch-tab' &&
        (payload === 'roadmap' ||
          payload === 'kanban' ||
          payload === 'decks' ||
          payload === 'sequence' ||
          payload === 'card')
      ) {
        setActiveTab(payload)
      } else if (action === 'open-updates') useUpdateStore.getState().openDialog()
    })
    return unsub
  }, [newProject, open, openPath, save, saveAs, addCard, setActiveTab])

  // Drop a project file onto the window to open it (and never let it navigate the window).
  useEffect(() => {
    const hasFiles = (e: DragEvent) => Boolean(e.dataTransfer?.types.includes('Files'))
    const onDragOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault()
    }
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      const file = e.dataTransfer?.files[0]
      const path = file ? window.projectMapper.getPathForFile(file) : ''
      if (path.toLowerCase().endsWith('.json')) void openPath(path)
      else void requestNotice('Drop a .projectmapper.json file to open it.', 'Cannot open file')
    }
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [openPath])

  // Startup: reopen the most recent project, then offer to restore crash-recovered work.
  useEffect(() => {
    if (startupHandled) return
    startupHandled = true
    void (async () => {
      await applyOpenOutcome(await window.projectMapper.loadRecent())
      await offerRecovery()
    })()
  }, [])

  useEffect(() => () => clearSaveTimers(), [clearSaveTimers])

  return { save, saveAs, open, newProject, filePath, dirty, saveStatus }
}
