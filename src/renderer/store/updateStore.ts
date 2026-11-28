import { create } from 'zustand'

interface UpdateDialogState {
  open: boolean
  openDialog: () => void
  closeDialog: () => void
}

export const useUpdateStore = create<UpdateDialogState>((set) => ({
  open: false,
  openDialog: () => set({ open: true }),
  closeDialog: () => set({ open: false })
}))
