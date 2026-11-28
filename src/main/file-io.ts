import { mkdir, readFile, rename, unlink, writeFile } from 'fs/promises'
import { homedir, tmpdir } from 'os'
import { join } from 'path'
import { randomBytes } from 'crypto'
import { DEFAULT_DIR_NAME } from '../shared/constants'

export const DEFAULT_DIR = join(homedir(), 'Documents', DEFAULT_DIR_NAME)

export async function ensureDefaultDir(): Promise<string> {
  await mkdir(DEFAULT_DIR, { recursive: true })
  return DEFAULT_DIR
}

export async function loadProjectFile(filePath: string): Promise<unknown> {
  const text = await readFile(filePath, 'utf-8')
  return JSON.parse(text) as unknown
}

export async function saveProjectFile(filePath: string, data: unknown): Promise<void> {
  const dir = join(filePath, '..')
  await mkdir(dir, { recursive: true })
  const payload = JSON.stringify(data, null, 2)
  const tmpPath = join(tmpdir(), `.projectmapper-${randomBytes(8).toString('hex')}.tmp`)
  try {
    await writeFile(tmpPath, payload, 'utf-8')
    await rename(tmpPath, filePath)
  } catch (err) {
    await unlink(tmpPath).catch(() => {})
    throw err
  }
}
