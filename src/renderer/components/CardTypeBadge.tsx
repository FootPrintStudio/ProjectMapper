import type { CSSProperties } from 'react'
import {
  CARD_TYPE_HUES,
  CARD_TYPE_LABELS,
  CARD_TYPE_SHORT_LABELS,
  type CardType
} from '../../shared/schema'
import { kanbanColumnAccent } from '../../shared/roadmapColors'

const TYPE_GLYPHS: Record<CardType, string> = {
  task: '▣',
  asset: '◆',
  design: '❖',
  feature: '◈'
}

interface CardTypeBadgeProps {
  type: CardType
  compact?: boolean
}

export function CardTypeBadge({ type, compact = false }: CardTypeBadgeProps) {
  const style: CSSProperties = {
    '--card-type-accent': kanbanColumnAccent(CARD_TYPE_HUES[type])
  } as CSSProperties

  return (
    <span
      className={`card-type-badge card-type-badge--${type} ${compact ? 'card-type-badge--compact' : ''}`}
      style={style}
      title={CARD_TYPE_LABELS[type]}
    >
      <span className="card-type-badge__glyph" aria-hidden="true">
        {TYPE_GLYPHS[type]}
      </span>
      <span className="card-type-badge__text">
        {compact ? CARD_TYPE_SHORT_LABELS[type] : CARD_TYPE_LABELS[type]}
      </span>
    </span>
  )
}
