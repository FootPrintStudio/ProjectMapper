import { mkdtemp, readdir, readFile, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createEmptyProject } from '../shared/projectModel'
import { assertProjectPath, loadProjectFile, saveProjectFile } from './file-io'

let dir: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'pm-test-'))
})
afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('saveProjectFile', () => {
  it('writes atomically next to the target and leaves no temp files', async () => {
    const target = join(dir, 'a.projectmapper.json')
    await saveProjectFile(target, createEmptyProject('A'))
    await saveProjectFile(target, createEmptyProject('B'))
    expect(JSON.parse(await readFile(target, 'utf-8')).title).toBe('B')
    expect(await readdir(dir)).toEqual(['a.projectmapper.json'])
  })
})

describe('loadProjectFile', () => {
  it('returns validated data', async () => {
    const target = join(dir, 'ok.projectmapper.json')
    await saveProjectFile(target, createEmptyProject('OK'))
    expect((await loadProjectFile(target)) as { title: string }).toMatchObject({ title: 'OK' })
  })

  it('reports invalid JSON, bad schema and missing files with readable errors', async () => {
    const bad = join(dir, 'bad.projectmapper.json')
    await writeFile(bad, '{ nope', 'utf-8')
    await expect(loadProjectFile(bad)).rejects.toThrow(/not valid JSON/)

    const wrong = join(dir, 'wrong.projectmapper.json')
    await writeFile(wrong, '{"schema_version": 9}', 'utf-8')
    await expect(loadProjectFile(wrong)).rejects.toThrow(/schema/i)

    await expect(loadProjectFile(join(dir, 'missing.json'))).rejects.toThrow(/no longer exists/)
  })
})

describe('assertProjectPath', () => {
  it('only accepts absolute project paths', () => {
    expect(() => assertProjectPath('relative.projectmapper.json', { write: true })).toThrow()
    expect(() => assertProjectPath('/tmp/evil.txt', { write: true })).toThrow()
    expect(() => assertProjectPath('/tmp/x.json', { write: true })).toThrow()
    expect(assertProjectPath('/tmp/x.projectmapper.json', { write: true })).toBeTruthy()
    expect(() => assertProjectPath('/etc/passwd', { write: false })).toThrow()
    expect(assertProjectPath('/tmp/x.json', { write: false })).toBeTruthy()
  })
})
