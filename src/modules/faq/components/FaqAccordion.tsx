import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ArrowUpRight, Minus, Plus } from 'lucide-react'
import { FAQS, VISIT_MESSAGE, type FaqItem } from '../../../shared/content/site'
import { cn } from '../../../shared/lib/utils'

interface FaqAccordionProps {
  items?: FaqItem[]
  /** Optional override for “ask us this question” actions. */
  onAsk?: (question: string) => void
  /** Optional override for “start a booking request” actions. */
  onBook?: () => void
  className?: string
}

/** Accessible FAQ accordion; one row open at a time. */
export function FaqAccordion({ items = FAQS, onAsk, onBook, className }: FaqAccordionProps) {
  const navigate = useNavigate()
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null)

  const ask = (question: string) => {
    if (onAsk) {
      onAsk(question)
      return
    }
    navigate('/enquire', {
      state: { message: `I have a question: “${question}”`, source: 'faq' },
    })
  }

  const book = () => {
    if (onBook) {
      onBook()
      return
    }
    navigate('/booking', { state: { source: 'faq' } })
  }

  const requestVisit = () => {
    navigate('/enquire', { state: { message: VISIT_MESSAGE, source: 'faq' } })
  }

  return (
    <div className={cn('faq', className)}>
      {items.map((item) => {
        const open = openId === item.id
        return (
          <div key={item.id} className={cn('faq__item', open && 'is-open')}>
            <h3 className="faq__heading">
              <button
                type="button"
                id={`faq-trigger-${item.id}`}
                className="faq__trigger"
                aria-expanded={open}
                aria-controls={`faq-panel-${item.id}`}
                onClick={() => setOpenId(open ? null : item.id)}
              >
                <span className="faq__question">{item.question}</span>
                <span className="faq__icon" aria-hidden="true">
                  {open ? <Minus size={17} strokeWidth={1.6} /> : <Plus size={17} strokeWidth={1.6} />}
                </span>
              </button>
            </h3>
            <div
              id={`faq-panel-${item.id}`}
              role="region"
              aria-labelledby={`faq-trigger-${item.id}`}
              className="faq__panel"
              hidden={!open}
            >
              <p className="faq__answer">{item.answer}</p>
              {item.action && (
                <button
                  type="button"
                  className="faq__action"
                  onClick={() => {
                    if (!item.action) return
                    if (item.action.kind === 'booking') book()
                    else if (item.id === 'visit') requestVisit()
                    else ask(item.question)
                  }}
                >
                  {item.action.label}
                  <ArrowUpRight size={14} strokeWidth={1.6} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
