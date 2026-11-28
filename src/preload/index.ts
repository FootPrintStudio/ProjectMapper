import { contextBridge, ipcRenderer } from 'electron'
import type { DesktopThemeSnapshot, ThemePreference } from '../shared/desktopTheme'
import type { UpdaterStatus } from '../shared/updaterTypes'

export type MenuAction =
  | 'new'
  | 'open'
  | 'open-recent'
  | 'save'
  | 'save-as'
  | 'add-task'
  | 'find-task'
  | 'open-updates'

export interface OpenResult {
  filePath: string
  data: unknown
}

const api = {
  loadRecent: (): Promise<OpenResult | null> => ipcRenderer.invoke('file:load-recent'),
  openDialog: (): Promise<OpenResult | null> => ipcRenderer.invoke('file:open-dialog'),
  openPath: (filePath: string): Promise<OpenResult | null> =>
    ipcRenderer.invoke('file:open-path', filePath),
  saveDialog: (suggestedName?: string): Promise<string | null> =>
    ipcRenderer.invoke('file:save-dialog', suggestedName),
  writeFile: (filePath: string, data: unknown): Promise<string> =>
    ipcRenderer.invoke('file:write', filePath, data),
  showInFolder: (filePath: string): Promise<void> =>
    ipcRenderer.invoke('shell:show-item-in-folder', filePath),
  focusWindow: (): Promise<void> => ipcRenderer.invoke('window:focus'),
  onMenuAction: (callback: (action: MenuAction, payload?: string) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, action: MenuAction, payload?: string) =>
      callback(action, payload)
    ipcRenderer.on('menu-action', handler)
    return () => ipcRenderer.removeListener('menu-action', handler)
  },
  updater: {
    getState: () => ipcRenderer.invoke('updater:get-state') as Promise<UpdaterStatus>,
    check: () => ipcRenderer.invoke('updater:check') as Promise<UpdaterStatus>,
    download: () => ipcRenderer.invoke('updater:download') as Promise<UpdaterStatus>,
    quitAndInstall: () => ipcRenderer.invoke('updater:quit-and-install') as Promise<void>,
    openReleases: () => ipcRenderer.invoke('updater:open-releases') as Promise<void>,
    onStatus: (callback: (status: UpdaterStatus) => void) => {
      const listener = (_e: unknown, status: UpdaterStatus) => callback(status)
      ipcRenderer.on('updater:status', listener)
      return () => {
        ipcRenderer.removeListener('updater:status', listener)
      }
    }
  },
  desktopTheme: {
    get: (preference: ThemePreference) =>
      ipcRenderer.invoke('desktop-theme:get', preference) as Promise<DesktopThemeSnapshot>,
    onChanged: (callback: () => void) => {
      const listener = () => callback()
      ipcRenderer.on('desktop-theme:changed', listener)
      return () => {
        ipcRenderer.removeListener('desktop-theme:changed', listener)
      }
    }
  }
}

contextBridge.exposeInMainWorld('projectMapper', api)

export type ProjectMapperApi = typeof api
