import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Task } from '../../shared/schema'
import { filterTasksForSearch } from '../lib/taskSearch'
import { useProjectStore } from '../store/projectStore'
import { useSearchStore } from '../store/searchStore'

function taskSubtitle(task: Task): string | null {
  const parts: string[] = []
  if (task.category) parts.push(task.category)
  if (task.tags.length > 0) parts.push(task.tags.join(', '))
  return parts.length > 0 ? parts.join(' · ') : null
}

export function TaskSearchPalette() {
  const open = useSearchStore((s) => s.open)
  const query = useSearchStore((s) => s.query)
  const setQuery = useSearchStore((s) => s.setQuery)
  const closeSearch = useSearchStore((s) => s.closeSearch)
  const tasks = useProjectStore((s) => s.project.tasks)
  const selectTask = useProjectStore((s) => s.selectTask)
  const inputRef = useRef<HTMLInputElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)

  const results = useMemo(() => filterTasksForSearch(tasks, query), [tasks, query])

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
    (taskId: string) => {
      selectTask(taskId)
      closeSearch()
      // Bring the card into view on whichever tab is showing.
      requestAnimationFrame(() => {
        const view = document.querySelector('.main-content > div:not(.main-content--hidden)')
        const card = view?.querySelector<HTMLElement>(`[data-task-id="${CSS.escape(taskId)}"]`)
        if (!card) return
        card.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' })
        card.classList.add('nav-flash')
        window.setTimeout(() => card.classList.remove('nav-flash'), 1200)
      })
    },
    [selectTask, closeSearch]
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
        const task = results[activeIndex]
        if (task) selectResult(task.id)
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
        aria-label="Search tasks"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <input
          ref={inputRef}
          type="search"
          className="field search-palette__input"
          placeholder="Search tasks by title, tags, or category…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-autocomplete="list"
          aria-controls="search-palette-results"
        />
        <ul id="search-palette-results" className="search-palette__results" role="listbox">
          {results.length === 0 ? (
            <li className="search-palette__empty">No matching tasks</li>
          ) : (
            results.map((task, index) => {
              const subtitle = taskSubtitle(task)
              return (
                <li key={task.id} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={index === activeIndex}
                    className={`search-palette__item ${index === activeIndex ? 'search-palette__item--active' : ''}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => selectResult(task.id)}
                  >
                    <span className="search-palette__title">{task.title}</span>
                    {subtitle && (
                      <span className="search-palette__subtitle">{subtitle}</span>
                    )}
                  </button>
                </li>
              )
            })
          )}
        </ul>
        <div className="search-palette__hint">
          ↑↓ navigate · Enter select · Esc close
        </div>
      </div>
    </div>
  )
}
