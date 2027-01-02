import { useCallback, useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarDays,
  Check,
  Clock3,
  IndianRupee,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  RefreshCw,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import {
  BOOKING_STATUSES,
  getActiveFunctions,
  getActiveHalls,
  getBooking,
  getFunctionsPage,
  getHallsPage,
  updateBookingStatus,
  type Booking,
  type FunctionItem,
  type Hall,
} from './crmApi';
import {
  bookingStatusTone,
  canonicalBookingStatus,
  errorMessage,
  formatDateRange,
  formatDateTime,
  formatMoney,
  telHref,
  timeLabel,
  whatsappHref,
} from './crmUtils';
import { EmptyState, LoadingState, Spinner, tw, type Tone } from './crmUi';
import { BookingFormModal } from './CrmBookings';
import type { CrmNavigate } from './crmNav';

const STATUS_PILL_TONES: Record<Tone, string> = {
  success: 'bg-crm-booked text-white',
  warning: 'bg-[#f3dfa0] text-[#5c4310]',
  danger: 'bg-crm-terracotta text-white',
  info: 'bg-crm-finish text-white',
  neutral: 'bg-[#e4ded1] text-[#46433b]',
};

const TIMELINE_DOT_TONES: Record<Tone, string> = {
  success: 'bg-crm-booked text-white',
  warning: 'bg-[#f3dfa0] text-[#5c4310]',
  danger: 'bg-crm-terracotta text-white',
  info: 'bg-crm-finish text-white',
  neutral: 'bg-[#d8d1c2] text-crm-ink-soft',
};

export default function CrmBookingDetail({
  bookingId,
  navigate,
  onChanged,
}: {
  bookingId: number;
  navigate: CrmNavigate;
  onChanged: () => void;
}) {
  const [booking, setBooking] = useState<Booking | null>(null);
  const [halls, setHalls] = useState<Hall[]>([]);
  const [functions, setFunctions] = useState<FunctionItem[]>([]);
  const [activeHalls, setActiveHalls] = useState<Hall[]>([]);
  const [activeFunctions, setActiveFunctions] = useState<FunctionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [busyStatus, setBusyStatus] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [bRes, hRes, fRes, ahRes, afRes] = await Promise.allSettled([
      getBooking(bookingId),
      getHallsPage({ perPage: 100 }),
      getFunctionsPage({ perPage: 100 }),
      getActiveHalls(),
      getActiveFunctions(),
    ]);
    if (bRes.status === 'fulfilled') setBooking(bRes.value);
    else setError(errorMessage(bRes.reason, 'We could not load this booking.'));
    if (hRes.status === 'fulfilled') setHalls(hRes.value.items);
    if (fRes.status === 'fulfilled') setFunctions(fRes.value.items);
    if (ahRes.status === 'fulfilled') setActiveHalls(ahRes.value);
    if (afRes.status === 'fulfilled') setActiveFunctions(afRes.value);
    setLoading(false);
  }, [bookingId]);

  useEffect(() => {
    void load();
  }, [load]);

  const functionName = useMemo(() => {
    if (!booking) return '';
    return functions.find(f => String(f.id) === booking.booking_function_id)?.functions
      || (booking.booking_function_id ? 'Function #' + booking.booking_function_id : 'Event');
  }, [booking, functions]);

  const bookedHallNames = useMemo(() => {
    if (!booking) return [];
    return booking.booking_hall_ids.map(
      id => halls.find(h => String(h.id) === id)?.hall || 'Hall #' + id,
    );
  }, [booking, halls]);

  const handleStatusChange = async (nextStatus: string) => {
    if (!booking || busyStatus) return;
    const current = canonicalBookingStatus(booking.booking_status);
    if (nextStatus === current) return;
    setBusyStatus(true);
    try {
      await updateBookingStatus(booking.id, nextStatus);
      setBooking({ ...booking, booking_status: nextStatus });
      onChanged();
    } finally {
      setBusyStatus(false);
    }
  };

  if (loading) {
    return (
      <div className={tw.page}>
        <section className={tw.card}><LoadingState variant="detail" label="Loading booking details…" /></section>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className={tw.page}>
        <button type="button" className="inline-flex w-fit items-center gap-1.5 text-[12.5px] font-semibold text-crm-muted hover:text-crm-forest-deep" onClick={() => navigate('/crm/bookings')}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to bookings
        </button>
        <section className={tw.card}>
          <EmptyState
            icon={<AlertTriangle size={24} />}
            title="Booking unavailable"
            message={error || 'This booking could not be found.'}
            action={
              <button type="button" className={tw.btnPrimary} onClick={() => void load()}>
                <RefreshCw size={15} aria-hidden="true" /> Retry
              </button>
            }
          />
        </section>
      </div>
    );
  }

  const currentStatus = canonicalBookingStatus(booking.booking_status);
  const tone = bookingStatusTone(currentStatus);
  const primaryPin = bookedHallNames[0] || 'Grand Hall';
  const secondaryPin = bookedHallNames[1];
  const phoneUrl = telHref(booking.booking_mobile_no);
  const waUrl = whatsappHref(
    booking.booking_mobile_no,
    `Hello ${booking.booking_full_name}, regarding your ${functionName} booking at Aarambika on ${formatDateRange(booking.booking_from_date, booking.booking_to_date)}.`,
  );

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <button type="button" className="mb-1 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-crm-muted hover:text-crm-forest-deep" onClick={() => navigate('/crm/bookings')}>
            <ArrowLeft size={14} aria-hidden="true" /> Back to bookings
          </button>
          <h1 className={tw.pageHeading}>{booking.booking_full_name || 'Booking details'}</h1>
          <p className={tw.pageSubheading}>{functionName} · Booking #{booking.id}</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <div className="inline-flex items-center gap-1.5">
            <select
              className={clsx('crm-status-select h-[30px] cursor-pointer rounded-full pl-3 font-crm-sans text-[11.5px] font-bold', STATUS_PILL_TONES[tone])}
              value={currentStatus}
              onChange={e => void handleStatusChange(e.target.value)}
              disabled={busyStatus}
              aria-label="Update booking status"
            >
              {BOOKING_STATUSES.map(status => <option key={status} value={status}>{status}</option>)}
            </select>
            {busyStatus && <Spinner size={14} />}
          </div>
          <button type="button" className={tw.btnSoftSm} onClick={() => setEditing(true)}>
            <Pencil size={14} aria-hidden="true" /> Edit booking
          </button>
        </div>
      </header>

      <section className="flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-2xl border border-crm-line bg-crm-surface px-5 py-3.5 shadow-crm" aria-label="Booking overview">
        <div className="inline-flex items-center gap-2 text-[13.5px] text-crm-ink-soft">
          <Users size={16} strokeWidth={1.7} className="text-crm-gold-ink" aria-hidden="true" />
          <strong className="font-bold text-crm-forest-deep">{booking.booking_full_name || 'Unnamed guest'}</strong>
        </div>
        <span className="hidden h-4 w-px bg-crm-line sm:inline-block" aria-hidden="true" />
        <div className="inline-flex items-center gap-2 text-[13.5px] text-crm-ink-soft">
          <Building2 size={16} strokeWidth={1.7} className="text-crm-gold-ink" aria-hidden="true" />
          <span>{functionName}</span>
        </div>
        <span className="hidden h-4 w-px bg-crm-line sm:inline-block" aria-hidden="true" />
        <div className="inline-flex items-center gap-2 text-[13.5px] text-crm-ink-soft">
          <CalendarDays size={15} strokeWidth={1.7} aria-hidden="true" />
          <span>{formatDateRange(booking.booking_from_date, booking.booking_to_date)}</span>
        </div>
        <span className="hidden h-4 w-px bg-crm-line sm:inline-block" aria-hidden="true" />
        <div className="inline-flex items-center gap-2 text-[13.5px] text-crm-ink-soft">
          <IndianRupee size={15} strokeWidth={1.8} className="text-crm-gold-ink" aria-hidden="true" />
          <strong className="font-bold text-crm-forest-deep tabular-nums">{formatMoney(booking.booking_amount)}</strong>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,0.85fr)]">
        <section className={clsx(tw.card, 'flex flex-col gap-4')}>
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-crm-line pb-3">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-crm-muted">Reserved spaces</span>
            <div className={tw.hallChips}>
              {(bookedHallNames.length ? bookedHallNames : ['Venue TBC']).map(name => (
                <span key={name} className="inline-flex items-center gap-1.5 rounded-full border border-[#c8decb] bg-[#ebf4ec] px-3 py-1 text-xs font-semibold text-[#225a37]">
                  <MapPin size={12} aria-hidden="true" /> {name}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-1 items-center justify-center rounded-xl bg-crm-tint p-3">
            <img
              src="/images/crm/booking-detail-iso.webp"
              alt="Isometric illustration of Aarambika Convention Hall and Main Dining Courtyard"
              className="h-auto max-h-[340px] w-full object-contain"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-crm-line pt-3.5 sm:grid-cols-3">
            <div className="flex items-start gap-2.5">
              <Building2 size={17} strokeWidth={1.7} className="mt-0.5 flex-none text-crm-gold-ink" aria-hidden="true" />
              <span className="flex flex-col">
                <strong className="text-[13px] font-bold text-crm-forest-deep">{primaryPin}</strong>
                <small className="text-[11.5px] text-crm-muted">{secondaryPin ? `+ ${secondaryPin}` : bookedHallNames.length ? 'Reserved space' : 'Venue TBC'}</small>
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <UtensilsCrossed size={17} strokeWidth={1.7} className="mt-0.5 flex-none text-crm-gold-ink" aria-hidden="true" />
              <span className="flex flex-col">
                <strong className="text-[13px] font-bold text-crm-forest-deep">Time slots</strong>
                <small className="text-[11.5px] text-crm-muted">
                  {booking.times.length
                    ? booking.times.map(t => timeLabel(t.booking_from_time) + '–' + timeLabel(t.booking_to_time)).join(', ')
                    : 'Schedule flexible'}
                </small>
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin size={17} strokeWidth={1.7} className="mt-0.5 flex-none text-crm-gold-ink" aria-hidden="true" />
              <span className="flex flex-col">
                <strong className="text-[13px] font-bold text-crm-forest-deep">Booking #{booking.id}</strong>
                <small className="text-[11.5px] text-crm-muted">{booking.booking_hall_ids.length || 0} {booking.booking_hall_ids.length === 1 ? 'area' : 'areas'} selected</small>
              </span>
            </div>
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          <section className={tw.card}>
            <h2 className={tw.cardHeading}>Booking summary</h2>
            <dl className="mt-3 flex flex-col divide-y divide-[#f0ebe2]">
              {[
                ['Venue areas', bookedHallNames.length ? bookedHallNames.join(' + ') : 'Not assigned'],
                ['Event type', functionName],
                ['Event dates', formatDateRange(booking.booking_from_date, booking.booking_to_date)],
                ...(booking.booking_no_of_people ? [['Guests', booking.booking_no_of_people]] : []),
                ['Amount', formatMoney(booking.booking_amount)],
                ['Mobile', booking.booking_mobile_no || '—'],
                ...(booking.booking_email_id ? [['Email', booking.booking_email_id]] : []),
                ...(booking.booking_address ? [['Address', booking.booking_address]] : []),
              ].map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-4 py-2.5 text-[13px]">
                  <dt className="text-crm-muted">{label}</dt>
                  <dd className="m-0 text-right font-semibold text-crm-forest-deep">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className={tw.card}>
            <div className="flex flex-col gap-2.5">
              {waUrl && (
                <a className={clsx(tw.btnPrimary, 'w-full')} href={waUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={16} aria-hidden="true" /> WhatsApp customer
                </a>
              )}
              <div className="grid grid-cols-2 gap-2">
                {phoneUrl && (
                  <a className={tw.btnSoft} href={phoneUrl}>
                    <Phone size={15} aria-hidden="true" /> Call
                  </a>
                )}
                {booking.booking_email_id && (
                  <a className={tw.btnSoft} href={'mailto:' + booking.booking_email_id}>
                    <Mail size={15} aria-hidden="true" /> Email
                  </a>
                )}
              </div>
            </div>
          </section>

          <section className={tw.card}>
            <h2 className={tw.cardHeading}>Booking timeline</h2>
            <ol className="mt-3.5 flex list-none flex-col gap-4 p-0">
              <li className="relative flex items-start gap-3">
                <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-[#e5f1e7] text-[#225a37]"><Check size={12} strokeWidth={2.5} aria-hidden="true" /></span>
                <span className="flex flex-col">
                  <strong className="text-[13px] font-bold text-crm-forest-deep">Booking created</strong>
                  <small className="text-[11.5px] text-crm-muted">{booking.created_at ? formatDateTime(booking.created_at) : 'Recorded in system'}</small>
                </span>
              </li>
              {booking.updated_at && booking.updated_at !== booking.created_at && (
                <li className="relative flex items-start gap-3">
                  <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-[#e5f1e7] text-[#225a37]"><Clock3 size={12} strokeWidth={2.2} aria-hidden="true" /></span>
                  <span className="flex flex-col">
                    <strong className="text-[13px] font-bold text-crm-forest-deep">Last updated</strong>
                    <small className="text-[11.5px] text-crm-muted">{formatDateTime(booking.updated_at)}</small>
                  </span>
                </li>
              )}
              <li className="relative flex items-start gap-3">
                <span className={clsx('grid h-6 w-6 flex-none place-items-center rounded-full', TIMELINE_DOT_TONES[tone])}>
                  <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                </span>
                <span className="flex flex-col">
                  <strong className="text-[13px] font-bold text-crm-forest-deep">Status: {currentStatus}</strong>
                  <small className="text-[11.5px] text-crm-muted">
                    {currentStatus === 'Confirmed'
                      ? 'Date confirmed for the guest'
                      : currentStatus === 'Finish'
                        ? 'Celebration completed'
                        : currentStatus === 'Cancel'
                          ? 'Booking cancelled'
                          : 'Awaiting confirmation'}
                  </small>
                </span>
              </li>
            </ol>
          </section>
        </aside>
      </div>

      {editing && (
        <BookingFormModal
          bookingId={booking.id}
          activeFunctions={activeFunctions}
          activeHalls={activeHalls}
          allFunctions={functions}
          allHalls={halls}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            onChanged();
            void load();
          }}
        />
      )}
    </div>
  );
}
