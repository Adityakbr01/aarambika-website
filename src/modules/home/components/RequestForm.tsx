import clsx from 'clsx'
import sharedStyles from './Shared.module.css'
import styles from './RequestForm.module.css'
import { useRef, useState, type FormEvent } from 'react'
import { ArrowUpRight, Check, X } from 'lucide-react'
import { AREAS, EVENTS } from '../../../constant/site'
import { includeDining, nextDay, todayInBengaluru, validate, type Errors, type Kind } from '../../../constant/requests'
import { Dialog, Picture } from './Views'

export type Selection = { kind: Kind; message?: string; eventId?: string; areaId?: string }
export type OpenForm = (selection: Selection) => void

export function RequestForm({ selection, close, source }: { selection: Selection; close: () => void; source: string }) {
  const { kind } = selection
  const booking = kind === 'booking'
  const [eventId, setEventId] = useState(selection.eventId || '')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [choices, setChoices] = useState<string[]>(selection.areaId ? [selection.areaId] : [])
  const [errors, setErrors] = useState<Errors>({})
  const [state, setState] = useState<'ready' | 'saving' | 'sent' | 'failed'>('ready')
  const attempt = useRef({ id: '', body: '', pending: false })
  const multi = EVENTS.find(item => item.id === eventId)?.dateMode === 'multi'
  const areaIds = includeDining(choices)
  const today = todayInBengaluru()
  const error = (key: keyof Errors) => errors[key] && <small role="alert" className={styles.error} id={key + '-error'}>{errors[key]}</small>
  const attrs = (key: keyof Errors) => ({
    name: key, 'aria-invalid': !!errors[key], 'aria-describedby': errors[key] ? key + '-error' : undefined,
  })

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (attempt.current.pending || state === 'sent') return
    const fields = new FormData(form)
    const value = (name: string) => String(fields.get(name) || '')
    const { data, errors } = validate(kind, {
      name: value('name'), phone: value('phone'), message: value('message'), email: value('email'),
      address: value('address'), guests: Number(value('guests')), eventId, startDate: start, endDate: end, areaIds,
    })
    function showErrors(issues: Errors) {
      setState('ready')
      setErrors(issues)
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
    }
    if (Object.keys(errors).length) return showErrors(errors)
    setErrors({})
    const body = JSON.stringify(data)
    if (attempt.current.body !== body) attempt.current = { body, id: crypto.randomUUID(), pending: false }
    attempt.current.pending = true
    setState('saving')
    try {
      const response = await fetch(booking ? '/api/booking-requests' : '/api/enquiries', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, source, id: attempt.current.id }),
        signal: AbortSignal.timeout(15000),
      })
      const result = await response.json()
      if (response.status === 422 && result.errors) return showErrors(result.errors)
      if (!response.ok || result.saved !== true) throw new Error('Request was not acknowledged')
      setState('sent')
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-confirmation]')?.focus())
    } catch {
      setState('failed')
    } finally {
      attempt.current.pending = false
    }
  }

  return <Dialog label={booking ? 'Booking request' : 'Enquiry'} close={close} className={styles.request}>
    <button className={clsx(sharedStyles.close, sharedStyles.circle)} aria-label="Close form" onClick={close}><X /></button>
    <div className={styles.requestArt}>
      <Picture src={booking ? '/images/celebration-wedding.jpg' : '/images/arrival-gate.jpg'} alt="" />
      <small>Concept render</small>
    </div>
    <div className={styles.requestBody} data-lenis-prevent>
      {state === 'sent' ? <div data-confirmation className={styles.confirmation} tabIndex={-1} role="status">
        <Check size={34}/><h2>Thank you.</h2>
        <p>{booking ? 'We received your request and will call to check your date.' : 'Our team will call you back.'}</p>
        <button data-btn className={sharedStyles.btn} onClick={close}>Back to Aarambika</button>
      </div> : <>
        <h2>{booking ? 'Booking request' : 'Make an enquiry'}</h2>
        <p>{booking ? 'Tell us about your celebration.' : 'Leave a message so we can call you back.'} Required fields are marked *.</p>
        <form onSubmit={submit} noValidate aria-busy={state === 'saving'} onChange={e => {
          const key = e.target.getAttribute('name')
          if (!key) return
          setErrors(previous => ({ ...previous, [key]: undefined }))
        }}>
          <fieldset disabled={state === 'saving'} className={styles.formGrid}>
            <label>Full name *<input {...attrs('name')} autoComplete="name" required maxLength={150}/>{error('name')}</label>
            {booking && <label>Email address<input {...attrs('email')} type="email" autoComplete="email" maxLength={254}/>{error('email')}</label>}
            <label>{booking ? 'Phone' : 'Mobile'} number *<input {...attrs('phone')} type="tel" autoComplete="tel" defaultValue="+91 " maxLength={36} required/>{error('phone')}</label>
            {booking ? <>
              <label>Address<textarea {...attrs('address')} placeholder="Area, city and PIN code" rows={1} maxLength={500}/>{error('address')}</label>
              <label data-full className={sharedStyles.full}>Event type *
                <select {...attrs('eventId')} required value={eventId} onChange={e => {
                  setEventId(e.target.value)
                  if (EVENTS.find(item => item.id === e.target.value)?.dateMode !== 'multi') setEnd('')
                  if (start < today) { setStart(''); setEnd('') }
                  setErrors({})
                }}>
                  <option value="">Select an event</option>
                  {EVENTS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>{error('eventId')}
              </label>
              {!eventId ? <p data-full className={sharedStyles.full}>Choose an event to see the date options.</p> : <>
                <label data-full={!multi || undefined} className={multi ? '' : sharedStyles.full}>{multi ? 'Start date' : 'Event date'} *
                  <input type="date" {...attrs('startDate')} min={today} value={start} required onChange={e => {
                    setStart(e.target.value)
                    if (!e.target.value || end <= e.target.value) setEnd('')
                  }}/>{error('startDate')}
                </label>
                {multi && <label>End date *<input type="date" {...attrs('endDate')} required min={nextDay(start || today)} value={end} onChange={e => setEnd(e.target.value)}/>{error('endDate')}</label>}
              </>}
              <fieldset data-full className={clsx(styles.areas, sharedStyles.full)}>
                <legend>Select all the spaces you would like for your event *</legend>
                {AREAS.map(area => {
                  const included = !!area.includedWith && choices.includes(area.includedWith)
                  return <label key={area.id}>
                    <input type="checkbox" {...attrs('areaIds')} value={area.id} disabled={included} checked={areaIds.includes(area.id)}
                      onChange={e => setChoices(e.target.checked ? [...choices,area.id] : choices.filter(id => id !== area.id))}/>
                    <span>{area.name}{included && <small>Included with Hall</small>}{area.id === 'pergola' && <small>Optional add-on · up to 15 guests</small>}</span>
                  </label>
                })}
                {error('areaIds')}
              </fieldset>
              <label data-full className={sharedStyles.full}>Approximate guests *
                <input {...attrs('guests')} type="number" min={1} step={1} inputMode="numeric" placeholder="150" required/>
                {multi && <small>Largest group expected at one time</small>}{error('guests')}
              </label>
              <p data-full className={sharedStyles.full} aria-live="polite"><strong>{areaIds.length} {areaIds.length === 1 ? 'area' : 'areas'} selected</strong> {AREAS.filter(a => areaIds.includes(a.id)).map(a => a.name).join(', ')}</p>
              <p data-full className={sharedStyles.full}>Your date is subject to availability and staff confirmation. This request does not reserve a date.</p>
            </> : <label data-full className={sharedStyles.full}>Your message *
              <textarea {...attrs('message')} defaultValue={selection.message} rows={5} required maxLength={2000} placeholder="Can I visit the rooftop garden this Saturday?"/>{error('message')}
            </label>}
            <p data-full className={sharedStyles.full}>We use your details to respond to this request. <a href="/privacy" target="_blank" rel="noopener">Privacy notice</a></p>
            {state === 'failed' && <p role="alert" data-full className={clsx(styles.error, sharedStyles.full)}>We couldn’t confirm delivery. Check your connection and try again.</p>}
            <button data-btn data-full className={clsx(sharedStyles.btn, sharedStyles.full)} type="submit">{state === 'saving' ? 'Sending…' : booking ? 'Send booking request' : 'Send enquiry'} <ArrowUpRight/></button>
          </fieldset>
        </form>
      </>}
    </div>
  </Dialog>
}
