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
  MapPin,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { hallCover } from '../../lib/api';
import {
  BOOKING_STATUSES,
  getAllBookings,
  getFunctionsPage,
  getHallsPage,
  type Booking,
  type FunctionItem,
  type Hall,
} from './crmApi';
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
import { Badge, EmptyState, LoadingState, Spinner } from './crmUi';
import type { CrmNavigate } from './crmNav';
import styles from './Crm.module.css';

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
  const [selectedDate, setSelectedDate] = useState(() => todayISO());
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [halls, setHalls] = useState<Hall[]>([]);
  const [functions, setFunctions] = useState<FunctionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    else setRefreshing(true);
    setError('');
    const [bRes, hRes, fRes] = await Promise.allSettled([
      getAllBookings(true),
      getHallsPage({ perPage: 100 }),
      getFunctionsPage({ perPage: 100 }),
    ]);
    if (bRes.status === 'fulfilled') setBookings(bRes.value);
    if (hRes.status === 'fulfilled') setHalls(hRes.value.items);
    if (fRes.status === 'fulfilled') setFunctions(fRes.value.items);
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

  return (
    <div className={styles.page}>
      <header className={styles.pageHeaderRow}>
        <div>
          <h1 className={styles.pageHeading}>Venue overview</h1>
          <p className={styles.pageSubheading}>
            Live space availability, upcoming schedule and booking momentum.
          </p>
        </div>
        <div className={styles.pageHeaderControls}>
          <div className={styles.dateStepper}>
            <button type="button" onClick={() => setSelectedDate(d => addDaysISO(d, -1))} aria-label="Previous day">
              <ChevronLeft size={15} />
            </button>
            <label className={styles.dateStepperLabel}>
              <CalendarDays size={14} aria-hidden="true" />
              <span>{formatLongDate(selectedDate)}</span>
              <input
                type="date"
                value={selectedDate}
                onChange={e => e.target.value && setSelectedDate(e.target.value)}
                aria-label="Select overview date"
              />
            </label>
            <button type="button" onClick={() => setSelectedDate(d => addDaysISO(d, 1))} aria-label="Next day">
              <ChevronRight size={15} />
            </button>
          </div>
          {selectedDate !== today && (
            <button type="button" className={styles.btnSoftSm} onClick={() => setSelectedDate(today)}>
              Today
            </button>
          )}
          <button
            type="button"
            className={styles.btnSoftSm}
            onClick={() => void load(false)}
            disabled={refreshing || loading}
          >
            {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />}
            Refresh
          </button>
        </div>
      </header>

      {error ? (
        <section className={styles.card}>
          <EmptyState
            icon={<AlertTriangle size={24} />}
            title="Could not load venue overview"
            message={error}
            action={
              <button type="button" className={styles.btnPrimary} onClick={() => void load(true)}>
                <RefreshCw size={15} aria-hidden="true" /> Retry
              </button>
            }
          />
        </section>
      ) : (
        <>
          {/* Top 4 pastel-tinted metric cards */}
          <section className={styles.kpiQuad} aria-label="Key venue metrics">
            <button type="button" className={clsx(styles.kpiTile, styles.kpiMint)} onClick={() => navigate('/crm/calendar')}>
              <span className={styles.kpiTop}>
                <small>Events on date</small>
                <CalendarDays size={16} aria-hidden="true" />
              </span>
              <strong>{loading ? <span className={styles.skel} style={{ width: 44, height: 28 }} aria-hidden="true" /> : dayBookings.length}</strong>
              <span className={styles.kpiMeta}>{selectedDate === today ? 'Scheduled today' : formatLongDate(selectedDate)}</span>
            </button>

            <button type="button" className={clsx(styles.kpiTile, styles.kpiAmber)} onClick={() => navigate('/crm/events-areas')}>
              <span className={styles.kpiTop}>
                <small>Areas in use</small>
                <Layers size={16} aria-hidden="true" />
              </span>
              <strong>{loading ? <span className={styles.skel} style={{ width: 44, height: 28 }} aria-hidden="true" /> : areasInUse}</strong>
              <span className={styles.kpiMeta}>of {activeHalls.length || 0} active venue areas</span>
            </button>

            <button type="button" className={clsx(styles.kpiTile, styles.kpiSage)} onClick={() => navigate('/crm/calendar')}>
              <span className={styles.kpiTop}>
                <small>Areas free</small>
                <CheckCircle2 size={16} aria-hidden="true" />
              </span>
              <strong>{loading ? <span className={styles.skel} style={{ width: 44, height: 28 }} aria-hidden="true" /> : areasFree}</strong>
              <span className={styles.kpiMeta}>Available for new bookings</span>
            </button>

            <button type="button" className={clsx(styles.kpiTile, styles.kpiNeutral)} onClick={() => navigate('/crm/reports')}>
              <span className={styles.kpiTop}>
                <small>Active booking value</small>
                <IndianRupee size={16} aria-hidden="true" />
              </span>
              <strong title={formatMoney(statusCounts.value)}>{loading ? <span className={styles.skel} style={{ width: 88, height: 28 }} aria-hidden="true" /> : formatCompactMoney(statusCounts.value)}</strong>
              <span className={styles.kpiMeta}>{statusCounts.counts.Confirmed} confirmed · {statusCounts.counts.Pending} pending</span>
            </button>
          </section>

          {/* Main 2-column Bento row: Transparent estate visual + selected day schedule */}
          <section className={styles.overviewBento}>
            <article className={clsx(styles.card, styles.estateCard)}>
              <header className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardHeading}>Estate availability</h2>
                  <p className={styles.cardSub}>Live status for {formatLongDate(selectedDate)}</p>
                </div>
                <button type="button" className={styles.textLink} onClick={() => navigate('/crm/calendar')}>
                  Full calendar <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </header>

              {/* Area status badges cleanly arranged OUTSIDE the illustration — zero overlap */}
              <div className={styles.estateChipBar} role="list" aria-label="Area availability badges">
                {loading && activeHalls.length === 0
                  ? [0, 1, 2, 3, 4].map(i => (
                    <span key={i} className={clsx(styles.skel, styles.skelPill)} style={{ width: i % 2 === 0 ? 124 : 104 }} aria-hidden="true" />
                  ))
                  : activeHalls.map(hall => {
                  const isBooked = bookedHallIds.has(String(hall.id));
                  const matched = dayBookings.find(b => b.booking_hall_ids.includes(String(hall.id)));
                  return (
                    <button
                      key={hall.id}
                      type="button"
                      role="listitem"
                      className={clsx(styles.estateStatusChip, isBooked ? styles.chipBooked : styles.chipFree)}
                      onClick={() => matched ? navigate(`/crm/bookings/${matched.id}`) : navigate('/crm/calendar')}
                    >
                      <MapPin size={12} aria-hidden="true" />
                      <span>{hall.hall}</span>
                      <strong>{isBooked ? 'Booked' : 'Free'}</strong>
                    </button>
                  );
                })}
              </div>

              <div className={styles.estateArtFrame}>
                <img
                  src="/images/crm/venue-overview-iso.webp"
                  alt="Isometric view of Aarambika Convention Hall, rooftop garden, dining pavilion and pergola"
                  className={styles.estateArtImg}
                />
              </div>
            </article>

            <article className={clsx(styles.card, styles.scheduleCard)}>
              <header className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardHeading}>Day schedule</h2>
                  <p className={styles.cardSub}>{dayBookings.length} {dayBookings.length === 1 ? 'event' : 'events'} on {formatLongDate(selectedDate)}</p>
                </div>
                <button type="button" className={styles.textLink} onClick={() => navigate('/crm/bookings')}>
                  All <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </header>

              {loading ? (
                <LoadingState variant="rail" label="Loading schedule…" />
              ) : dayBookings.length === 0 ? (
                <div className={styles.scheduleEmpty}>
                  <CalendarDays size={26} strokeWidth={1.4} aria-hidden="true" />
                  <p>No active events on this date.</p>
                  <button type="button" className={styles.btnPrimary} onClick={onNewBooking}>
                    <Plus size={15} aria-hidden="true" /> Add booking
                  </button>
                </div>
              ) : (
                <ul className={styles.scheduleList}>
                  {dayBookings.map(booking => {
                    const firstHall = booking.booking_hall_ids[0] ? hallMap.get(String(booking.booking_hall_ids[0])) : undefined;
                    const thumb = crmHallThumb(firstHall?.hall || '', firstHall ? hallCover(firstHall, '') : '');
                    const status = canonicalBookingStatus(booking.booking_status);
                    return (
                      <li key={booking.id}>
                        <button
                          type="button"
                          className={styles.scheduleRow}
                          onClick={() => navigate(`/crm/bookings/${booking.id}`)}
                        >
                          <span className={styles.scheduleThumbWrap}>
                            <img src={thumb} alt="" className={styles.scheduleThumb} />
                          </span>
                          <span className={styles.scheduleBody}>
                            <span className={styles.scheduleTitleLine}>
                              <strong>{booking.booking_full_name || 'Guest'}</strong>
                              <Badge tone={bookingStatusTone(status)} dot={false}>{status}</Badge>
                            </span>
                            <span className={styles.scheduleMeta}>{functionName(booking.booking_function_id)} · {hallNames(booking.booking_hall_ids).join(', ') || 'Venue TBC'}</span>
                            {booking.times.length > 0 && (
                              <small className={styles.scheduleTime}>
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

          {/* Bottom Bento Row: 6-month momentum chart + status breakdown */}
          <section className={styles.overviewBottomBento}>
            <article className={styles.card}>
              <header className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardHeading}>Booking momentum</h2>
                  <p className={styles.cardSub}>Active bookings over the last 6 months</p>
                </div>
                <span className={styles.softPill}>{monthly[monthly.length - 1]?.count ?? 0} this month</span>
              </header>
              <div
                className={styles.barChart}
                role="img"
                aria-label={'Bookings per month: ' + monthly.map(m => `${m.label} ${m.count}`).join(', ')}
              >
                {monthly.map(m => {
                  const pct = m.count ? Math.max(12, Math.round((m.count / maxMonthCount) * 100)) : 4;
                  return (
                    <div key={m.key} className={styles.barCol}>
                      <div className={styles.barTrack}>
                        <span className={clsx(styles.barValue, m.current && styles.barValueActive)}>{m.count}</span>
                        <div
                          className={clsx(styles.bar, m.current && styles.barActive, m.count === 0 && styles.barZero)}
                          style={{ height: pct + '%' }}
                          title={`${m.label}: ${m.count} bookings (${formatMoney(m.value)})`}
                        />
                      </div>
                      <span className={clsx(styles.barLabel, m.current && styles.barLabelActive)}>{m.label}</span>
                    </div>
                  );
                })}
              </div>
            </article>

            <article className={styles.card}>
              <header className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardHeading}>Status mix</h2>
                  <p className={styles.cardSub}>{statusCounts.total} total bookings · {activeFunctionsCount} active events</p>
                </div>
                <button type="button" className={styles.textLink} onClick={() => navigate('/crm/reports')}>
                  Reports <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </header>
              <ul className={styles.progressList}>
                {BOOKING_STATUSES.map(status => {
                  const count = statusCounts.counts[status];
                  const pct = statusCounts.total ? Math.round((count / statusCounts.total) * 100) : 0;
                  return (
                    <li key={status}>
                      <div className={styles.progressLabelRow}>
                        <span><i style={{ background: STATUS_COLORS[status] }} aria-hidden="true" />{status}</span>
                        <strong>{count} <small>({pct}%)</small></strong>
                      </div>
                      <div className={styles.progressTrack}>
                        <div style={{ width: pct + '%', background: STATUS_COLORS[status] }} />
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
