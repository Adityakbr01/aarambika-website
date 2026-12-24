import { useLocation } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { usePageMeta } from '../../../shared/hooks/usePageMeta'
import { cn } from '../../../shared/lib/utils'
import { EnquiryAside } from '../components/EnquiryAside'
import { EnquirySuccess } from '../components/EnquirySuccess'
import { useEnquiryForm } from '../hooks/useEnquiryForm'
import type { EnquiryRouteState } from '../types'

export function EnquirePage() {
  usePageMeta(
    'Enquiry',
    'Send a short enquiry to Aarambika about the venue, a date or a visit. Our team calls you back.',
  )

  const location = useLocation()
  const state = (location.state ?? {}) as EnquiryRouteState
  const source = typeof state.source === 'string' && state.source ? state.source : 'enquiry-page'
  const initialMessage = typeof state.message === 'string' ? state.message : ''

  const form = useEnquiryForm({ source, initialMessage })
  const { values, errors, status } = form
  const submitting = status === 'submitting'
  const success = status === 'success' && form.result

  const fieldClass = (key: string) => cn('field', errors[key] && 'has-error')
  const errorProps = (key: string) => ({
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? `enquiry-${key}-error` : undefined,
  })

  return (
    <section className="form-page">
      <div className="container">
        <header className="form-page__intro">
          <p className="eyebrow">Enquiry</p>
          <h1 className="form-page__title">
            Say hello. <em>We’ll take it from there.</em>
          </h1>
          <p className="form-page__lead">
            Questions about the venue, a visit or planning a celebration — send a short message and
            our team will call you back. No dates are held by sending this form.
          </p>
        </header>

        {success && form.result ? (
          <EnquirySuccess result={form.result} onReset={form.reset} />
        ) : (
          <div className="form-page__grid">
            <form className="form-card" onSubmit={form.handleSubmit} noValidate aria-label="Enquiry form">
              {form.formError && (
                <div className="form-alert" role="alert">
                  <p>{form.formError}</p>
                </div>
              )}

              <div className="form-section">
                <p className="form-section__legend">Your details</p>
                <div className="field-row">
                  <div className={fieldClass('fullName')}>
                    <label htmlFor="enquiry-fullName">
                      Full name <span className="field__req" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="enquiry-fullName"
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
                      <p className="field-error" id="enquiry-fullName-error">{errors.fullName}</p>
                    )}
                  </div>

                  <div className={fieldClass('phone')}>
                    <label htmlFor="enquiry-phone">
                      Phone number <span className="field__req" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="enquiry-phone"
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
                      <p className="field-error" id="enquiry-phone-error">{errors.phone}</p>
                    )}
                  </div>
                </div>

                <div className={fieldClass('message')}>
                  <label htmlFor="enquiry-message">
                    How can we help? <span className="field__req" aria-hidden="true">*</span>
                  </label>
                  <textarea
                    id="enquiry-message"
                    name="message"
                    rows={6}
                    placeholder="Tell us a little about your question, or the celebration you’re planning."
                    value={values.message}
                    onChange={(event) => form.setField('message', event.target.value)}
                    {...errorProps('message')}
                    required
                  />
                  {errors.message && (
                    <p className="field-error" id="enquiry-message-error">{errors.message}</p>
                  )}
                  <p className="field__hint">
                    Please don’t include sensitive information like payment details.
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
                  {submitting ? 'Sending your message…' : 'Send enquiry'}
                  {!submitting && <ArrowRight size={17} strokeWidth={1.6} aria-hidden="true" />}
                </button>
                <p className="form-card__note">
                  We only ask for what we need to call you back. No payment or booking is made by
                  this form.
                </p>
              </div>
            </form>

            <EnquiryAside />
          </div>
        )}
      </div>
    </section>
  )
}
