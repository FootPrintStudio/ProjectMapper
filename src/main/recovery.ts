import { app } from 'electron'
import { readFile, unlink } from 'fs/promises'
import { join } from 'node:path'
import { writeFileAtomic } from './file-io'
import type { RecoverySnapshot } from '../shared/ipcTypes'

function recoveryPath(): string {
  return join(app.getPath('userData'), 'recovery.json')
}

/** Writes/clears are chained so a late write can never resurrect a cleared file. */
let chain: Promise<unknown> = Promise.resolve()
function serial<T>(task: () => Promise<T>): Promise<T> {
  const next = chain.then(task, task)
  chain = next.catch(() => {})
  return next
}

export function writeRecovery(filePath: string | null, data: unknown): Promise<void> {
  return serial(() => writeRecoveryNow(filePath, data))
}

async function writeRecoveryNow(filePath: string | null, data: unknown): Promise<void> {
  const snapshot: RecoverySnapshot = { filePath, savedAt: new Date().toISOString(), data }
  await writeFileAtomic(recoveryPath(), JSON.stringify(snapshot))
}

export async function readRecovery(): Promise<RecoverySnapshot | null> {
  try {
    const parsed = JSON.parse(await readFile(recoveryPath(), 'utf-8')) as RecoverySnapshot
    if (!parsed || typeof parsed !== 'object' || !parsed.data) return null
    return {
      filePath: typeof parsed.filePath === 'string' ? parsed.filePath : null,
      savedAt: String(parsed.savedAt ?? ''),
      data: parsed.data
    }
  } catch {
    return null
  }
}

export function clearRecovery(): Promise<void> {
  return serial(async () => {
    await unlink(recoveryPath()).catch(() => {})
  })
}
