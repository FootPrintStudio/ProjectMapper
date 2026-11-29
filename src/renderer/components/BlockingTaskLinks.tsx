import {
  getBlockingCardRefs,
  getDownstreamBlockedTasks,
  getRelatedCards
} from '../../shared/projectModel'
import { CARD_TYPE_SHORT_LABELS } from '../../shared/schema'
import { useProjectStore } from '../store/projectStore'

interface BlockingTaskLinksProps {
  cardId: string
}

export function BlockingTaskLinks({ cardId }: BlockingTaskLinksProps) {
  const project = useProjectStore((s) => s.project)
  const selectCard = useProjectStore((s) => s.selectCard)
  const openCardPage = useProjectStore((s) => s.openCardPage)
  const card = project.cards.find((c) => c.id === cardId)

  if (!card) return null

  const blockers = card.card_type === 'task' ? getBlockingCardRefs(project, cardId) : []
  const downstream = card.card_type === 'task' ? getDownstreamBlockedTasks(project, cardId) : []
  const related = getRelatedCards(project, cardId)

  if (blockers.length === 0 && downstream.length === 0 && related.length === 0) return null

  const stopBubble = (e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation()
  }

  return (
    <div className="card-relations-strip">
      {blockers.length > 0 && (
        <div className="blocking-links">
          <span className="overline blocking-links__label">Blocked by</span>
          <div className="blocking-links__items">
            {blockers.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`blocking-links__item ${
                  b.complete ? 'blocking-links__item--complete' : 'blocking-links__item--incomplete'
                }`}
                title={
                  b.complete
                    ? `${b.title} (complete — Ctrl+Click to open page)`
                    : `${b.title} (incomplete — Ctrl+Click to open page)`
                }
                onClick={(e) => {
                  stopBubble(e)
                  if (e.ctrlKey || e.metaKey) openCardPage(b.id)
                  else selectCard(b.id)
                }}
                onPointerDown={stopBubble}
              >
                {b.title}
              </button>
            ))}
          </div>
        </div>
      )}
      {downstream.length > 0 && (
        <div className="blocking-links blocking-links--downstream">
          <span className="overline blocking-links__label">
            Unblocks ({downstream.length})
          </span>
          <div className="blocking-links__items">
            {downstream.slice(0, 3).map((d) => (
              <button
                key={d.id}
                type="button"
                className="blocking-links__item blocking-links__item--unblocks"
                title={`Blocks "${d.title}"`}
                onClick={(e) => {
                  stopBubble(e)
                  if (e.ctrlKey || e.metaKey) openCardPage(d.id)
                  else selectCard(d.id)
                }}
                onPointerDown={stopBubble}
              >
                {d.title}
              </button>
            ))}
            {downstream.length > 3 && (
              <span className="blocking-links__more">+{downstream.length - 3}</span>
            )}
          </div>
        </div>
      )}
      {related.length > 0 && (
        <div className="blocking-links blocking-links--related">
          <span className="overline blocking-links__label">Related ({related.length})</span>
          <div className="blocking-links__items">
            {related.slice(0, 3).map((r) => (
              <button
                key={r.id}
                type="button"
                className="blocking-links__item blocking-links__item--related"
                title={`${CARD_TYPE_SHORT_LABELS[r.card_type]}: ${r.title} (Ctrl+Click to open page)`}
                onClick={(e) => {
                  stopBubble(e)
                  if (e.ctrlKey || e.metaKey) openCardPage(r.id)
                  else selectCard(r.id)
                }}
                onPointerDown={stopBubble}
              >
                <span className="blocking-links__type-tag">
                  {CARD_TYPE_SHORT_LABELS[r.card_type]}
                </span>
                {r.title}
              </button>
            ))}
            {related.length > 3 && (
              <span className="blocking-links__more">+{related.length - 3}</span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
