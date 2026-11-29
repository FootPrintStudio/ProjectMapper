import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  assertProjectPath,
  DEFAULT_DIR,
  describeLoadError,
  ensureDefaultDir,
  loadProjectFile,
  saveProjectFile
} from './file-io'
import { clearRecovery, readRecovery, writeRecovery } from './recovery'
import type { OpenOutcome } from '../shared/ipcTypes'
import {
  addRecentFilePath,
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

let lastRememberedPath: string | null = null

/** Add to the recent list (and rebuild the menu) only when the path actually changes. */
async function rememberFile(filePath: string): Promise<void> {
  if (filePath === lastRememberedPath) return
  try {
    await addRecentFilePath(filePath)
    lastRememberedPath = filePath
    await rebuildApplicationMenu()
  } catch {
    /* recent files are best-effort; never fail an open/save because of them */
  }
}

async function openOutcome(filePath: string): Promise<OpenOutcome> {
  try {
    const data = await loadProjectFile(filePath)
    await rememberFile(filePath)
    return { ok: true, filePath, data }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : describeLoadError(filePath, err) }
  }
}

const isDev = !app.isPackaged

let mainWindow: BrowserWindow | null = null
/** Renderer reports whether it holds unsaved work; the close handler consults this. */
let rendererDirty = false
/** Set once the user confirmed leaving (or there is nothing to lose). */
let allowClose = false
let startupUpdateCheckScheduled = false

function isAllowedExternalUrl(url: string): boolean {
  try {
    const { protocol } = new URL(url)
    return protocol === 'https:' || protocol === 'http:' || protocol === 'mailto:'
  } catch {
    return false
  }
}

function openExternalSafe(url: string): void {
  if (isAllowedExternalUrl(url)) void shell.openExternal(url)
}

/** True only for the app's own renderer page (dev server or bundled index.html). */
function isAppUrl(url: string): boolean {
  try {
    if (isDev && process.env.ELECTRON_RENDERER_URL) {
      return new URL(url).origin === new URL(process.env.ELECTRON_RENDERER_URL).origin
    }
    const appUrl = pathToFileURL(join(__dirname, '../renderer/index.html'))
    const target = new URL(url)
    return target.protocol === 'file:' && target.pathname === appUrl.pathname
  } catch {
    return false
  }
}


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
    icon: isDev ? join(app.getAppPath(), 'build/icon.png') : join(process.resourcesPath, 'icon.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  const contents = mainWindow.webContents
  // Never let the app window navigate away (links in markdown, dropped files, redirects).
  contents.setWindowOpenHandler(({ url }) => {
    openExternalSafe(url)
    return { action: 'deny' }
  })
  contents.on('will-navigate', (event, url) => {
    if (isAppUrl(url)) return
    event.preventDefault()
    openExternalSafe(url)
  })
  contents.on('will-redirect', (event, url) => {
    if (!isAppUrl(url)) event.preventDefault()
  })

  mainWindow.on('close', (event) => {
    if (allowClose || !rendererDirty || contents.isDestroyed() || contents.isCrashed()) return
    event.preventDefault()
    contents.send('app:request-close')
  })

  setDesktopThemeMainWindow(mainWindow)
  setUpdaterMainWindow(mainWindow)

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
    if (!startupUpdateCheckScheduled) {
      startupUpdateCheckScheduled = true
      scheduleStartupUpdateCheck()
    }
  })

  if (isDev && process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
    rendererDirty = false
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
      label: 'Card',
      submenu: [
        {
          label: 'New Task Card',
          accelerator: 'CmdOrCtrl+T',
          click: () => sendMenuAction('add-card', 'task')
        },
        {
          label: 'New Asset Tracker',
          click: () => sendMenuAction('add-card', 'asset')
        },
        {
          label: 'New Design Block',
          click: () => sendMenuAction('add-card', 'design')
        },
        {
          label: 'New Feature Map',
          click: () => sendMenuAction('add-card', 'feature')
        },
        { type: 'separator' },
        {
          label: 'Find Card…',
          accelerator: 'CmdOrCtrl+K',
          click: () => sendMenuAction('find-card')
        },
        { type: 'separator' },
        {
          label: 'Roadmap View',
          accelerator: 'CmdOrCtrl+1',
          click: () => sendMenuAction('switch-tab', 'roadmap')
        },
        {
          label: 'Kanban View',
          accelerator: 'CmdOrCtrl+2',
          click: () => sendMenuAction('switch-tab', 'kanban')
        },
        {
          label: 'Decks View',
          accelerator: 'CmdOrCtrl+3',
          click: () => sendMenuAction('switch-tab', 'decks')
        },
        {
          label: 'Sequence View',
          accelerator: 'CmdOrCtrl+4',
          click: () => sendMenuAction('switch-tab', 'sequence')
        },
        {
          label: 'Card Page View',
          accelerator: 'CmdOrCtrl+5',
          click: () => sendMenuAction('switch-tab', 'card')
        }
      ]
    },
    {
      // Top-level button (no submenu): opens the update dialog right beside the Card menu.
      label: updateMenuLabel(getUpdaterStatus()),
      click: () => sendMenuAction('open-updates')
    }
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function registerIpc(): void {
  ipcMain.handle('file:open-dialog', async (): Promise<OpenOutcome> => {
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
    const outcome = await openOutcome(result.filePaths[0])
    refocusMainWindow()
    return outcome
  })

  ipcMain.handle('file:open-path', async (_event, filePath: string): Promise<OpenOutcome> => {
    let safePath: string
    try {
      safePath = assertProjectPath(filePath, { write: false })
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Invalid file path.' }
    }
    const outcome = await openOutcome(safePath)
    refocusMainWindow()
    return outcome
  })

  // Opens the most recent file that still exists. A corrupt newest file is reported rather
  // than silently replaced by an older project, and the recent list is never wiped.
  ipcMain.handle('file:load-recent', async (): Promise<OpenOutcome> => {
    const paths = await getRecentFilePaths()
    for (const filePath of paths) {
      if (!(await fileExists(filePath))) continue
      return openOutcome(filePath)
    }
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
    const safePath = assertProjectPath(filePath, { write: true })
    await saveProjectFile(safePath, data)
    await rememberFile(safePath)
    return safePath
  })

  ipcMain.handle('app:set-dirty', (_event, dirty: boolean) => {
    rendererDirty = Boolean(dirty)
  })

  // Renderer finished its save/discard flow and wants the window to close.
  ipcMain.handle('app:confirm-close', () => {
    allowClose = true
    mainWindow?.close()
  })

  ipcMain.handle('recovery:write', async (_event, filePath: string | null, data: unknown) => {
    await writeRecovery(typeof filePath === 'string' ? filePath : null, data)
  })
  ipcMain.handle('recovery:get', () => readRecovery())
  ipcMain.handle('recovery:clear', () => clearRecovery())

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
    // The renderer has already run its unsaved-changes flow before asking for this.
    allowClose = true
    quitAndInstall()
  })
  ipcMain.handle('updater:open-releases', () => {
    void shell.openExternal(GITHUB_RELEASES_URL)
  })
}

const gotSingleInstanceLock = app.requestSingleInstanceLock()
if (!gotSingleInstanceLock) {
  // Another instance owns the window (and the files); hand over to it.
  app.quit()
} else {
  app.on('second-instance', () => refocusMainWindow())
}

app.whenReady().then(async () => {
  if (!gotSingleInstanceLock) return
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
    if (BrowserWindow.getAllWindows().length === 0) {
      allowClose = false
      createWindow()
    }
  })
})

app.on('will-quit', () => stopDesktopThemeMonitor())

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    stopDesktopThemeMonitor()
    app.quit()
  }
})
