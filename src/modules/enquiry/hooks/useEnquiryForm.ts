import { useCallback, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../../../shared/lib/api'
import { prefersReducedMotion } from '../../../shared/lib/scroll'
import { createRequestKey } from '../../../shared/lib/utils'
import {
  validateEnquiryRequest,
  type EnquiryData,
  type FieldErrors,
} from '../../../shared/lib/validation'
import { submitEnquiry } from '../api/enquiryApi'
import type { EnquiryFormValues, EnquiryResult, EnquiryStatus } from '../types'

const FIELD_ORDER = ['fullName', 'phone', 'message'] as const

function focusFirstError(errors: FieldErrors) {
  const first = FIELD_ORDER.find((key) => errors[key])
  if (!first || typeof document === 'undefined') return
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      const node = document.getElementById(`enquiry-${first}`)
      if (!node) return
      node.focus({ preventScroll: true })
      node.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    })
  })
}

interface UseEnquiryFormOptions {
  source: string
  initialMessage?: string
}

/**
 * Enquiry state machine. Keeps the event calendar and date fields untouched — this form only
 * collects a name, phone number and message. Retries reuse the same request key.
 */
export function useEnquiryForm({ source, initialMessage = '' }: UseEnquiryFormOptions) {
  const initialValues: EnquiryFormValues = {
    fullName: '',
    phone: '',
    message: initialMessage,
  }

  const [values, setValues] = useState<EnquiryFormValues>(initialValues)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [status, setStatus] = useState<EnquiryStatus>('idle')
  const [formError, setFormError] = useState<string | null>(null)
  const [result, setResult] = useState<EnquiryResult | null>(null)

  const requestKeyRef = useRef(createRequestKey())
  const submittingRef = useRef(false)

  const setField = useCallback(
    <K extends keyof EnquiryFormValues>(key: K, value: EnquiryFormValues[K]) => {
      setValues((prev) => ({ ...prev, [key]: value }))
      setErrors((prev) => {
        if (!(key in prev)) return prev
        const next = { ...prev }
        delete next[key]
        return next
      })
      setFormError(null)
    },
    [],
  )

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      if (submittingRef.current) return

      const check = validateEnquiryRequest({
        fullName: values.fullName,
        phone: values.phone,
        message: values.message,
        requestKey: requestKeyRef.current,
        source,
      })

      if (!check.valid || !check.data) {
        setErrors(check.errors)
        setFormError('Please check the highlighted fields and try again.')
        setStatus('error')
        focusFirstError(check.errors)
        return
      }

      const payload: EnquiryData = check.data
      setErrors({})
      setFormError(null)
      setStatus('submitting')
      submittingRef.current = true

      try {
        const response = await submitEnquiry(payload)
        setResult({ id: response.id, message: response.message, data: payload })
        setStatus('success')
      } catch (error) {
        if (error instanceof ApiError) {
          const fieldErrors = error.errors ?? {}
          const hasFieldErrors = Object.keys(fieldErrors).length > 0
          if (hasFieldErrors) {
            setErrors(fieldErrors)
            focusFirstError(fieldErrors)
          }
          setFormError(
            hasFieldErrors ? 'Please check the highlighted fields and try again.' : error.message,
          )
        } else {
          setFormError('Something went wrong while sending your message. Please try again.')
        }
        setStatus('error')
      } finally {
        submittingRef.current = false
      }
    },
    [source, values],
  )

  const reset = useCallback(() => {
    setValues({ fullName: '', phone: '', message: initialMessage })
    setErrors({})
    setFormError(null)
    setResult(null)
    setStatus('idle')
    requestKeyRef.current = createRequestKey()
  }, [initialMessage])

  return {
    values,
    errors,
    status,
    formError,
    result,
    setField,
    handleSubmit,
    reset,
  }
}

export type EnquiryFormApi = ReturnType<typeof useEnquiryForm>
