import type { ProjectFile } from './schema'

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function shuffle<T>(items: T[]): T[] {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function fixDuplicateInts(values: number[], min: number, max: number): number[] {
  const arr = values.slice()
  const order = arr.map((_, i) => i).sort((a, b) => arr[a] - arr[b])
  for (let k = 1; k < order.length; k++) {
    const i = order[k]
    const prev = order[k - 1]
    if (arr[i] <= arr[prev]) arr[i] = Math.min(max, arr[prev] + 1)
  }
  for (let k = order.length - 2; k >= 0; k--) {
    const i = order[k]
    const next = order[k + 1]
    if (arr[i] >= arr[next]) arr[i] = Math.max(min, arr[next] - 1)
  }
  return arr
}

function spreadRandom(count: number, min: number, max: number): number[] {
  if (count <= 0) return []
  if (count === 1) return [Math.round((min + max) / 2)]

  const span = max - min
  if (count > span + 1) {
    return shuffle(
      Array.from({ length: count }, (_, i) =>
        Math.round(min + (i * span) / (count - 1))
      )
    )
  }

  const binSize = span / count
  const values = Array.from({ length: count }, (_, i) => {
    const lo = Math.round(min + i * binSize)
    const hi = i === count - 1 ? max : Math.round(min + (i + 1) * binSize) - 1
    if (lo >= hi) return lo
    return lo + Math.floor(Math.random() * (hi - lo + 1))
  })

  return shuffle(fixDuplicateInts(values, min, max))
}

function gradientSteps(count: number, min: number, max: number): number[] {
  if (count <= 0) return []
  if (count === 1) return [Math.round((min + max) / 2)]
  return Array.from({ length: count }, (_, i) =>
    Math.round(lerp(min, max, i / (count - 1)))
  )
}

function gradientHues(count: number): number[] {
  if (count <= 0) return []
  if (count === 1) return [0]
  return Array.from({ length: count }, (_, i) => Math.round((i * 360) / count) % 360)
}

export function randomizeChannelHuesRandom(project: ProjectFile): ProjectFile {
  const hues = spreadRandom(project.dev_channels.length, 0, 359)
  return {
    ...project,
    dev_channels: project.dev_channels.map((channel, i) => ({
      ...channel,
      hue: hues[i] ?? 0
    }))
  }
}

export function randomizeChannelHuesGradient(project: ProjectFile): ProjectFile {
  const n = project.dev_channels.length
  if (n === 0) return project
  const offset = Math.floor(Math.random() * 360)
  const hues = gradientHues(n)
  return {
    ...project,
    dev_channels: project.dev_channels.map((channel, i) => ({
      ...channel,
      hue: (hues[i]! + offset) % 360
    }))
  }
}

export function randomizeStageValuesRandom(project: ProjectFile): ProjectFile {
  const values = spreadRandom(project.dev_stages.length, 0, 100)
  return {
    ...project,
    dev_stages: project.dev_stages.map((stage, i) => ({
      ...stage,
      value: values[i] ?? 50
    }))
  }
}

export function randomizeStageValuesGradient(project: ProjectFile): ProjectFile {
  const n = project.dev_stages.length
  if (n === 0) return project
  const values = gradientSteps(n, 18, 94)
  if (Math.random() < 0.5) values.reverse()
  return {
    ...project,
    dev_stages: project.dev_stages.map((stage, i) => ({
      ...stage,
      value: values[i]!
    }))
  }
}
