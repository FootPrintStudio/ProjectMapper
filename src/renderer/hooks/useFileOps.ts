import { useCallback, useEffect, useRef, useState } from 'react'
import { createEmptyProject } from '../../shared/projectModel'
import { suggestedFileName, titleFromFilePath } from '../../shared/filePath'
import { loadProjectFromData, useProjectStore } from '../store/projectStore'
import { useSearchStore } from '../store/searchStore'
import { useUpdateStore } from '../store/updateStore'
import { requestConfirm } from '../store/confirmStore'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

const AUTO_SAVE_MS = 2500
const SAVED_FADE_MS = 2000

function projectWithTitleFromPath(
  project: ReturnType<typeof useProjectStore.getState>['project'],
  filePath: string
) {
  const title = titleFromFilePath(filePath)
  return title === project.title ? project : { ...project, title }
}

async function writeProjectToPath(
  project: ReturnType<typeof useProjectStore.getState>['project'],
  filePath: string
): Promise<ReturnType<typeof useProjectStore.getState>['project']> {
  const next = projectWithTitleFromPath(project, filePath)
  await window.projectMapper.writeFile(filePath, next)
  return next
}

async function confirmDiscardIfDirty(): Promise<boolean> {
  const { dirty } = useProjectStore.getState()
  if (!dirty) return true
  return requestConfirm('Discard unsaved changes?')
}

export function useFileOps() {
  const project = useProjectStore((s) => s.project)
  const filePath = useProjectStore((s) => s.filePath)
  const dirty = useProjectStore((s) => s.dirty)
  const setProject = useProjectStore((s) => s.setProject)
  const markClean = useProjectStore((s) => s.markClean)
  const addTask = useProjectStore((s) => s.addTask)

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const savingRef = useRef(false)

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
    async (path: string, showStatus: boolean): Promise<boolean> => {
      if (savingRef.current) return false
      savingRef.current = true
      if (showStatus) setSaveStatus('saving')
      try {
        const current = useProjectStore.getState().project
        const next = await writeProjectToPath(current, path)
        const state = useProjectStore.getState()
        if (next !== state.project) {
          state.setProject(next, path)
        } else {
          state.markClean()
        }
        if (showStatus) {
          setSaveStatus('saved')
          fadeTimerRef.current = setTimeout(() => setSaveStatus('idle'), SAVED_FADE_MS)
        }
        return true
      } catch {
        if (showStatus) setSaveStatus('error')
        return false
      } finally {
        savingRef.current = false
      }
    },
    []
  )

  const saveAs = useCallback(async () => {
    clearSaveTimers()
    const suggested = suggestedFileName(
      filePath ? titleFromFilePath(filePath) : project.title
    )
    const path = await window.projectMapper.saveDialog(suggested)
    if (!path) return
    await persistToFile(path, true)
  }, [project.title, filePath, clearSaveTimers, persistToFile])

  const save = useCallback(async () => {
    clearSaveTimers()
    if (!filePath) {
      await saveAs()
      return
    }
    await persistToFile(filePath, true)
  }, [filePath, saveAs, clearSaveTimers, persistToFile])

  const open = useCallback(async () => {
    if (!(await confirmDiscardIfDirty())) return
    clearSaveTimers()
    setSaveStatus('idle')
    const result = await window.projectMapper.openDialog()
    if (!result) return
    loadProjectFromData(result.data, result.filePath)
  }, [clearSaveTimers])

  const openPath = useCallback(
    async (path: string) => {
      if (!(await confirmDiscardIfDirty())) return
      clearSaveTimers()
      setSaveStatus('idle')
      const result = await window.projectMapper.openPath(path)
      if (!result) return
      loadProjectFromData(result.data, result.filePath)
    },
    [clearSaveTimers]
  )

  const newProject = useCallback(async () => {
    if (!(await confirmDiscardIfDirty())) return
    clearSaveTimers()
    setSaveStatus('idle')
    setProject(createEmptyProject(), null)
  }, [setProject, clearSaveTimers])

  useEffect(() => {
    if (!filePath || !dirty) return

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      void persistToFile(filePath, true)
    }, AUTO_SAVE_MS)

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current)
        saveTimerRef.current = null
      }
    }
  }, [project, filePath, dirty, persistToFile])

  useEffect(() => {
    const unsub = window.projectMapper.onMenuAction((action, payload) => {
      if (action === 'new') void newProject()
      else if (action === 'open') void open()
      else if (action === 'open-recent' && payload) void openPath(payload)
      else if (action === 'save') void save()
      else if (action === 'save-as') void saveAs()
      else if (action === 'add-task') addTask()
      else if (action === 'find-task') useSearchStore.getState().openSearch()
      else if (action === 'open-updates') useUpdateStore.getState().openDialog()
    })
    return unsub
  }, [newProject, open, openPath, save, saveAs, addTask])

  useEffect(() => {
    window.projectMapper.loadRecent().then((result) => {
      if (result) loadProjectFromData(result.data, result.filePath)
    })
  }, [])

  useEffect(() => () => clearSaveTimers(), [clearSaveTimers])

  return { save, saveAs, open, newProject, filePath, dirty, saveStatus }
}
