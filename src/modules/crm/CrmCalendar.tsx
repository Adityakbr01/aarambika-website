import { useCallback, useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Heart,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { hallCover } from '../../lib/api';
import {
  getActiveHalls,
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
  canonicalBookingStatus,
  crmHallThumb,
  dayHeaderParts,
  formatWeekdayDate,
  monthGridCells,
  monthKeyOf,
  monthLabelLong,
  todayISO,
  weekDaysFromISO,
} from './crmUtils';
import { EmptyState, LoadingState, Spinner } from './crmUi';
import type { CrmNavigate } from './crmNav';
import type { BookingPrefill } from './CrmBookings';
import styles from './Crm.module.css';

function occasionIcon(label: string) {
  if (/engagement|anniversary|haldi|mehendi/i.test(label)) return <Heart size={12} aria-hidden="true" />;
  if (/wedding|reception/i.test(label)) return <Sparkles size={12} aria-hidden="true" />;
  return <CalendarDays size={12} aria-hidden="true" />;
}

export default function CrmCalendar({
  navigate,
  onNewBooking,
}: {
  navigate: CrmNavigate;
  onNewBooking: (prefill?: BookingPrefill) => void;
}) {
  const [selectedDate, setSelectedDate] = useState(() => todayISO());
  const [viewMode, setViewMode] = useState<'week' | 'month'>('week');
  const [showCancelled, setShowCancelled] = useState(false);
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
    const [bRes, ahRes, hRes, fRes] = await Promise.allSettled([
      getAllBookings(true),
      getActiveHalls(),
      getHallsPage({ perPage: 100 }),
      getFunctionsPage({ perPage: 100 }),
    ]);
    if (bRes.status === 'fulfilled') setBookings(bRes.value);
    else setError('Could not load calendar bookings right now.');
    if (ahRes.status === 'fulfilled' && ahRes.value.length) setHalls(ahRes.value);
    else if (hRes.status === 'fulfilled') setHalls(hRes.value.items);
    if (fRes.status === 'fulfilled') setFunctions(fRes.value.items);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void load(true);
  }, [load]);

  const functionMap = useMemo(() => new Map(functions.map(f => [String(f.id), f.functions])), [functions]);
  const hallMap = useMemo(() => new Map(halls.map(h => [String(h.id), h.hall])), [halls]);

  const functionName = useCallback(
    (id: string) => functionMap.get(String(id)) || 'Event',
    [functionMap],
  );

  const visibleBookings = useMemo(
    () => bookings.filter(b => showCancelled || canonicalBookingStatus(b.booking_status) !== 'Cancel'),
    [bookings, showCancelled],
  );

  const currentMonthKey = monthKeyOf(selectedDate);
  const weekDays = useMemo(() => weekDaysFromISO(selectedDate), [selectedDate]);
  const monthCells = useMemo(() => monthGridCells(currentMonthKey), [currentMonthKey]);

  const rangeLabel = useMemo(() => {
    if (viewMode === 'month') return monthLabelLong(currentMonthKey);
    const first = dayHeaderParts(weekDays[0]);
    const last = dayHeaderParts(weekDays[6]);
    const year = weekDays[6].slice(0, 4);
    return `${first.weekday} ${first.dayNum} ${first.monthShort} – ${last.weekday} ${last.dayNum} ${last.monthShort} ${year}`;
  }, [viewMode, currentMonthKey, weekDays]);

  const shiftRange = (direction: -1 | 1) => {
    if (viewMode === 'week') {
      setSelectedDate(prev => addDaysISO(prev, direction * 7));
      return;
    }
    const [year, month] = currentMonthKey.split('-').map(Number);
    const next = new Date(Date.UTC(year, month - 1 + direction, 1));
    setSelectedDate(next.toISOString().slice(0, 10));
  };

  const selectedDayBookings = useMemo(
    () => visibleBookings.filter(b => bookingCoversDate(b, selectedDate)),
    [visibleBookings, selectedDate],
  );

  return (
    <div className={styles.page}>
      <header className={styles.pageHeaderRow}>
        <div>
          <h1 className={styles.pageHeading}>Booking calendar</h1>
          <p className={styles.pageSubheading}>Schedule view across every active venue area.</p>
        </div>
        <div className={styles.pageHeaderControls}>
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

      <section className={styles.calToolbar} aria-label="Calendar controls">
        <label className={styles.calMonthPicker}>
          <CalendarDays size={15} aria-hidden="true" />
          <span>{monthLabelLong(currentMonthKey)}</span>
          <input
            type="month"
            value={currentMonthKey}
            onChange={e => e.target.value && setSelectedDate(e.target.value + '-01')}
            aria-label="Choose month"
          />
        </label>

        <div className={styles.calSegmented} role="group" aria-label="Calendar view">
          <button
            type="button"
            aria-pressed={viewMode === 'week'}
            className={clsx(viewMode === 'week' && styles.calSegmentedActive)}
            onClick={() => setViewMode('week')}
          >
            Week
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'month'}
            className={clsx(viewMode === 'month' && styles.calSegmentedActive)}
            onClick={() => setViewMode('month')}
          >
            Month
          </button>
        </div>

        <div className={styles.calRangeNav}>
          <button type="button" className={styles.calNavBtn} onClick={() => shiftRange(-1)} aria-label="Previous period">
            <ChevronLeft size={16} />
          </button>
          <span className={styles.calRangeLabel}>{rangeLabel}</span>
          <button type="button" className={styles.calNavBtn} onClick={() => shiftRange(1)} aria-label="Next period">
            <ChevronRight size={16} />
          </button>
        </div>

        <button type="button" className={styles.btnSoftSm} onClick={() => setSelectedDate(todayISO())}>
          Today
        </button>

        <label className={styles.calToggleCancel}>
          <input
            type="checkbox"
            checked={showCancelled}
            onChange={e => setShowCancelled(e.target.checked)}
          />
          <span>Show cancelled</span>
        </label>
      </section>

      {loading ? (
        <section className={clsx(styles.card, styles.calCard)}>
          <LoadingState variant="calendar" label="Loading booking calendar…" />
        </section>
      ) : error ? (
        <section className={clsx(styles.card, styles.calCard)}>
          <EmptyState
            icon={<AlertTriangle size={24} />}
            title="Calendar unavailable"
            message={error}
            action={
              <button type="button" className={styles.btnPrimary} onClick={() => void load(true)}>
                <RefreshCw size={15} aria-hidden="true" /> Retry
              </button>
            }
          />
        </section>
      ) : viewMode === 'week' ? (
        <section className={clsx(styles.card, styles.calCard)}>
          <div className={styles.calScroll} tabIndex={0} role="region" aria-label="Weekly hall availability grid">
            <table className={styles.calMatrix}>
              <thead>
                <tr>
                  <th className={styles.calStickyHead}>Event area / Resource</th>
                  {weekDays.map(dayISO => {
                    const parts = dayHeaderParts(dayISO);
                    const isSelected = dayISO === selectedDate;
                    return (
                      <th
                        key={dayISO}
                        className={clsx(styles.calDayHead, isSelected && styles.calDaySelected)}
                      >
                        <button type="button" onClick={() => setSelectedDate(dayISO)}>
                          <span>{parts.weekday}</span>
                          <strong>{parts.dayNum} {parts.monthShort}</strong>
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {halls.length === 0 ? (
                  <tr>
                    <td colSpan={8} className={styles.calEmptyRow}>
                      No active venue areas found. Add halls in Events &amp; areas to plan your calendar.
                    </td>
                  </tr>
                ) : halls.map(hall => {
                  const thumb = crmHallThumb(hall.hall, hallCover(hall, ''));
                  return (
                    <tr key={hall.id}>
                      <th scope="row" className={styles.calResourceCell}>
                        <span className={styles.hallThumbChip}>
                          <img src={thumb} alt="" className={styles.calResourceThumb} />
                        </span>
                        <span>{hall.hall}</span>
                      </th>
                      {weekDays.map(dayISO => {
                        const cellBookings = visibleBookings.filter(b =>
                          bookingCoversDate(b, dayISO)
                          && (b.booking_hall_ids.includes(String(hall.id)) || b.booking_hall_ids.length === 0),
                        );
                        const isSelected = dayISO === selectedDate;
                        return (
                          <td
                            key={dayISO}
                            className={clsx(styles.calCell, isSelected && styles.calDaySelected)}
                          >
                            <div className={styles.calCellStack}>
                              {cellBookings.map(booking => {
                                const status = canonicalBookingStatus(booking.booking_status);
                                const fnTitle = functionName(booking.booking_function_id);
                                const guestShort = (booking.booking_full_name || 'Guest').split(/\s+/)[0];
                                return (
                                  <button
                                    key={booking.id}
                                    type="button"
                                    className={clsx(styles.calPill, styles['calPill_' + status])}
                                    onClick={() => navigate(`/crm/bookings/${booking.id}`)}
                                    title={`${booking.booking_full_name} · ${fnTitle} (${status})`}
                                  >
                                    {status === 'Pending'
                                      ? <CalendarDays size={11} aria-hidden="true" />
                                      : occasionIcon(fnTitle)}
                                    <span className={styles.calPillText}>
                                      <strong>{fnTitle}</strong>
                                      <small>{guestShort}</small>
                                    </span>
                                  </button>
                                );
                              })}
                              <button
                                type="button"
                                className={styles.calAddSlot}
                                onClick={() => onNewBooking({ fromDate: dayISO, hallIds: [String(hall.id)] })}
                                aria-label={`Add booking for ${hall.hall} on ${dayISO}`}
                                title="Create booking here"
                              >
                                <Plus size={13} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className={clsx(styles.card, styles.calMonthCard)}>
          <div className={styles.calMonthWeekdays} aria-hidden="true">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <span key={day}>{day}</span>)}
          </div>
          <div className={styles.calMonthGrid}>
            {monthCells.map(cell => {
              const items = visibleBookings.filter(b => bookingCoversDate(b, cell.iso));
              const isSelected = cell.iso === selectedDate;
              return (
                <div
                  key={cell.iso}
                  className={clsx(
                    styles.calMonthCell,
                    !cell.inMonth && styles.calMonthCellMuted,
                    isSelected && styles.calMonthCellSelected,
                  )}
                  onClick={() => setSelectedDate(cell.iso)}
                >
                  <div className={styles.calMonthCellTop}>
                    <strong>{Number(cell.iso.slice(8, 10))}</strong>
                    <button
                      type="button"
                      className={styles.calMonthAdd}
                      onClick={e => {
                        e.stopPropagation();
                        onNewBooking({ fromDate: cell.iso });
                      }}
                      aria-label={'New booking on ' + cell.iso}
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                  <div className={styles.calMonthPills}>
                    {items.slice(0, 3).map(b => {
                      const status = canonicalBookingStatus(b.booking_status);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          className={clsx(styles.calMiniPill, styles['calPill_' + status])}
                          onClick={e => {
                            e.stopPropagation();
                            navigate(`/crm/bookings/${b.id}`);
                          }}
                        >
                          {functionName(b.booking_function_id)}
                        </button>
                      );
                    })}
                    {items.length > 3 && <small className={styles.calMore}>+{items.length - 3} more</small>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Selected-date agenda + status legend matching Mockup Image 1 */}
      <section className={styles.calBottomBar} aria-label="Selected date summary and legend">
        <div className={styles.calSelectedDate}>
          <CalendarDays size={20} strokeWidth={1.6} aria-hidden="true" />
          <strong>{formatWeekdayDate(selectedDate)}</strong>
        </div>

        <div className={styles.calAgendaList}>
          {selectedDayBookings.length === 0 ? (
            <p className={styles.calAgendaEmpty}>No bookings on this day.</p>
          ) : selectedDayBookings.map(b => {
            const status = canonicalBookingStatus(b.booking_status);
            const areas = b.booking_hall_ids.map(id => hallMap.get(String(id)) || 'Hall #' + id).join(', ');
            return (
              <button
                key={b.id}
                type="button"
                className={clsx(styles.calAgendaRow, styles['calAgenda_' + status])}
                onClick={() => navigate(`/crm/bookings/${b.id}`)}
              >
                <span className={styles.calAgendaTitle}>
                  {occasionIcon(functionName(b.booking_function_id))}
                  <strong>{b.booking_full_name || 'Guest'} • {functionName(b.booking_function_id)}</strong>
                </span>
                <small>{areas || 'Venue TBC'}</small>
              </button>
            );
          })}
        </div>

        <ul className={styles.calLegend}>
          <li><i className={styles.legendConfirmed} aria-hidden="true" /> <span><strong>Booked</strong> – Confirmed</span></li>
          <li><i className={styles.legendPending} aria-hidden="true" /> <span><strong>Hold</strong> – Pending</span></li>
          <li><i className={styles.legendFinish} aria-hidden="true" /> <span><strong>Finished</strong> – Completed</span></li>
          {showCancelled && <li><i className={styles.legendCancel} aria-hidden="true" /> <span><strong>Cancelled</strong> – Cancel</span></li>}
        </ul>
      </section>
    </div>
  );
}
