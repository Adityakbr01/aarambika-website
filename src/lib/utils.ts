/** Shared utility helpers for date rules, smooth navigation and clamping. */

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Current date formatted as YYYY-MM-DD in Bengaluru (Asia/Kolkata). */
export function getTodayBengaluru(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date())
    const y = parts.find((p) => p.type === 'year')?.value ?? '2026'
    const m = parts.find((p) => p.type === 'month')?.value ?? '01'
    const d = parts.find((p) => p.type === 'day')?.value ?? '01'
    return `${y}-${m}-${d}`
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

export function isValidEmail(email: string): boolean {
  if (!email.trim()) return true
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '')
  return digits.length >= 10 && digits.length <= 15
}

export function scrollToSection(id: string): void {
  const cleanId = id.replace(/^#/, '')
  if (cleanId === 'top') {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    const h1 = document.querySelector<HTMLElement>('#hero-heading')
    if (h1) h1.focus({ preventScroll: true })
    return
  }
  const el = document.getElementById(cleanId)
  if (!el) return
  const headerH = parseInt(
    getComputedStyle(document.documentElement).getPropertyValue('--header-h') || '76',
    10,
  )
  const top = el.getBoundingClientRect().top + window.scrollY - headerH + 2
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
}
