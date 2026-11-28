import { create } from 'zustand'
import { refocusWindow } from '../lib/refocusWindow'

export interface DialogChoice {
  id: string
  label: string
  variant?: 'primary' | 'danger' | 'default'
}

interface DialogRequest {
  title: string
  message: string
  choices: DialogChoice[]
  /** Choice id used when the dialog is dismissed (backdrop click / Escape). */
  dismissId: string | null
  resolve: (choiceId: string | null) => void
}

interface ConfirmState {
  /** Requests are queued, so concurrent callers each get their own answer. */
  queue: DialogRequest[]
  open: boolean
  current: DialogRequest | null
  enqueue: (request: DialogRequest) => void
  answer: (choiceId: string | null) => void
}

export const useConfirmStore = create<ConfirmState>((set, get) => ({
  queue: [],
  open: false,
  current: null,
  enqueue: (request) =>
    set((s) => {
      const queue = [...s.queue, request]
      return { queue, open: true, current: queue[0] }
    }),
  answer: (choiceId) => {
    const { queue } = get()
    const [head, ...rest] = queue
    if (!head) return
    set({ queue: rest, open: rest.length > 0, current: rest[0] ?? null })
    head.resolve(choiceId)
    if (rest.length === 0) refocusWindow()
  }
}))

function enqueue(request: Omit<DialogRequest, 'resolve'>): Promise<string | null> {
  return new Promise((resolve) => {
    useConfirmStore.getState().enqueue({ ...request, resolve })
  })
}

export async function requestConfirm(message: string): Promise<boolean> {
  const id = await enqueue({
    title: 'Confirm',
    message,
    choices: [
      { id: 'cancel', label: 'Cancel' },
      { id: 'ok', label: 'OK', variant: 'primary' }
    ],
    dismissId: 'cancel'
  })
  return id === 'ok'
}

/** Informational dialog with a single OK button. */
export async function requestNotice(message: string, title = 'Notice'): Promise<void> {
  await enqueue({
    title,
    message,
    choices: [{ id: 'ok', label: 'OK', variant: 'primary' }],
    dismissId: 'ok'
  })
}

/** Multi-button dialog. Resolves with the chosen id, or null when dismissed. */
export function requestChoice(
  message: string,
  choices: DialogChoice[],
  title = 'Confirm'
): Promise<string | null> {
  return enqueue({ title, message, choices, dismissId: null })
}
