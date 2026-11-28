import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { refocusWindow } from '../lib/refocusWindow'

export interface ContextMenuItem {
  label: string
  onClick: () => void
  danger?: boolean
}

interface ContextMenuProps {
  x: number
  y: number
  items: ContextMenuItem[]
  onClose: () => void
}

export function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const firstItemRef = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState({ left: x, top: y })

  // Keep the menu fully on screen when opened near a window edge.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const margin = 8
    const { width, height } = el.getBoundingClientRect()
    setPos({
      left: Math.max(margin, Math.min(x, window.innerWidth - width - margin)),
      top: Math.max(margin, Math.min(y, window.innerHeight - height - margin))
    })
  }, [x, y, items.length])

  const close = useCallback(() => {
    onClose()
    refocusWindow()
  }, [onClose])

  useEffect(() => {
    firstItemRef.current?.focus({ preventScroll: true })

    const onPointerDown = (e: PointerEvent) => {
      if (ref.current?.contains(e.target as Node)) return
      close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKey)
    }
  }, [close])

  return createPortal(
    <div
      ref={ref}
      className="context-menu"
      style={{ left: pos.left, top: pos.top }}
      role="menu"
      onContextMenu={(e) => e.preventDefault()}
    >
      {items.map((item, index) => (
        <button
          key={item.label}
          ref={index === 0 ? firstItemRef : undefined}
          type="button"
          className={`context-menu__item ${item.danger ? 'context-menu__item--danger' : ''}`}
          role="menuitem"
          onClick={() => {
            item.onClick()
            close()
          }}
        >
          {item.label}
        </button>
      ))}
    </div>,
    document.body
  )
}
