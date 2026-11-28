import { create } from 'zustand'

interface SearchState {
  open: boolean
  query: string
  openSearch: () => void
  closeSearch: () => void
  setQuery: (query: string) => void
}

export const useSearchStore = create<SearchState>((set) => ({
  open: false,
  query: '',
  openSearch: () => set({ open: true, query: '' }),
  closeSearch: () => set({ open: false, query: '' }),
  setQuery: (query) => set({ query })
}))
