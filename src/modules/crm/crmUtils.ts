import { ApiError } from '../../lib/api';

const moneyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof ApiError && error.message) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function formatMoney(value: unknown): string {
  const amount = Number(value);
  return moneyFormatter.format(Number.isFinite(amount) ? amount : 0);
}

export function formatCompactMoney(value: unknown): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '₹0';
  const abs = Math.abs(amount);
  const trim = (n: number) => n.toFixed(2).replace(/\.?0+$/, '');
  if (abs >= 1_00_00_000) return '₹' + trim(amount / 1_00_00_000) + ' Cr';
  if (abs >= 1_00_000) return '₹' + trim(amount / 1_00_000) + ' L';
  if (abs >= 1_000) return '₹' + trim(amount / 1_000) + ' K';
  return formatMoney(amount);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value.slice(0, 10) + 'T00:00:00');
  if (Number.isNaN(date.getTime())) return value;
  return dateFormatter.format(date);
}

export function formatDateRange(from?: string | null, to?: string | null): string {
  const start = from || '';
  const end = to || '';
  if (start && end && start !== end) return formatDate(start) + ' – ' + formatDate(end);
  if (start) return formatDate(start);
  if (end) return formatDate(end);
  return '—';
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  }).format(date);
}

export function timeLabel(value: string | null | undefined): string {
  if (!value) return '—';
  const match = String(value).match(/^(\d{1,2}):(\d{2})/);
  if (!match) return String(value);
  const hours = Number(match[1]);
  const minutes = match[2];
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const twelve = hours % 12 || 12;
  return twelve + ':' + minutes + ' ' + suffix;
}

export function timeInputValue(value: string | null | undefined): string {
  if (!value) return '';
  const match = String(value).match(/^(\d{1,2}):(\d{2})/);
  if (!match) return '';
  return match[1].padStart(2, '0') + ':' + match[2];
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Today's date in India Standard Time, as YYYY-MM-DD. */
export function todayISO(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

export function monthStartISO(): string {
  return todayISO().slice(0, 8) + '01';
}

export function addMonthsISO(dateISO: string, months: number): string {
  const [year, month, day] = dateISO.split('-').map(Number);
  if (!year || !month || !day) return dateISO;
  const date = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date.toISOString().slice(0, 10);
}

export function addDaysISO(dateISO: string, days: number): string {
  const [year, month, day] = dateISO.split('-').map(Number);
  if (!year || !month || !day) return dateISO;
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

/** Return 7 YYYY-MM-DD strings starting from Wednesday/week start anchored on dateISO (Mon-Sun or centered). */
export function weekDaysFromISO(anchorISO: string): string[] {
  const [year, month, day] = anchorISO.split('-').map(Number);
  const anchor = new Date(Date.UTC(year || 2027, (month || 1) - 1, day || 1));
  // Start 2 days before anchor so active day sits naturally in the grid, or use Monday week start:
  const dow = anchor.getUTCDay(); // 0=Sun..6=Sat
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const start = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), anchor.getUTCDate() + diffToMon));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + i));
    return d.toISOString().slice(0, 10);
  });
}

export function monthKeyOf(dateISO: string): string {
  return dateISO ? dateISO.slice(0, 7) : '';
}

export function monthLabelLong(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, month - 1, 1)));
}

export function dayHeaderParts(dateISO: string): { weekday: string; dayNum: string; monthShort: string } {
  const [year, month, day] = dateISO.split('-').map(Number);
  const date = new Date(Date.UTC(year || 2027, (month || 1) - 1, day || 1));
  return {
    weekday: new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' }).format(date),
    dayNum: String(date.getUTCDate()),
    monthShort: new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' }).format(date),
  };
}

export function formatLongDate(dateISO: string): string {
  if (!dateISO) return '—';
  const [year, month, day] = dateISO.split('-').map(Number);
  if (!year || !month || !day) return dateISO;
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, month - 1, day)));
}

export function formatWeekdayDate(dateISO: string): string {
  if (!dateISO) return '—';
  const [year, month, day] = dateISO.split('-').map(Number);
  if (!year || !month || !day) return dateISO;
  return new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, month - 1, day)));
}

export function monthGridCells(monthKey: string): Array<{ iso: string; inMonth: boolean }> {
  const [year, month] = monthKey.split('-').map(Number);
  const first = new Date(Date.UTC(year || 2027, (month || 1) - 1, 1));
  const startDow = first.getUTCDay(); // 0=Sun..6=Sat
  const lead = startDow === 0 ? 6 : startDow - 1; // Monday-first
  const cells: Array<{ iso: string; inMonth: boolean }> = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1 - lead + i));
    const iso = d.toISOString().slice(0, 10);
    cells.push({ iso, inMonth: iso.slice(0, 7) === monthKey });
  }
  // Drop last trailing row if completely outside month
  if (cells.slice(35).every(c => !c.inMonth)) return cells.slice(0, 35);
  return cells;
}

export function bookingCoversDate(
  booking: { booking_from_date: string; booking_to_date?: string | null },
  dateISO: string,
): boolean {
  const start = booking.booking_from_date;
  if (!start || !dateISO) return false;
  const end = booking.booking_to_date && booking.booking_to_date >= start ? booking.booking_to_date : start;
  return dateISO >= start && dateISO <= end;
}

export type BookingStatusKey = 'Pending' | 'Confirmed' | 'Cancel' | 'Finish';

export function canonicalBookingStatus(status: string): BookingStatusKey {
  const value = String(status || '').trim().toLowerCase();
  if (value === 'confirmed') return 'Confirmed';
  if (value === 'cancel' || value === 'cancelled' || value === 'canceled') return 'Cancel';
  if (value === 'finish' || value === 'finished') return 'Finish';
  return 'Pending';
}

export function bookingStatusDisplay(status: string): string {
  const key = canonicalBookingStatus(status);
  if (key === 'Confirmed') return 'Confirmed';
  if (key === 'Pending') return 'Pending';
  if (key === 'Cancel') return 'Cancel';
  return 'Finish';
}

export function bookingStatusTone(status: string): 'success' | 'warning' | 'danger' | 'neutral' | 'info' {
  const value = status.toLowerCase();
  if (value === 'confirmed') return 'success';
  if (value === 'pending') return 'warning';
  if (value === 'cancel' || value === 'cancelled' || value === 'canceled') return 'danger';
  if (value === 'finish' || value === 'finished') return 'info';
  return 'neutral';
}

export type EnquiryStatusKey = 'Pending' | 'Processing' | 'Completed' | 'Cancel';

export function canonicalEnquiryStatus(status: string): EnquiryStatusKey {
  const value = String(status || '').trim().toLowerCase();
  if (value === 'processing' || value === 'follow-up' || value === 'followup') return 'Processing';
  if (value === 'completed' || value === 'closed') return 'Completed';
  if (value === 'cancel' || value === 'cancelled' || value === 'canceled') return 'Cancel';
  return 'Pending';
}

export function enquiryStatusLabel(status: string): string {
  const key = canonicalEnquiryStatus(status);
  if (key === 'Pending') return 'New';
  if (key === 'Processing') return 'Follow-up';
  if (key === 'Completed') return 'Closed';
  return 'Cancelled';
}

export function enquiryStatusTone(status: string): 'success' | 'warning' | 'danger' | 'neutral' | 'info' {
  const key = canonicalEnquiryStatus(status);
  if (key === 'Pending') return 'success';
  if (key === 'Processing') return 'warning';
  if (key === 'Completed') return 'neutral';
  return 'danger';
}

export function enquiryBucket(status: string): 'new' | 'followup' | 'closed' {
  const key = canonicalEnquiryStatus(status);
  if (key === 'Pending') return 'new';
  if (key === 'Processing') return 'followup';
  return 'closed';
}

export function relativeDateLabel(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const today = todayISO();
  const dateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date);
  if (dateStr === today) {
    return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(date);
  }
  const yesterday = addDaysISO(today, -1);
  if (dateStr === yesterday) return 'Yesterday';
  return dateFormatter.format(date);
}

/** Extract structured fields submitted by RequestForm.tsx into enquiryMessage. */
export function parseEnquiryMessage(message: string): {
  functionName?: string;
  preferredDate?: string;
  endDate?: string;
  spaces?: string[];
  guests?: string;
  address?: string;
} {
  const result: ReturnType<typeof parseEnquiryMessage> = {};
  if (!message) return result;
  for (const rawLine of message.split(/\r?\n/)) {
    const line = rawLine.trim();
    const match = line.match(/^([A-Za-z ]+):\s*(.+)$/);
    if (!match) continue;
    const key = match[1].toLowerCase();
    const val = match[2].trim();
    if (key === 'function') result.functionName = val;
    else if (key === 'preferred date') result.preferredDate = val;
    else if (key === 'end date') result.endDate = val;
    else if (key === 'spaces') result.spaces = val.split(',').map(s => s.trim()).filter(Boolean);
    else if (key === 'approximate guests') result.guests = val;
    else if (key === 'address') result.address = val;
  }
  return result;
}

export function telHref(mobile: string): string {
  const cleaned = mobile.replace(/[^\d+]/g, '');
  return cleaned ? 'tel:' + cleaned : '';
}

export function whatsappHref(mobile: string, text = ''): string {
  let digits = mobile.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) digits = '91' + digits;
  const query = text ? '?text=' + encodeURIComponent(text) : '';
  return 'https://wa.me/' + digits + query;
}

/** Pick a transparent isometric thumbnail matching a hall name when no uploaded backend photo is available. */
export function crmHallThumb(hallName: string, uploadedUrl = ''): string {
  if (uploadedUrl && !/no_image\.jpg/i.test(uploadedUrl)) return uploadedUrl;
  const name = hallName.toLowerCase();
  if (/roof|terrace/.test(name) && /dining/.test(name)) return '/images/crm/hall-roof-dining.webp';
  if (/roof|terrace|garden/.test(name)) return '/images/crm/hall-roof-garden.webp';
  if (/dining/.test(name)) return '/images/crm/hall-main-dining.webp';
  if (/pergola|gazebo/.test(name)) return '/images/crm/hall-pergola.webp';
  return '/images/crm/hall-grand.webp';
}

export function activeStatusTone(status: string): 'success' | 'neutral' {
  return status.toLowerCase() === 'active' ? 'success' : 'neutral';
}

export function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return '"' + text.replace(/"/g, '""') + '"';
}

export function moveItem<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) {
    return list;
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function downloadCsv(filename: string, rows: unknown[][]): void {
  const csv = '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
