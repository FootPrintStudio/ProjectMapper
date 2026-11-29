import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Card, ProjectFile } from '../../shared/schema'
import { getDevLocationLabel, getTaskStateForCard } from '../../shared/projectModel'
import { CardTypeBadge } from '../components/CardTypeBadge'
import { filterCardsForSearch } from '../lib/taskSearch'
import { useProjectStore } from '../store/projectStore'
import { useSearchStore } from '../store/searchStore'

function cardSubtitle(project: ProjectFile, card: Card): string | null {
  const parts: string[] = []
  const state = getTaskStateForCard(project, card)
  if (state) parts.push(state.title)
  const loc = getDevLocationLabel(project, card)
  if (loc) parts.push(loc)
  if (card.category) parts.push(card.category)
  if (card.tags.length > 0) parts.push(card.tags.map((t) => `#${t}`).join(' '))
  return parts.length > 0 ? parts.join(' · ') : null
}

export function TaskSearchPalette() {
  const open = useSearchStore((s) => s.open)
  const query = useSearchStore((s) => s.query)
  const setQuery = useSearchStore((s) => s.setQuery)
  const closeSearch = useSearchStore((s) => s.closeSearch)
  const project = useProjectStore((s) => s.project)
  const selectCard = useProjectStore((s) => s.selectCard)
  const openCardPage = useProjectStore((s) => s.openCardPage)
  const inputRef = useRef<HTMLInputElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)

  const results = useMemo(() => filterCardsForSearch(project, query), [project, query])

  useEffect(() => {
    if (open) {
      setActiveIndex(0)
      const t = setTimeout(() => inputRef.current?.focus(), 0)
      return () => clearTimeout(t)
    }
  }, [open])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  useEffect(() => {
    if (!open) return
    setActiveIndex((i) => Math.min(i, Math.max(0, results.length - 1)))
  }, [open, results.length])

  const selectResult = useCallback(
    (cardId: string, openFullPage = false) => {
      if (openFullPage) {
        openCardPage(cardId)
        closeSearch()
        return
      }
      selectCard(cardId)
      closeSearch()
      requestAnimationFrame(() => {
        const view = document.querySelector('.main-content > div:not(.main-content--hidden)')
        const cardEl = view?.querySelector<HTMLElement>(`[id$="-${CSS.escape(cardId)}"]`)
        if (!cardEl) return
        cardEl.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' })
        cardEl.classList.add('nav-flash')
        window.setTimeout(() => cardEl.classList.remove('nav-flash'), 1200)
      })
    },
    [selectCard, openCardPage, closeSearch]
  )

  useEffect(() => {
    if (!open) return

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeSearch()
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((i) => Math.min(i + 1, Math.max(0, results.length - 1)))
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((i) => Math.max(i - 1, 0))
        return
      }
      if (e.key === 'Enter' && results.length > 0) {
        e.preventDefault()
        const card = results[activeIndex]
        if (card) selectResult(card.id, e.ctrlKey || e.metaKey)
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, results, activeIndex, closeSearch, selectResult])

  if (!open) return null

  return (
    <div
      className="modal-backdrop search-palette-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeSearch()
      }}
    >
      <div
        className="search-palette"
        role="dialog"
        aria-label="Search cards"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <input
          ref={inputRef}
          type="search"
          className="field search-palette__input"
          placeholder="Search cards by title, type, channel, stage, category, or tag…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-autocomplete="list"
          aria-controls="search-palette-results"
        />
        <ul id="search-palette-results" className="search-palette__results" role="listbox">
          {results.length === 0 ? (
            <li className="search-palette__empty">No matching cards</li>
          ) : (
            results.map((card, index) => {
              const subtitle = cardSubtitle(project, card)
              return (
                <li key={card.id} role="presentation">
                  <div
                    role="option"
                    aria-selected={index === activeIndex}
                    className={`search-palette__item ${index === activeIndex ? 'search-palette__item--active' : ''}`}
                    onMouseEnter={() => setActiveIndex(index)}
                  >
                    <button
                      type="button"
                      className="search-palette__main-btn"
                      onClick={(e) => selectResult(card.id, e.ctrlKey || e.metaKey)}
                    >
                      <div className="search-palette__title-row">
                        <CardTypeBadge type={card.card_type} compact />
                        <span className="search-palette__title">{card.title}</span>
                      </div>
                      {subtitle && (
                        <span className="search-palette__subtitle">{subtitle}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Open in Card Page"
                      onClick={() => selectResult(card.id, true)}
                    >
                      ↗
                    </button>
                  </div>
                </li>
              )
            })
          )}
        </ul>
        <div className="search-palette__hint">
          ↑↓ navigate · Enter inspect · Ctrl+Enter open Card Page · Esc close
        </div>
      </div>
    </div>
  )
}
