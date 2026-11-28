import { app } from 'electron'
import { access, readFile, writeFile } from 'fs/promises'
import { constants } from 'fs'
import { join } from 'node:path'

const MAX_RECENT = 5

interface RecentState {
  recentFilePaths?: string[]
  lastFilePath?: string | null
}

function recentFilePath(): string {
  return join(app.getPath('userData'), 'recent.json')
}

async function readState(): Promise<RecentState | null> {
  try {
    const text = await readFile(recentFilePath(), 'utf-8')
    return JSON.parse(text) as RecentState
  } catch {
    return null
  }
}

async function writePaths(paths: string[]): Promise<void> {
  const deduped = paths.filter((p, i) => p.trim() && paths.indexOf(p) === i).slice(0, MAX_RECENT)
  await writeFile(
    recentFilePath(),
    JSON.stringify({ recentFilePaths: deduped } satisfies RecentState, null, 2),
    'utf-8'
  )
}

export async function getRecentFilePaths(): Promise<string[]> {
  const state = await readState()
  if (!state) return []
  if (Array.isArray(state.recentFilePaths)) {
    return state.recentFilePaths.filter((p) => typeof p === 'string' && p.trim()).slice(0, MAX_RECENT)
  }
  const legacy = state.lastFilePath
  return legacy && legacy.trim() ? [legacy] : []
}

export async function getLastFilePath(): Promise<string | null> {
  const paths = await getRecentFilePaths()
  return paths[0] ?? null
}

export async function addRecentFilePath(filePath: string): Promise<void> {
  const trimmed = filePath.trim()
  if (!trimmed) return
  const existing = await getRecentFilePaths()
  const next = [trimmed, ...existing.filter((p) => p !== trimmed)].slice(0, MAX_RECENT)
  await writePaths(next)
}

/** @deprecated Use addRecentFilePath */
export async function setLastFilePath(filePath: string): Promise<void> {
  await addRecentFilePath(filePath)
}

export async function clearLastFilePath(): Promise<void> {
  await writePaths([])
}

export async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path, constants.R_OK)
    return true
  } catch {
    return false
  }
}

export interface RecentFileEntry {
  path: string
  exists: boolean
}

export async function listRecentFiles(): Promise<RecentFileEntry[]> {
  const paths = await getRecentFilePaths()
  return Promise.all(
    paths.map(async (path) => ({ path, exists: await fileExists(path) }))
  )
}
