import { useLocation } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { AREAS, EVENTS } from '../../../shared/content/site'
import { usePageMeta } from '../../../shared/hooks/usePageMeta'
import { cn } from '../../../shared/lib/utils'
import { BookingAside } from '../components/BookingAside'
import { BookingSuccess } from '../components/BookingSuccess'
import { useBookingForm } from '../hooks/useBookingForm'
import type { BookingRouteState } from '../types'

export function BookingPage() {
  usePageMeta(
    'Booking request',
    'Send a booking request for your celebration at Aarambika in Bengaluru. Our team calls you to check your date.',
  )

  const location = useLocation()
  const state = (location.state ?? {}) as BookingRouteState
  const source = typeof state.source === 'string' && state.source ? state.source : 'booking-page'
  const initialEventTypeId = typeof state.eventTypeId === 'string' ? state.eventTypeId : null

  const form = useBookingForm({ source, initialEventTypeId })
  const { values, errors, status } = form
  const submitting = status === 'submitting'
  const success = status === 'success' && form.result

  const fieldClass = (key: string) => cn('field', errors[key] && 'has-error')
  const errorProps = (key: string) => ({
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? `booking-${key}-error` : undefined,
  })

  return (
    <section className="form-page">
      <div className="container">
        <header className="form-page__intro">
          <p className="eyebrow">Booking request</p>
          <h1 className="form-page__title">
            Plan your <em>celebration.</em>
          </h1>
          <p className="form-page__lead">
            Tell us your preferred date and the spaces you have in mind. Our team will call you to
            check your date and plan the details with you — nothing is blocked or confirmed by this
            form.
          </p>
        </header>

        {success && form.result ? (
          <BookingSuccess result={form.result} onReset={form.reset} />
        ) : (
          <div className="form-page__grid">
            <form className="form-card" onSubmit={form.handleSubmit} noValidate aria-label="Booking request form">
              {form.formError && (
                <div className="form-alert" role="alert">
                  <p>{form.formError}</p>
                </div>
              )}

              <div className="form-section">
                <p className="form-section__legend">Your details</p>
                <div className="field-row">
                  <div className={fieldClass('fullName')}>
                    <label htmlFor="booking-fullName">
                      Full name <span className="field__req" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="booking-fullName"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      placeholder="Your full name"
                      value={values.fullName}
                      onChange={(event) => form.setField('fullName', event.target.value)}
                      {...errorProps('fullName')}
                      required
                    />
                    {errors.fullName && (
                      <p className="field-error" id="booking-fullName-error">{errors.fullName}</p>
                    )}
                  </div>

                  <div className={fieldClass('phone')}>
                    <label htmlFor="booking-phone">
                      Phone number <span className="field__req" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="booking-phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      inputMode="tel"
                      placeholder="+91 98XXXXXXXX"
                      value={values.phone}
                      onChange={(event) => form.setField('phone', event.target.value)}
                      {...errorProps('phone')}
                      required
                    />
                    {errors.phone && (
                      <p className="field-error" id="booking-phone-error">{errors.phone}</p>
                    )}
                  </div>
                </div>

                <div className="field-row">
                  <div className={fieldClass('email')}>
                    <label htmlFor="booking-email">
                      Email <span className="field__optional">(optional)</span>
                    </label>
                    <input
                      id="booking-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={values.email}
                      onChange={(event) => form.setField('email', event.target.value)}
                      {...errorProps('email')}
                    />
                    {errors.email && (
                      <p className="field-error" id="booking-email-error">{errors.email}</p>
                    )}
                  </div>

                  <div className={fieldClass('address')}>
                    <label htmlFor="booking-address">
                      City or area <span className="field__optional">(optional)</span>
                    </label>
                    <input
                      id="booking-address"
                      name="address"
                      type="text"
                      autoComplete="address-level2"
                      placeholder="Where you’re travelling from"
                      value={values.address}
                      onChange={(event) => form.setField('address', event.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="form-section">
                <p className="form-section__legend">Your celebration</p>

                <div className={fieldClass('eventType')}>
                  <label htmlFor="booking-eventType">
                    Occasion <span className="field__req" aria-hidden="true">*</span>
                  </label>
                  <select
                    id="booking-eventType"
                    name="eventType"
                    value={values.eventType}
                    onChange={(event) => form.setEventType(event.target.value)}
                    {...errorProps('eventType')}
                    required
                  >
                    <option value="">Select an occasion</option>
                    {EVENTS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  {errors.eventType && (
                    <p className="field-error" id="booking-eventType-error">{errors.eventType}</p>
                  )}
                  <p className="field__hint">
                    {form.isMultiDay
                      ? 'This occasion spans more than one day — choose a start and end date.'
                      : 'Choose the occasion that fits closest. It can be refined with our team.'}
                  </p>
                </div>

                {form.isMultiDay ? (
                  <div className="field-row">
                    <div className={fieldClass('startDate')}>
                      <label htmlFor="booking-startDate">
                        Start date <span className="field__req" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="booking-startDate"
                        name="startDate"
                        type="date"
                        min={form.minDate}
                        value={values.startDate}
                        onChange={(event) => form.setField('startDate', event.target.value)}
                        {...errorProps('startDate')}
                        required
                      />
                      {errors.startDate && (
                        <p className="field-error" id="booking-startDate-error">{errors.startDate}</p>
                      )}
                    </div>
                    <div className={fieldClass('endDate')}>
                      <label htmlFor="booking-endDate">
                        End date <span className="field__req" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="booking-endDate"
                        name="endDate"
                        type="date"
                        min={values.startDate || form.minDate}
                        value={values.endDate}
                        onChange={(event) => form.setField('endDate', event.target.value)}
                        {...errorProps('endDate')}
                        required
                      />
                      {errors.endDate && (
                        <p className="field-error" id="booking-endDate-error">{errors.endDate}</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className={fieldClass('startDate')}>
                    <label htmlFor="booking-startDate">
                      Event date <span className="field__req" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="booking-startDate"
                      name="startDate"
                      type="date"
                      min={form.minDate}
                      value={values.startDate}
                      onChange={(event) => form.setField('startDate', event.target.value)}
                      {...errorProps('startDate')}
                      required
                    />
                    {errors.startDate && (
                      <p className="field-error" id="booking-startDate-error">{errors.startDate}</p>
                    )}
                    <p className="field__hint">Today or a future date. Our team checks availability when we call.</p>
                  </div>
                )}

                <fieldset
                  id="booking-areas"
                  tabIndex={-1}
                  className={cn('field field--areas', errors.areas && 'has-error')}
                  aria-describedby={errors.areas ? 'booking-areas-error' : undefined}
                >
                  <legend>
                    Spaces you have in mind <span className="field__req" aria-hidden="true">*</span>
                  </legend>
                  <p className="field__hint">
                    Choose one or more. Main Dining is included automatically with the Grand
                    Convention Hall.
                  </p>
                  <div className="area-options">
                    {AREAS.map((area) => {
                      const checked = values.areas.includes(area.id)
                      const locked = Boolean(area.includedWith) && !values.areas.includes(area.includedWith!)
                      return (
                        <label
                          key={area.id}
                          htmlFor={`booking-area-${area.id}`}
                          className={cn('area-option', checked && 'is-checked', locked && 'is-locked')}
                        >
                          <input
                            id={`booking-area-${area.id}`}
                            name="areas"
                            type="checkbox"
                            value={area.id}
                            checked={checked}
                            disabled={locked}
                            onChange={() => form.toggleArea(area.id)}
                          />
                          <span className="area-option__box" aria-hidden="true" />
                          <span className="area-option__body">
                            <span className="area-option__top">
                              <span className="area-option__name">{area.name}</span>
                              {area.badge && <span className="area-option__badge">{area.badge}</span>}
                            </span>
                            <span className="area-option__note">{area.publicNote}</span>
                          </span>
                        </label>
                      )
                    })}
                  </div>
                  {errors.areas && (
                    <p className="field-error" id="booking-areas-error">{errors.areas}</p>
                  )}
                </fieldset>

                <div className={fieldClass('guests')}>
                  <label htmlFor="booking-guests">
                    Approximate number of guests <span className="field__req" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="booking-guests"
                    name="guests"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    placeholder="e.g. 250"
                    value={values.guests}
                    onChange={(event) => form.setField('guests', event.target.value)}
                    {...errorProps('guests')}
                    required
                  />
                  {errors.guests && (
                    <p className="field-error" id="booking-guests-error">{errors.guests}</p>
                  )}
                  <p className="field__hint">
                    One estimate for the whole celebration. Final capacities are confirmed with your
                    proposal.
                  </p>
                </div>
              </div>

              <div className="form-card__footer">
                <button
                  type="submit"
                  className="btn btn--forest btn--lg form-card__submit"
                  disabled={submitting}
                  aria-busy={submitting}
                >
                  {submitting ? 'Sending your request…' : 'Send booking request'}
                  {!submitting && <ArrowRight size={17} strokeWidth={1.6} aria-hidden="true" />}
                </button>
                <p className="form-card__note">
                  Submitting this form sends a request only. It does not confirm or block a date, and
                  we never ask for payment online.
                </p>
              </div>
            </form>

            <BookingAside />
          </div>
        )}
      </div>
    </section>
  )
}
