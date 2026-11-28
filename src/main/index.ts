import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron'
import { basename, join } from 'node:path'
import { DEFAULT_DIR, ensureDefaultDir, loadProjectFile, saveProjectFile } from './file-io'
import {
  addRecentFilePath,
  clearLastFilePath,
  fileExists,
  getRecentFilePaths,
  listRecentFiles
} from './recent-file'
import { FILE_SUFFIX } from '../shared/constants'
import type { ThemePreference } from '../shared/desktopTheme'
import {
  readDesktopTheme,
  setDesktopThemeMainWindow,
  startDesktopThemeMonitor,
  stopDesktopThemeMonitor
} from './services/desktopTheme'
import { GITHUB_RELEASES_URL, type UpdaterStatus } from '../shared/updaterTypes'
import {
  checkForUpdates,
  downloadUpdate,
  getUpdaterStatus,
  initUpdater,
  quitAndInstall,
  scheduleStartupUpdateCheck,
  setUpdaterMainWindow,
  setUpdaterStatusListener
} from './services/updater'

async function rememberFile(filePath: string): Promise<void> {
  await addRecentFilePath(filePath)
  await rebuildApplicationMenu()
}

let mainWindow: BrowserWindow | null = null

const isDev = !app.isPackaged

function refocusMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.focus()
  mainWindow.webContents.focus()
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  setDesktopThemeMainWindow(mainWindow)
  setUpdaterMainWindow(mainWindow)

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
    scheduleStartupUpdateCheck()
  })

  if (isDev && process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
    setDesktopThemeMainWindow(null)
    setUpdaterMainWindow(null)
  })
}

function sendMenuAction(action: string, payload?: string): void {
  mainWindow?.webContents.send('menu-action', action, payload)
}

/** Label for the top-level Update menu button; flags pending/ready updates with a dot. */
function updateMenuLabel(status: UpdaterStatus): string {
  switch (status.phase) {
    case 'available':
      return 'Update ●'
    case 'downloading':
      return `Updating… ${Math.round(status.percent ?? 0)}%`
    case 'downloaded':
      return 'Restart to Update ●'
    default:
      return 'Update'
  }
}

async function rebuildApplicationMenu(): Promise<void> {
  const recent = await listRecentFiles()
  const recentSubmenu: Electron.MenuItemConstructorOptions[] =
    recent.length > 0
      ? recent.map(({ path, exists }) => ({
          label: basename(path),
          enabled: exists,
          click: () => sendMenuAction('open-recent', path)
        }))
      : [{ label: 'No recent files', enabled: false }]

  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'File',
      submenu: [
        { label: 'New', accelerator: 'CmdOrCtrl+N', click: () => sendMenuAction('new') },
        { label: 'Open…', accelerator: 'CmdOrCtrl+O', click: () => sendMenuAction('open') },
        { label: 'Open Recent', submenu: recentSubmenu },
        { label: 'Save', accelerator: 'CmdOrCtrl+S', click: () => sendMenuAction('save') },
        {
          label: 'Save As…',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => sendMenuAction('save-as')
        },
        { type: 'separator' },
        { label: 'Quit', accelerator: 'CmdOrCtrl+Q', click: () => app.quit() }
      ]
    },
    {
      label: 'Task',
      submenu: [
        { label: 'Add task', accelerator: 'CmdOrCtrl+T', click: () => sendMenuAction('add-task') },
        { label: 'Find task…', accelerator: 'CmdOrCtrl+K', click: () => sendMenuAction('find-task') }
      ]
    },
    {
      // Top-level button (no submenu): opens the update dialog right beside the Task menu.
      label: updateMenuLabel(getUpdaterStatus()),
      click: () => sendMenuAction('open-updates')
    }
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function registerIpc(): void {
  ipcMain.handle('file:open-dialog', async () => {
    await ensureDefaultDir()
    const result = await dialog.showOpenDialog(mainWindow!, {
      title: 'Open project',
      defaultPath: DEFAULT_DIR,
      properties: ['openFile'],
      filters: [
        { name: 'ProjectMapper files', extensions: ['projectmapper.json', 'json'] },
        { name: 'All files', extensions: ['*'] }
      ]
    })
    if (result.canceled || result.filePaths.length === 0) {
      refocusMainWindow()
      return null
    }
    const filePath = result.filePaths[0]
    const data = await loadProjectFile(filePath)
    await rememberFile(filePath)
    refocusMainWindow()
    return { filePath, data }
  })

  ipcMain.handle('file:open-path', async (_event, filePath: string) => {
    if (!filePath || !(await fileExists(filePath))) {
      refocusMainWindow()
      return null
    }
    try {
      const data = await loadProjectFile(filePath)
      await rememberFile(filePath)
      refocusMainWindow()
      return { filePath, data }
    } catch {
      refocusMainWindow()
      return null
    }
  })

  ipcMain.handle('file:load-recent', async () => {
    const paths = await getRecentFilePaths()
    for (const filePath of paths) {
      if (!(await fileExists(filePath))) continue
      try {
        const data = await loadProjectFile(filePath)
        return { filePath, data }
      } catch {
        continue
      }
    }
    await clearLastFilePath()
    return null
  })

  ipcMain.handle('file:save-dialog', async (_event, suggestedName?: string) => {
    await ensureDefaultDir()
    const result = await dialog.showSaveDialog(mainWindow!, {
      title: 'Save project',
      defaultPath: join(DEFAULT_DIR, suggestedName ?? `untitled${FILE_SUFFIX}`),
      filters: [{ name: 'ProjectMapper files', extensions: ['projectmapper.json'] }]
    })
    if (result.canceled || !result.filePath) {
      refocusMainWindow()
      return null
    }
    let filePath = result.filePath
    if (!filePath.endsWith(FILE_SUFFIX)) {
      filePath = filePath.replace(/\.json$/, '') + FILE_SUFFIX
      if (!filePath.endsWith(FILE_SUFFIX)) filePath += FILE_SUFFIX
    }
    return filePath
  })

  ipcMain.handle('file:write', async (_event, filePath: string, data: unknown) => {
    await saveProjectFile(filePath, data)
    await rememberFile(filePath)
    return filePath
  })

  ipcMain.handle('shell:show-item-in-folder', async (_event, filePath: string) => {
    shell.showItemInFolder(filePath)
  })

  ipcMain.handle('window:focus', () => {
    refocusMainWindow()
  })

  ipcMain.handle('desktop-theme:get', (_event, preference: ThemePreference) =>
    readDesktopTheme(preference ?? 'desktop')
  )

  ipcMain.handle('updater:get-state', () => getUpdaterStatus())
  ipcMain.handle('updater:check', () => checkForUpdates())
  ipcMain.handle('updater:download', () => downloadUpdate())
  ipcMain.handle('updater:quit-and-install', () => {
    quitAndInstall()
  })
  ipcMain.handle('updater:open-releases', () => {
    void shell.openExternal(GITHUB_RELEASES_URL)
  })
}

app.whenReady().then(async () => {
  registerIpc()
  startDesktopThemeMonitor()
  initUpdater()
  // Relabel the menu button only when the label itself changes (progress ticks rebuild at most per percent).
  let lastUpdateLabel = updateMenuLabel(getUpdaterStatus())
  setUpdaterStatusListener((status) => {
    const label = updateMenuLabel(status)
    if (label === lastUpdateLabel) return
    lastUpdateLabel = label
    void rebuildApplicationMenu()
  })
  await rebuildApplicationMenu()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  stopDesktopThemeMonitor()
  if (process.platform !== 'darwin') app.quit()
})
