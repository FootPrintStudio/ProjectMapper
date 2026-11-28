import { mkdir, open, readFile, rename, unlink } from 'fs/promises'
import { homedir } from 'os'
import { basename, dirname, isAbsolute, join } from 'path'
import { randomBytes } from 'crypto'
import { DEFAULT_DIR_NAME, FILE_SUFFIX } from '../shared/constants'
import { parseProjectFile } from '../shared/projectModel'

export const DEFAULT_DIR = join(homedir(), 'Documents', DEFAULT_DIR_NAME)

export async function ensureDefaultDir(): Promise<string> {
  await mkdir(DEFAULT_DIR, { recursive: true })
  return DEFAULT_DIR
}

/** Message safe to show the user for a failed read/parse. */
export function describeLoadError(filePath: string, err: unknown): string {
  const name = basename(filePath)
  if (err instanceof SyntaxError) return `"${name}" is not valid JSON (${err.message}).`
  const code = (err as NodeJS.ErrnoException | undefined)?.code
  if (code === 'ENOENT') return `"${name}" no longer exists.`
  if (code === 'EACCES' || code === 'EPERM') return `"${name}" cannot be read (permission denied).`
  const message = err instanceof Error ? err.message : String(err)
  return `"${name}" could not be opened: ${message}`
}

/**
 * Read, parse and validate a project file. Throws with a user-presentable message when the
 * file is unreadable, malformed or from an unsupported schema.
 */
export async function loadProjectFile(filePath: string): Promise<unknown> {
  try {
    const text = await readFile(filePath, 'utf-8')
    const data = JSON.parse(text) as unknown
    parseProjectFile(data)
    return data
  } catch (err) {
    throw new Error(describeLoadError(filePath, err))
  }
}

/** Paths accepted from the renderer: absolute and pointing at a ProjectMapper/JSON file. */
export function assertProjectPath(filePath: unknown, opts: { write: boolean }): string {
  if (typeof filePath !== 'string' || !filePath.trim() || !isAbsolute(filePath)) {
    throw new Error('Invalid file path.')
  }
  if (opts.write ? !filePath.endsWith(FILE_SUFFIX) : !filePath.toLowerCase().endsWith('.json')) {
    throw new Error(
      opts.write ? `Projects must be saved as ${FILE_SUFFIX} files.` : 'Not a project file.'
    )
  }
  return filePath
}

/**
 * Atomic write: the temp file lives next to the target (same filesystem, so rename can't
 * fail with EXDEV), is flushed to disk, then renamed over the original.
 */
export async function writeFileAtomic(filePath: string, payload: string): Promise<void> {
  const dir = dirname(filePath)
  await mkdir(dir, { recursive: true })
  const tmpPath = join(dir, `.${basename(filePath)}.${randomBytes(6).toString('hex')}.tmp`)
  try {
    const handle = await open(tmpPath, 'w')
    try {
      await handle.writeFile(payload, 'utf-8')
      await handle.sync()
    } finally {
      await handle.close()
    }
    await rename(tmpPath, filePath)
  } catch (err) {
    await unlink(tmpPath).catch(() => {})
    throw err
  }
}

export async function saveProjectFile(filePath: string, data: unknown): Promise<void> {
  await writeFileAtomic(filePath, JSON.stringify(data, null, 2))
}
