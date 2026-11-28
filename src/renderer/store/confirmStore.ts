import { create } from 'zustand'
import { refocusWindow } from '../lib/refocusWindow'

interface ConfirmState {
  open: boolean
  message: string
  resolve: ((value: boolean) => void) | null
  requestConfirm: (message: string) => Promise<boolean>
  answer: (value: boolean) => void
}

export const useConfirmStore = create<ConfirmState>((set, get) => ({
  open: false,
  message: '',
  resolve: null,
  requestConfirm: (message) =>
    new Promise((resolve) => {
      set({ open: true, message, resolve })
    }),
  answer: (value) => {
    const { resolve } = get()
    resolve?.(value)
    set({ open: false, message: '', resolve: null })
    refocusWindow()
  }
}))

export function requestConfirm(message: string): Promise<boolean> {
  return useConfirmStore.getState().requestConfirm(message)
}
