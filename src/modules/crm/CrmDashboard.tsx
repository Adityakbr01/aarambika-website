import { useCallback, useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  IndianRupee,
  Layers,
  LayoutTemplate,
  Mail,
  MapPin,
  MessageSquare,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { hallCover } from '../../lib/api';
import {
  BOOKING_STATUSES,
  getAllBookings,
  getDashboardSummary,
  getFunctionsPage,
  getHallsPage,
  pickNumber,
  type Booking,
  type FunctionItem,
  type Hall,
} from './crmApi';
import { useCrmAuth } from './crmAuth';
import {
  addDaysISO,
  bookingCoversDate,
  bookingStatusTone,
  canonicalBookingStatus,
  crmHallThumb,
  formatCompactMoney,
  formatLongDate,
  formatMoney,
  monthKeyOf,
  timeLabel,
  todayISO,
  type BookingStatusKey,
} from './crmUtils';
import { Badge, EmptyState, LoadingState, Spinner, tw } from './crmUi';
import type { CrmNavigate } from './crmNav';

const STATUS_COLORS: Record<BookingStatusKey, string> = {
  Confirmed: '#2e6f45',
  Pending: '#c4963e',
  Finish: '#6c8577',
  Cancel: '#bc6045',
};

function lastSixMonths() {
  const today = todayISO();
  const [year, month] = today.split('-').map(Number);
  const base = new Date(Date.UTC(year, (month || 1) - 1, 1));
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - (5 - index), 1));
    return {
      key: date.toISOString().slice(0, 7),
      label: date.toLocaleString('en-IN', { month: 'short', timeZone: 'UTC' }),
    };
  });
}

export default function CrmDashboard({
  navigate,
  onNewBooking,
}: {
  navigate: CrmNavigate;
  onNewBooking: () => void;
}) {
  const { isAdmin, hasEmail } = useCrmAuth();
  const [selectedDate, setSelectedDate] = useState(() => todayISO());
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [halls, setHalls] = useState<Hall[]>([]);
  const [functions, setFunctions] = useState<FunctionItem[]>([]);
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    else setRefreshing(true);
    setError('');
    const [bRes, hRes, fRes, dRes] = await Promise.allSettled([
      getAllBookings(true),
      getHallsPage({ perPage: 100 }),
      getFunctionsPage({ perPage: 100 }),
      getDashboardSummary(),
    ]);
    if (bRes.status === 'fulfilled') setBookings(bRes.value);
    if (hRes.status === 'fulfilled') setHalls(hRes.value.items);
    if (fRes.status === 'fulfilled') setFunctions(fRes.value.items);
    if (dRes.status === 'fulfilled') setSummary(dRes.value);
    if (bRes.status === 'rejected' && hRes.status === 'rejected' && fRes.status === 'rejected') {
      setError('We could not reach the live venue data right now.');
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void load(true);
  }, [load]);

  const activeHalls = useMemo(
    () => halls.filter(h => String(h.hall_status).toLowerCase() === 'active'),
    [halls],
  );
  const hallMap = useMemo(() => new Map(halls.map(h => [String(h.id), h])), [halls]);
  const functionMap = useMemo(() => new Map(functions.map(f => [String(f.id), f.functions])), [functions]);

  const functionName = useCallback(
    (id: string) => functionMap.get(String(id)) || (id ? 'Function #' + id : 'Event'),
    [functionMap],
  );
  const hallNames = useCallback(
    (ids: string[]) => ids.map(id => hallMap.get(String(id))?.hall || 'Hall #' + id),
    [hallMap],
  );

  const dayBookings = useMemo(
    () => bookings.filter(b => canonicalBookingStatus(b.booking_status) !== 'Cancel' && bookingCoversDate(b, selectedDate)),
    [bookings, selectedDate],
  );

  const bookedHallIds = useMemo(() => {
    const ids = new Set<string>();
    for (const b of dayBookings) b.booking_hall_ids.forEach(id => ids.add(String(id)));
    return ids;
  }, [dayBookings]);

  const areasInUse = useMemo(
    () => activeHalls.length ? activeHalls.filter(h => bookedHallIds.has(String(h.id))).length : bookedHallIds.size,
    [activeHalls, bookedHallIds],
  );
  const areasFree = Math.max(0, activeHalls.length - areasInUse);

  const statusCounts = useMemo(() => {
    const counts: Record<BookingStatusKey, number> = { Confirmed: 0, Pending: 0, Finish: 0, Cancel: 0 };
    let value = 0;
    for (const b of bookings) {
      const key = canonicalBookingStatus(b.booking_status);
      counts[key] += 1;
      if (key !== 'Cancel') value += Number.isFinite(b.booking_amount) ? b.booking_amount : 0;
    }
    return { counts, value, total: bookings.length };
  }, [bookings]);

  const monthly = useMemo(() => {
    const months = lastSixMonths();
    return months.map(m => {
      const rows = bookings.filter(b => monthKeyOf(b.booking_from_date || b.created_at) === m.key && canonicalBookingStatus(b.booking_status) !== 'Cancel');
      return {
        ...m,
        count: rows.length,
        value: rows.reduce((sum, b) => sum + b.booking_amount, 0),
        current: m.key === months[months.length - 1].key,
      };
    });
  }, [bookings]);
  const maxMonthCount = Math.max(1, ...monthly.map(m => m.count));

  const today = todayISO();
  const activeFunctionsCount = functions.filter(f => String(f.functions_status).toLowerCase() === 'active').length;
  const templateCount = pickNumber(summary, ['template_count', 'templates_count', 'templates', 'total_templates']) ?? 0;
  const enquiryCount = pickNumber(summary, ['enquiry_count', 'enquiries_count', 'enquiries', 'total_enquiries']) ?? 0;
  const newsletterCount = pickNumber(summary, ['newsletter_count', 'newsletters_count', 'newsletters', 'newsletter', 'total_newsletters']) ?? 0;

  const kpiTile = 'flex flex-col gap-1.5 rounded-[14px] border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-crm';

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Venue overview</h1>
          <p className={tw.pageSubheading}>
            Live space availability, upcoming schedule and booking momentum.
          </p>
        </div>
        <div className={tw.pageHeaderControls}>
          <div className="inline-flex h-[34px] items-center rounded-[9px] border border-crm-line-strong bg-crm-surface">
            <button
              type="button"
              className="grid h-full w-[30px] place-items-center text-crm-ink-soft hover:bg-crm-bg"
              onClick={() => setSelectedDate(d => addDaysISO(d, -1))}
              aria-label="Previous day"
            >
              <ChevronLeft size={15} />
            </button>
            <label className="relative inline-flex h-full cursor-pointer items-center gap-1.5 border-x border-crm-line px-2.5 text-[12.5px] font-semibold text-crm-forest-deep">
              <CalendarDays size={14} aria-hidden="true" />
              <span>{formatLongDate(selectedDate)}</span>
              <input
                type="date"
                className="absolute inset-0 cursor-pointer opacity-0"
                value={selectedDate}
                onChange={e => e.target.value && setSelectedDate(e.target.value)}
                aria-label="Select overview date"
              />
            </label>
            <button
              type="button"
              className="grid h-full w-[30px] place-items-center text-crm-ink-soft hover:bg-crm-bg"
              onClick={() => setSelectedDate(d => addDaysISO(d, 1))}
              aria-label="Next day"
            >
              <ChevronRight size={15} />
            </button>
          </div>
          {selectedDate !== today && (
            <button type="button" className={tw.btnSoftSm} onClick={() => setSelectedDate(today)}>
              Today
            </button>
          )}
          <button
            type="button"
            className={tw.btnSoftSm}
            onClick={() => void load(false)}
            disabled={refreshing || loading}
          >
            {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />}
            Refresh
          </button>
        </div>
      </header>

      {error ? (
        <section className={tw.card}>
          <EmptyState
            icon={<AlertTriangle size={24} />}
            title="Could not load venue overview"
            message={error}
            action={
              <button type="button" className={tw.btnPrimary} onClick={() => void load(true)}>
                <RefreshCw size={15} aria-hidden="true" /> Retry
              </button>
            }
          />
        </section>
      ) : (
        <>
          <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4" aria-label="Key venue metrics">
            <button type="button" className={clsx(kpiTile, 'border-[#d8e6da] bg-[#eff5f0]')} onClick={() => navigate('/crm/calendar')}>
              <span className="flex w-full items-center justify-between text-crm-ink-soft">
                <small className="text-xs font-semibold">Events on date</small>
                <CalendarDays size={16} aria-hidden="true" />
              </span>
              <strong className="font-crm-sans text-[1.9rem] font-extrabold leading-none tracking-[-0.03em] text-crm-forest-deep tabular-nums">
                {loading ? <span className={tw.skel} style={{ width: 44, height: 28 }} aria-hidden="true" /> : dayBookings.length}
              </strong>
              <span className="text-[11.5px] text-crm-muted">{selectedDate === today ? 'Scheduled today' : formatLongDate(selectedDate)}</span>
            </button>

            <button type="button" className={clsx(kpiTile, 'border-[#efe2c6] bg-[#faf3e5]')} onClick={() => navigate('/crm/events-areas')}>
              <span className="flex w-full items-center justify-between text-crm-ink-soft">
                <small className="text-xs font-semibold">Areas in use</small>
                <Layers size={16} aria-hidden="true" />
              </span>
              <strong className="font-crm-sans text-[1.9rem] font-extrabold leading-none tracking-[-0.03em] text-crm-forest-deep tabular-nums">
                {loading ? <span className={tw.skel} style={{ width: 44, height: 28 }} aria-hidden="true" /> : areasInUse}
              </strong>
              <span className="text-[11.5px] text-crm-muted">of {activeHalls.length || 0} active venue areas</span>
            </button>

            <button type="button" className={clsx(kpiTile, 'border-[#d4e3df] bg-[#edf4f2]')} onClick={() => navigate('/crm/calendar')}>
              <span className="flex w-full items-center justify-between text-crm-ink-soft">
                <small className="text-xs font-semibold">Areas free</small>
                <CheckCircle2 size={16} aria-hidden="true" />
              </span>
              <strong className="font-crm-sans text-[1.9rem] font-extrabold leading-none tracking-[-0.03em] text-crm-forest-deep tabular-nums">
                {loading ? <span className={tw.skel} style={{ width: 44, height: 28 }} aria-hidden="true" /> : areasFree}
              </strong>
              <span className="text-[11.5px] text-crm-muted">Available for new bookings</span>
            </button>

            <button type="button" className={clsx(kpiTile, 'border-crm-line bg-crm-surface')} onClick={() => navigate('/crm/reports')}>
              <span className="flex w-full items-center justify-between text-crm-ink-soft">
                <small className="text-xs font-semibold">Active booking value</small>
                <IndianRupee size={16} aria-hidden="true" />
              </span>
              <strong
                className="font-crm-sans text-[1.9rem] font-extrabold leading-none tracking-[-0.03em] text-crm-forest-deep tabular-nums"
                title={formatMoney(statusCounts.value)}
              >
                {loading ? <span className={tw.skel} style={{ width: 88, height: 28 }} aria-hidden="true" /> : formatCompactMoney(statusCounts.value)}
              </strong>
              <span className="text-[11.5px] text-crm-muted">{statusCounts.counts.Confirmed} confirmed · {statusCounts.counts.Pending} pending</span>
            </button>
          </section>

          <section className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Marketing and inbox summary">
            {isAdmin && (
              <button type="button" className="flex items-center gap-3 rounded-[14px] border border-crm-line bg-crm-surface px-4 py-3 text-left transition hover:border-crm-gold-line hover:shadow-crm" onClick={() => navigate('/crm/templates')}>
                <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-crm-forest-soft text-crm-forest"><LayoutTemplate size={17} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <small className="block text-[11px] font-semibold text-crm-muted">Message templates</small>
                  <strong className="text-lg font-extrabold text-crm-forest-deep tabular-nums">{loading ? <span className={tw.skel} style={{ width: 32, height: 18 }} /> : templateCount}</strong>
                </span>
                <ArrowUpRight size={14} className="text-crm-muted" aria-hidden="true" />
              </button>
            )}
            <button type="button" className="flex items-center gap-3 rounded-[14px] border border-crm-line bg-crm-surface px-4 py-3 text-left transition hover:border-crm-gold-line hover:shadow-crm" onClick={() => navigate('/crm/enquiries')}>
              <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-[#faf3e4] text-crm-gold-ink"><MessageSquare size={17} aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
                <small className="block text-[11px] font-semibold text-crm-muted">Customer enquiries</small>
                <strong className="text-lg font-extrabold text-crm-forest-deep tabular-nums">{loading ? <span className={tw.skel} style={{ width: 32, height: 18 }} /> : enquiryCount}</strong>
              </span>
              <ArrowUpRight size={14} className="text-crm-muted" aria-hidden="true" />
            </button>
            {hasEmail && (
              <button type="button" className="flex items-center gap-3 rounded-[14px] border border-crm-line bg-crm-surface px-4 py-3 text-left transition hover:border-crm-gold-line hover:shadow-crm" onClick={() => navigate('/crm/newsletter')}>
                <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-[#fbeee9] text-crm-terracotta"><Mail size={17} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <small className="block text-[11px] font-semibold text-crm-muted">Newsletter subscribers</small>
                  <strong className="text-lg font-extrabold text-crm-forest-deep tabular-nums">{loading ? <span className={tw.skel} style={{ width: 32, height: 18 }} /> : newsletterCount}</strong>
                </span>
                <ArrowUpRight size={14} className="text-crm-muted" aria-hidden="true" />
              </button>
            )}
          </section>

          <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.9fr)]">
            <article className={clsx(tw.card, 'flex flex-col gap-3.5')}>
              <header className="flex items-start justify-between gap-3">
                <div>
                  <h2 className={tw.cardHeading}>Estate availability</h2>
                  <p className={tw.cardSub}>Live status for {formatLongDate(selectedDate)}</p>
                </div>
                <button type="button" className={tw.textLink} onClick={() => navigate('/crm/calendar')}>
                  Full calendar <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </header>

              <div className="flex flex-wrap gap-2" role="list" aria-label="Area availability badges">
                {loading && activeHalls.length === 0
                  ? [0, 1, 2, 3, 4].map(i => (
                    <span key={i} className={clsx(tw.skel, 'inline-block h-7 rounded-full')} style={{ width: i % 2 === 0 ? 124 : 104 }} aria-hidden="true" />
                  ))
                  : activeHalls.map(hall => {
                    const isBooked = bookedHallIds.has(String(hall.id));
                    const matched = dayBookings.find(b => b.booking_hall_ids.includes(String(hall.id)));
                    return (
                      <button
                        key={hall.id}
                        type="button"
                        role="listitem"
                        className={clsx(
                          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition hover:-translate-y-px',
                          isBooked
                            ? 'border-[#e8cbc2] bg-[#fbeee9] text-[#8d3b29]'
                            : 'border-[#c8decb] bg-[#ebf4ec] text-[#225a37]',
                        )}
                        onClick={() => matched ? navigate(`/crm/bookings/${matched.id}`) : navigate('/crm/calendar')}
                      >
                        <MapPin size={12} aria-hidden="true" />
                        <span>{hall.hall}</span>
                        <strong className="font-bold">{isBooked ? 'Booked' : 'Free'}</strong>
                      </button>
                    );
                  })}
              </div>

              <div className="flex flex-1 items-center justify-center rounded-xl bg-crm-tint p-3">
                <img
                  src="/images/crm/venue-overview-iso.webp"
                  alt="Isometric view of Aarambika Convention Hall, rooftop garden, dining pavilion and pergola"
                  className="h-auto max-h-[340px] w-full object-contain"
                />
              </div>
            </article>

            <article className={clsx(tw.card, 'flex flex-col gap-3.5')}>
              <header className="flex items-start justify-between gap-3">
                <div>
                  <h2 className={tw.cardHeading}>Day schedule</h2>
                  <p className={tw.cardSub}>{dayBookings.length} {dayBookings.length === 1 ? 'event' : 'events'} on {formatLongDate(selectedDate)}</p>
                </div>
                <button type="button" className={tw.textLink} onClick={() => navigate('/crm/bookings')}>
                  All <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </header>

              {loading ? (
                <LoadingState variant="rail" label="Loading schedule…" />
              ) : dayBookings.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-crm-line-strong bg-crm-tint p-7 text-center text-crm-muted">
                  <CalendarDays size={26} strokeWidth={1.4} aria-hidden="true" />
                  <p className="m-0 text-[13px]">No active events on this date.</p>
                  <button type="button" className={tw.btnPrimary} onClick={onNewBooking}>
                    <Plus size={15} aria-hidden="true" /> Add booking
                  </button>
                </div>
              ) : (
                <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                  {dayBookings.map(booking => {
                    const firstHall = booking.booking_hall_ids[0] ? hallMap.get(String(booking.booking_hall_ids[0])) : undefined;
                    const thumb = crmHallThumb(firstHall?.hall || '', firstHall ? hallCover(firstHall, '') : '');
                    const status = canonicalBookingStatus(booking.booking_status);
                    return (
                      <li key={booking.id}>
                        <button
                          type="button"
                          className="flex w-full items-center gap-3 rounded-xl border border-crm-line bg-crm-surface p-2.5 text-left transition hover:border-crm-gold-line hover:bg-[#fdfbf7]"
                          onClick={() => navigate(`/crm/bookings/${booking.id}`)}
                        >
                          <span className="grid h-12 w-12 flex-none place-items-center overflow-hidden rounded-lg bg-crm-bg">
                            <img src={thumb} alt="" className="h-full w-full object-contain" />
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="flex items-center justify-between gap-2">
                              <strong className="truncate text-[13.5px] font-bold text-crm-forest-deep">{booking.booking_full_name || 'Guest'}</strong>
                              <Badge tone={bookingStatusTone(status)} dot={false}>{status}</Badge>
                            </span>
                            <span className="truncate text-xs text-crm-ink-soft">{functionName(booking.booking_function_id)} · {hallNames(booking.booking_hall_ids).join(', ') || 'Venue TBC'}</span>
                            {booking.times.length > 0 && (
                              <small className="inline-flex items-center gap-1 text-[11px] text-crm-muted">
                                <Clock3 size={11} aria-hidden="true" />
                                {booking.times.map(t => timeLabel(t.booking_from_time) + '–' + timeLabel(t.booking_to_time)).join(', ')}
                              </small>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </article>
          </section>

          <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)]">
            <article className={tw.card}>
              <header className={tw.cardHead}>
                <div>
                  <h2 className={tw.cardHeading}>Booking momentum</h2>
                  <p className={tw.cardSub}>Active bookings over the last 6 months</p>
                </div>
                <span className={tw.softPill}>{monthly[monthly.length - 1]?.count ?? 0} this month</span>
              </header>
              <div
                className="flex h-[196px] items-end gap-3 px-1 pt-3"
                role="img"
                aria-label={'Bookings per month: ' + monthly.map(m => `${m.label} ${m.count}`).join(', ')}
              >
                {monthly.map(m => {
                  const pct = m.count ? Math.max(12, Math.round((m.count / maxMonthCount) * 100)) : 4;
                  return (
                    <div key={m.key} className="flex h-full flex-1 flex-col items-center gap-1.5">
                      <div className="flex w-full flex-1 flex-col items-center justify-end gap-1">
                        <span className={clsx('text-[11px] font-bold tabular-nums', m.current ? 'text-crm-forest-deep' : 'text-crm-muted')}>{m.count}</span>
                        <div
                          className={clsx(
                            'min-h-1 w-full max-w-[40px] origin-bottom animate-crm-bar rounded-t-lg rounded-b-[3px]',
                            m.current ? 'bg-crm-forest' : m.count === 0 ? 'bg-[#eee9de]' : 'bg-[#d4dfd6]',
                          )}
                          style={{ height: pct + '%' }}
                          title={`${m.label}: ${m.count} bookings (${formatMoney(m.value)})`}
                        />
                      </div>
                      <span className={clsx('text-[11px]', m.current ? 'font-bold text-crm-forest-deep' : 'font-semibold text-crm-muted')}>{m.label}</span>
                    </div>
                  );
                })}
              </div>
            </article>

            <article className={tw.card}>
              <header className={tw.cardHead}>
                <div>
                  <h2 className={tw.cardHeading}>Status mix</h2>
                  <p className={tw.cardSub}>{statusCounts.total} total bookings · {activeFunctionsCount} active events</p>
                </div>
                <button type="button" className={tw.textLink} onClick={() => navigate('/crm/reports')}>
                  Reports <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </header>
              <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
                {BOOKING_STATUSES.map(status => {
                  const count = statusCounts.counts[status];
                  const pct = statusCounts.total ? Math.round((count / statusCounts.total) * 100) : 0;
                  return (
                    <li key={status}>
                      <div className="mb-1.5 flex items-center justify-between text-[12.5px]">
                        <span className="inline-flex items-center gap-2 font-semibold text-crm-ink-soft">
                          <i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: STATUS_COLORS[status] }} aria-hidden="true" />
                          {status}
                        </span>
                        <strong className="font-bold text-crm-forest-deep tabular-nums">
                          {count} <small className="font-medium text-crm-muted">({pct}%)</small>
                        </strong>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-crm-bg">
                        <div className="h-full rounded-full transition-[width] duration-300" style={{ width: pct + '%', background: STATUS_COLORS[status] }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </article>
          </section>
        </>
      )}
    </div>
  );
}
