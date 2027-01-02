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
  type BookingStatusKey,
} from './crmUtils';
import { EmptyState, LoadingState, Spinner, tw } from './crmUi';
import type { CrmNavigate } from './crmNav';
import type { BookingPrefill } from './CrmBookings';

function occasionIcon(label: string) {
  if (/engagement|anniversary|haldi|mehendi/i.test(label)) return <Heart size={12} aria-hidden="true" />;
  if (/wedding|reception/i.test(label)) return <Sparkles size={12} aria-hidden="true" />;
  return <CalendarDays size={12} aria-hidden="true" />;
}

const PILL_STYLES: Record<BookingStatusKey, string> = {
  Confirmed: 'bg-crm-booked text-white',
  Pending: 'bg-[#f3dfa0] text-[#5c4310]',
  Finish: 'bg-crm-finish text-white',
  Cancel: 'bg-[#f5ddd6] text-[#8d3b29] line-through',
};

const AGENDA_STYLES: Record<BookingStatusKey, string> = {
  Confirmed: 'border-[#c8decb] bg-[#ebf4ec] text-[#1e4d30]',
  Pending: 'border-[#ead1a1] bg-[#fcf4e1] text-[#6b4e16]',
  Finish: 'border-[#cdd8d2] bg-[#eef2f0] text-[#365245]',
  Cancel: 'border-[#eccbc2] bg-[#fbeee9] text-[#8d3b29]',
};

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
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Booking calendar</h1>
          <p className={tw.pageSubheading}>Schedule view across every active venue area.</p>
        </div>
        <div className={tw.pageHeaderControls}>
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

      <section className="flex flex-wrap items-center gap-2.5" aria-label="Calendar controls">
        <label className="relative inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-[9px] border border-crm-line-strong bg-crm-surface px-3 text-[12.5px] font-semibold text-crm-forest-deep">
          <CalendarDays size={15} aria-hidden="true" />
          <span>{monthLabelLong(currentMonthKey)}</span>
          <input
            type="month"
            className="absolute inset-0 cursor-pointer opacity-0"
            value={currentMonthKey}
            onChange={e => e.target.value && setSelectedDate(e.target.value + '-01')}
            aria-label="Choose month"
          />
        </label>

        <div className="inline-flex h-[34px] overflow-hidden rounded-[9px] border border-crm-line-strong bg-crm-surface" role="group" aria-label="Calendar view">
          <button
            type="button"
            aria-pressed={viewMode === 'week'}
            className={clsx('px-3 text-[12.5px] font-semibold transition', viewMode === 'week' ? 'bg-crm-forest text-white' : 'text-crm-ink-soft hover:bg-crm-bg')}
            onClick={() => setViewMode('week')}
          >
            Week
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'month'}
            className={clsx('px-3 text-[12.5px] font-semibold transition', viewMode === 'month' ? 'bg-crm-forest text-white' : 'text-crm-ink-soft hover:bg-crm-bg')}
            onClick={() => setViewMode('month')}
          >
            Month
          </button>
        </div>

        <div className="inline-flex h-[34px] items-center gap-2 rounded-[9px] border border-crm-line-strong bg-crm-surface px-1">
          <button type="button" className="grid h-7 w-7 place-items-center rounded-md text-crm-ink-soft hover:bg-crm-bg" onClick={() => shiftRange(-1)} aria-label="Previous period">
            <ChevronLeft size={16} />
          </button>
          <span className="whitespace-nowrap px-1 text-[12.5px] font-semibold text-crm-forest-deep">{rangeLabel}</span>
          <button type="button" className="grid h-7 w-7 place-items-center rounded-md text-crm-ink-soft hover:bg-crm-bg" onClick={() => shiftRange(1)} aria-label="Next period">
            <ChevronRight size={16} />
          </button>
        </div>

        <button type="button" className={tw.btnSoftSm} onClick={() => setSelectedDate(todayISO())}>
          Today
        </button>

        <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-crm-ink-soft sm:ml-auto">
          <input
            type="checkbox"
            className="accent-crm-forest"
            checked={showCancelled}
            onChange={e => setShowCancelled(e.target.checked)}
          />
          <span>Show cancelled</span>
        </label>
      </section>

      {loading ? (
        <section className={tw.tableCard}>
          <LoadingState variant="calendar" label="Loading booking calendar…" />
        </section>
      ) : error ? (
        <section className={tw.tableCard}>
          <EmptyState
            icon={<AlertTriangle size={24} />}
            title="Calendar unavailable"
            message={error}
            action={
              <button type="button" className={tw.btnPrimary} onClick={() => void load(true)}>
                <RefreshCw size={15} aria-hidden="true" /> Retry
              </button>
            }
          />
        </section>
      ) : viewMode === 'week' ? (
        <section className={tw.tableCard}>
          <div className="max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="Weekly hall availability grid">
            <table className="w-full min-w-[820px] border-collapse">
              <thead>
                <tr>
                  <th className="sticky left-0 z-[2] w-[190px] border-b border-r border-crm-line bg-crm-tint px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-crm-muted">
                    Event area / Resource
                  </th>
                  {weekDays.map(dayISO => {
                    const parts = dayHeaderParts(dayISO);
                    const isSelected = dayISO === selectedDate;
                    return (
                      <th
                        key={dayISO}
                        className={clsx('border-b border-crm-line px-2 py-2.5 text-center', isSelected ? 'bg-[#fbf1d6]' : 'bg-crm-tint')}
                      >
                        <button type="button" className="flex w-full flex-col items-center gap-0.5" onClick={() => setSelectedDate(dayISO)}>
                          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-crm-muted">{parts.weekday}</span>
                          <strong className="text-[12.5px] font-bold text-crm-forest-deep">{parts.dayNum} {parts.monthShort}</strong>
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {halls.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-10 text-center text-[13px] text-crm-muted">
                      No active venue areas found. Add halls in Events &amp; areas to plan your calendar.
                    </td>
                  </tr>
                ) : halls.map(hall => {
                  const thumb = crmHallThumb(hall.hall, hallCover(hall, ''));
                  return (
                    <tr key={hall.id} className="border-b border-[#f0ebe2] last:border-b-0">
                      <th scope="row" className="sticky left-0 z-[1] border-r border-crm-line bg-crm-surface px-4 py-2.5 text-left">
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-10 w-[58px] flex-none place-items-center overflow-hidden rounded-lg bg-crm-bg">
                            <img src={thumb} alt="" className="h-full w-full object-contain" />
                          </span>
                          <span className="text-[13px] font-bold text-crm-forest-deep">{hall.hall}</span>
                        </div>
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
                            className={clsx('min-w-[116px] border-r border-[#f2eee5] p-1.5 align-top last:border-r-0', isSelected && 'bg-[#fdf8e8]')}
                          >
                            <div className="group flex min-h-[54px] flex-col gap-1">
                              {cellBookings.map(booking => {
                                const status = canonicalBookingStatus(booking.booking_status);
                                const fnTitle = functionName(booking.booking_function_id);
                                const guestShort = (booking.booking_full_name || 'Guest').split(/\s+/)[0];
                                return (
                                  <button
                                    key={booking.id}
                                    type="button"
                                    className={clsx('flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-left transition hover:opacity-90', PILL_STYLES[status])}
                                    onClick={() => navigate(`/crm/bookings/${booking.id}`)}
                                    title={`${booking.booking_full_name} · ${fnTitle} (${status})`}
                                  >
                                    {status === 'Pending'
                                      ? <CalendarDays size={11} className="flex-none" aria-hidden="true" />
                                      : <span className="flex-none">{occasionIcon(fnTitle)}</span>}
                                    <span className="flex min-w-0 flex-col leading-tight">
                                      <strong className="truncate text-[11px] font-bold">{fnTitle}</strong>
                                      <small className="truncate text-[10px] opacity-85">{guestShort}</small>
                                    </span>
                                  </button>
                                );
                              })}
                              <button
                                type="button"
                                className="mt-auto grid h-6 w-full place-items-center rounded-md border border-dashed border-crm-line-strong text-crm-muted opacity-0 transition hover:bg-crm-bg hover:text-crm-forest-deep focus:opacity-100 group-hover:opacity-100"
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
        <section className={tw.tableCard}>
          <div className="grid grid-cols-7 border-b border-crm-line bg-crm-tint" aria-hidden="true">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
              <span key={day} className="px-2 py-2.5 text-center text-[11px] font-bold uppercase tracking-[0.08em] text-crm-muted">{day}</span>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthCells.map(cell => {
              const items = visibleBookings.filter(b => bookingCoversDate(b, cell.iso));
              const isSelected = cell.iso === selectedDate;
              return (
                <div
                  key={cell.iso}
                  className={clsx(
                    'flex min-h-[72px] cursor-pointer flex-col gap-1 border-b border-r border-[#f0ebe2] p-1.5 sm:min-h-[100px] sm:p-2',
                    !cell.inMonth && 'bg-[#faf8f3] text-crm-soft',
                    isSelected && 'bg-[#fdf6e1]',
                  )}
                  onClick={() => setSelectedDate(cell.iso)}
                >
                  <div className="flex items-center justify-between">
                    <strong className="text-xs font-bold text-crm-forest-deep">{Number(cell.iso.slice(8, 10))}</strong>
                    <button
                      type="button"
                      className="grid h-5 w-5 place-items-center rounded text-crm-muted hover:bg-crm-bg hover:text-crm-forest-deep"
                      onClick={e => {
                        e.stopPropagation();
                        onNewBooking({ fromDate: cell.iso });
                      }}
                      aria-label={'New booking on ' + cell.iso}
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                  <div className="flex flex-col gap-1">
                    {items.slice(0, 3).map(b => {
                      const status = canonicalBookingStatus(b.booking_status);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          className={clsx('truncate rounded px-1.5 py-0.5 text-left text-[10.5px] font-bold', PILL_STYLES[status])}
                          onClick={e => {
                            e.stopPropagation();
                            navigate(`/crm/bookings/${b.id}`);
                          }}
                        >
                          {functionName(b.booking_function_id)}
                        </button>
                      );
                    })}
                    {items.length > 3 && <small className="text-[10px] font-semibold text-crm-muted">+{items.length - 3} more</small>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 items-center gap-4 rounded-2xl border border-crm-line bg-crm-surface p-4 shadow-crm xl:grid-cols-[200px_minmax(0,1fr)_auto]" aria-label="Selected date summary and legend">
        <div className="flex items-center gap-2.5 border-b border-crm-line pb-2.5 text-crm-forest-deep xl:border-b-0 xl:border-r xl:pb-0 xl:pr-4">
          <CalendarDays size={20} strokeWidth={1.6} aria-hidden="true" />
          <strong className="font-crm-serif text-[1.25rem] font-bold leading-tight">{formatWeekdayDate(selectedDate)}</strong>
        </div>

        <div className="flex flex-wrap gap-2">
          {selectedDayBookings.length === 0 ? (
            <p className="m-0 text-[13px] text-crm-muted">No bookings on this day.</p>
          ) : selectedDayBookings.map(b => {
            const status = canonicalBookingStatus(b.booking_status);
            const areas = b.booking_hall_ids.map(id => hallMap.get(String(id)) || 'Hall #' + id).join(', ');
            return (
              <button
                key={b.id}
                type="button"
                className={clsx('flex flex-col items-start gap-0.5 rounded-[10px] border px-3 py-1.5 text-left transition hover:opacity-90', AGENDA_STYLES[status])}
                onClick={() => navigate(`/crm/bookings/${b.id}`)}
              >
                <span className="inline-flex items-center gap-1.5 text-[12.5px]">
                  {occasionIcon(functionName(b.booking_function_id))}
                  <strong>{b.booking_full_name || 'Guest'} • {functionName(b.booking_function_id)}</strong>
                </span>
                <small className="text-[11px] opacity-80">{areas || 'Venue TBC'}</small>
              </button>
            );
          })}
        </div>

        <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 border-t border-crm-line pt-2.5 text-xs text-crm-ink-soft xl:flex-col xl:gap-1 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-4">
          <li className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-[3px] bg-crm-booked" aria-hidden="true" /> <span><strong>Booked</strong> – Confirmed</span></li>
          <li className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-[3px] bg-[#f3dfa0]" aria-hidden="true" /> <span><strong>Hold</strong> – Pending</span></li>
          <li className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-[3px] bg-crm-finish" aria-hidden="true" /> <span><strong>Finished</strong> – Completed</span></li>
          {showCancelled && <li className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-[3px] bg-[#e8b5a5]" aria-hidden="true" /> <span><strong>Cancelled</strong> – Cancel</span></li>}
        </ul>
      </section>
    </div>
  );
}
