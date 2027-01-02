import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Download,
  Filter,
  IndianRupee,
  Info,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { ApiError, extractList } from '../../lib/api';
import {
  BOOKING_STATUSES,
  getAllBookings,
  getBookingReport,
  getEnquiryReport,
  getFunctionsPage,
  getHallsPage,
  normalizeBooking,
  normalizeEnquiry,
  type Booking,
  type BookingReportParams,
  type FunctionItem,
  type Hall,
} from './crmApi';
import {
  bookingStatusTone,
  canonicalBookingStatus,
  downloadCsv,
  errorMessage,
  formatCompactMoney,
  formatDate,
  formatDateRange,
  formatMoney,
  initials,
  monthStartISO,
  todayISO,
  type BookingStatusKey,
} from './crmUtils';
import { Badge, EmptyState, LoadingState, Spinner, tw, useToast } from './crmUi';

const STATUS_COLORS: Record<BookingStatusKey, string> = {
  Pending: '#d8a13f',
  Confirmed: '#1f5a44',
  Cancel: '#c46d58',
  Finish: '#6f8f83',
};

function monthLabel(key: string): string {
  const date = new Date(key + '-01T00:00:00Z');
  if (Number.isNaN(date.getTime())) return key;
  return new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(date);
}

function monthsAgoStartISO(count: number): string {
  const today = todayISO();
  const [year, month] = today.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 - count, 1));
  return date.toISOString().slice(0, 10);
}

export default function CrmReports() {
  const { notify } = useToast();
  const [initialRange] = useState(() => ({ from: monthStartISO(), to: todayISO() }));
  const [fromDate, setFromDate] = useState(initialRange.from);
  const [toDate, setToDate] = useState(initialRange.to);
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState<Booking[]>([]);
  const [applied, setApplied] = useState<BookingReportParams | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState('');
  const [fallbackUsed, setFallbackUsed] = useState(false);
  const [functions, setFunctions] = useState<FunctionItem[]>([]);
  const [halls, setHalls] = useState<Hall[]>([]);
  const [exportingEnquiries, setExportingEnquiries] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.allSettled([getFunctionsPage({ perPage: 100 }), getHallsPage({ perPage: 100 })]).then(([fnRes, hallRes]) => {
      if (!active) return;
      if (fnRes.status === 'fulfilled') setFunctions(fnRes.value.items);
      if (hallRes.status === 'fulfilled') setHalls(hallRes.value.items);
    });
    return () => { active = false; };
  }, []);

  const load = useCallback(async (params: BookingReportParams) => {
    setLoading(true);
    setError('');
    setFallbackUsed(false);
    try {
      const response = await getBookingReport(params);
      const raw = extractList<unknown>(response, ['bookings', 'booking', 'report', 'reports']);
      setRows(raw.map(normalizeBooking).filter((item): item is Booking => item !== null));
      setApplied(params);
    } catch (err) {
      if (
        err instanceof ApiError
        && ([404, 405, 501].includes(err.status || 0) || (err.status === 500 && /SQLSTATE|Column not found/i.test(err.message)))
      ) {
        try {
          const all = await getAllBookings(true);
          setRows(all.filter(booking => {
            if (params.booking_status && canonicalBookingStatus(booking.booking_status) !== params.booking_status) return false;
            const date = booking.booking_from_date || booking.created_at.slice(0, 10);
            return date >= params.from_date && date <= params.to_date;
          }));
          setApplied(params);
          setFallbackUsed(true);
        } catch (fallbackError) {
          setError(errorMessage(fallbackError, 'We could not generate the report. Please try again.'));
        }
      } else {
        setError(errorMessage(err, 'We could not generate the report. Please try again.'));
      }
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, []);

  useEffect(() => {
    void load({ from_date: initialRange.from, to_date: initialRange.to, booking_status: '' });
  }, [load, initialRange]);

  const functionMap = useMemo(() => new Map(functions.map(item => [String(item.id), item.functions])), [functions]);
  const hallMap = useMemo(() => new Map(halls.map(item => [String(item.id), item.hall])), [halls]);
  const functionName = useCallback((id: string) => functionMap.get(String(id)) || (id ? 'Function #' + id : 'Function not set'), [functionMap]);
  const hallNames = useCallback((ids: string[]) => ids.map(id => hallMap.get(String(id)) || 'Hall #' + id), [hallMap]);

  const summary = useMemo(() => {
    const counts: Record<BookingStatusKey, number> = { Pending: 0, Confirmed: 0, Cancel: 0, Finish: 0 };
    let value = 0;
    for (const booking of rows) {
      counts[canonicalBookingStatus(booking.booking_status)] += 1;
      value += Number.isFinite(booking.booking_amount) ? booking.booking_amount : 0;
    }
    return { counts, value, average: rows.length ? value / rows.length : 0 };
  }, [rows]);

  const allMonths = useMemo(() => {
    const map = new Map<string, { key: string; count: number; value: number }>();
    for (const booking of rows) {
      const key = (booking.booking_from_date || booking.created_at).slice(0, 7);
      if (!key) continue;
      const current = map.get(key) || { key, count: 0, value: 0 };
      current.count += 1;
      current.value += booking.booking_amount;
      map.set(key, current);
    }
    return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [rows]);

  const monthsTruncated = allMonths.length > 8;
  const monthly = useMemo(() => {
    const slice = allMonths.slice(-8);
    return slice.map(month => ({
      ...month,
      label: monthLabel(month.key),
      current: month.key === slice[slice.length - 1]?.key,
    }));
  }, [allMonths]);
  const maxMonthCount = Math.max(1, ...monthly.map(month => month.count));

  const statusTotal = rows.length;
  let cursor = 0;
  const donutStops = BOOKING_STATUSES.flatMap(key => {
    const count = summary.counts[key];
    if (!count || !statusTotal) return [];
    const start = cursor;
    cursor += (count / statusTotal) * 100;
    return [STATUS_COLORS[key] + ' ' + start.toFixed(2) + '% ' + cursor.toFixed(2) + '%'];
  });
  const donutBackground = donutStops.length ? 'conic-gradient(' + donutStops.join(', ') + ')' : '#e8ece6';

  const runWithValidation = (params: BookingReportParams) => {
    if (!params.from_date || !params.to_date) {
      setError('Choose both a start date and an end date for the report.');
      return;
    }
    if (params.from_date > params.to_date) {
      setError('The end date cannot be before the start date.');
      return;
    }
    void load(params);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    runWithValidation({ from_date: fromDate, to_date: toDate, booking_status: status });
  };

  const applyPreset = (from: string, to: string) => {
    setFromDate(from);
    setToDate(to);
    runWithValidation({ from_date: from, to_date: to, booking_status: status });
  };

  const exportCsv = () => {
    if (!rows.length || !applied) return;
    const header = [
      'Booking ID', 'Guest Name', 'Mobile', 'Email', 'Address', 'Function', 'Halls',
      'From Date', 'To Date', 'Time Slots', 'Amount', 'Status', 'Created At',
    ];
    const body = rows.map(booking => [
      booking.id, booking.booking_full_name, booking.booking_mobile_no, booking.booking_email_id,
      booking.booking_address, functionName(booking.booking_function_id),
      booking.booking_hall_ids.map(id => hallMap.get(String(id)) || 'Hall #' + id).join('; '),
      booking.booking_from_date, booking.booking_to_date,
      booking.times.map(time => time.booking_from_time + ' - ' + time.booking_to_time).join('; '),
      booking.booking_amount, canonicalBookingStatus(booking.booking_status), booking.created_at,
    ]);
    downloadCsv('aarambika-bookings_' + applied.from_date + '_to_' + applied.to_date + '.csv', [header, ...body]);
    notify('Report exported as a CSV file.', 'success');
  };

  const exportEnquiriesCsv = async () => {
    setExportingEnquiries(true);
    try {
      const response = await getEnquiryReport({ start_date: fromDate, end_date: toDate });
      const raw = extractList<unknown>(response, ['enquiries', 'enquiry', 'report', 'reports']);
      const list = raw.map(normalizeEnquiry).filter((item): item is NonNullable<typeof item> => item !== null);
      if (!list.length) {
        notify('No enquiries found for the selected date range.', 'info');
        return;
      }
      const header = ['ID', 'Name', 'Mobile', 'Email', 'Service', 'Message', 'Status', 'Source', 'Created At'];
      const body = list.map(e => [e.id, e.name, e.mobile, e.email, e.service, e.message, e.status, e.from, e.created_at]);
      downloadCsv(`aarambika-enquiries_${fromDate}_to_${toDate}.csv`, [header, ...body]);
      notify('Enquiry report exported as CSV.', 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not fetch enquiry report right now.'), 'error');
    } finally {
      setExportingEnquiries(false);
    }
  };

  const statCards = [
    { label: 'Bookings in report', value: String(rows.length), icon: CalendarDays },
    { label: 'Total booking value', value: formatCompactMoney(summary.value), title: formatMoney(summary.value), icon: IndianRupee },
    { label: 'Confirmed bookings', value: String(summary.counts.Confirmed), icon: CheckCircle2 },
    { label: 'Average booking value', value: formatCompactMoney(summary.average), title: formatMoney(summary.average), icon: TrendingUp },
  ];

  const presetRange = { from: monthStartISO(), to: todayISO() };
  const lastMonthFrom = monthsAgoStartISO(1);
  const lastMonthTo = useMemo(() => {
    const [year, month] = todayISO().split('-').map(Number);
    const last = new Date(Date.UTC(year, month - 1, 0)).getUTCDate();
    const prev = new Date(Date.UTC(year, month - 2, 1));
    return prev.toISOString().slice(0, 8) + String(last).padStart(2, '0');
  }, []);

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Booking reports</h1>
          <p className={tw.pageSubheading}>Filter bookings by date and status, then export CSV reports.</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <button type="button" className={tw.btnSoftSm} onClick={() => void exportEnquiriesCsv()} disabled={exportingEnquiries}>
            {exportingEnquiries ? <Spinner size={14} /> : <Download size={14} aria-hidden="true" />}
            Enquiry CSV
          </button>
          <button type="button" className={tw.btnPrimary} onClick={exportCsv} disabled={rows.length === 0 || loading}>
            <Download size={15} aria-hidden="true" /> Export Bookings CSV
          </button>
        </div>
      </header>

      <section className={clsx(tw.card, 'flex flex-col gap-3.5')}>
        <form className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto]" onSubmit={handleSubmit} noValidate>
          <label className={tw.field}>
            <span className={tw.fieldLabel}>From date</span>
            <input className={tw.input} type="date" value={fromDate} max={toDate || undefined} onChange={event => setFromDate(event.target.value)} disabled={loading} />
          </label>
          <label className={tw.field}>
            <span className={tw.fieldLabel}>To date</span>
            <input className={tw.input} type="date" value={toDate} min={fromDate || undefined} onChange={event => setToDate(event.target.value)} disabled={loading} />
          </label>
          <label className={tw.field}>
            <span className={tw.fieldLabel}>Booking status</span>
            <select className={tw.select} value={status} onChange={event => setStatus(event.target.value)} disabled={loading}>
              <option value="">All statuses</option>
              {BOOKING_STATUSES.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
          <button type="submit" className={tw.btnPrimary} disabled={loading}>
            {loading ? <Spinner size={16} /> : <Filter size={16} aria-hidden="true" />}
            {loading ? 'Generating…' : 'Generate report'}
          </button>
        </form>
        <div className="flex flex-wrap items-center gap-2 border-t border-crm-line pt-3 text-xs text-crm-muted">
          <span className="font-semibold">Quick ranges</span>
          {[
            ['This month', presetRange.from, presetRange.to],
            ['Last month', lastMonthFrom, lastMonthTo],
            ['Last 2 months', lastMonthFrom, todayISO()],
          ].map(([label, from, to]) => (
            <button
              key={label}
              type="button"
              className="rounded-full border border-crm-line-strong bg-crm-bg px-3 py-1 font-semibold text-crm-forest-deep hover:bg-[#eee4cf] disabled:opacity-45"
              onClick={() => applyPreset(from, to)}
              disabled={loading}
            >
              {label}
            </button>
          ))}
          {applied && (
            <p className="m-0 sm:ml-auto">
              Showing <strong>{applied.booking_status || 'all statuses'}</strong> from <strong>{formatDate(applied.from_date)}</strong> to <strong>{formatDate(applied.to_date)}</strong>
            </p>
          )}
        </div>
      </section>

      {fallbackUsed && (
        <div className={tw.noticeInfo} role="status">
          <Info size={17} aria-hidden="true" />
          <span>The report endpoint is not available right now, so this summary is built from the live bookings list using your selected dates and status.</span>
        </div>
      )}

      {error && (
        <div className={tw.noticeWarning} role="alert">
          <AlertTriangle size={17} aria-hidden="true" />
          <span>{error}</span>
          {hasLoaded && rows.length > 0 && applied && (
            <button type="button" className="ml-auto rounded-full border border-current px-2.5 py-0.5 text-[11.5px] font-bold" onClick={() => runWithValidation(applied)} disabled={loading}>
              Retry
            </button>
          )}
        </div>
      )}

      {!hasLoaded ? (
        <section className={clsx(tw.card, 'overflow-hidden p-0')}>
          <LoadingState variant="report" label="Generating report…" />
        </section>
      ) : error && rows.length === 0 ? (
        <section className={clsx(tw.card, 'overflow-hidden p-0')}>
          <EmptyState
            icon={<AlertTriangle size={24} />}
            title="Could not generate report"
            message={error}
            action={
              <button type="button" className={tw.btnPrimary} onClick={() => runWithValidation({ from_date: fromDate, to_date: toDate, booking_status: status })}>
                <RefreshCw size={16} aria-hidden="true" /> Try again
              </button>
            }
          />
        </section>
      ) : (
        <div className={clsx('flex flex-col gap-4', loading && 'pointer-events-none opacity-55')} aria-busy={loading}>
          <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4" aria-label="Report summary">
            {statCards.map(({ label, value, icon: Icon, title }) => (
              <article key={label} className={clsx(tw.card, 'flex items-center gap-3 p-4')}>
                <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-crm-tint text-crm-gold-ink">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <small className="block text-[11.5px] font-semibold text-crm-muted">{label}</small>
                  <strong className="block text-xl font-extrabold text-crm-forest-deep tabular-nums" title={title}>{value}</strong>
                </span>
              </article>
            ))}
          </section>

          <section className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
            <article className={tw.card}>
              <header className={tw.cardHead}>
                <div>
                  <p className="mb-0.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-crm-gold-ink">Bookings by month</p>
                  <h2 className={tw.cardHeading}>{monthsTruncated ? 'Latest 8 months in range' : 'Monthly breakdown'}</h2>
                </div>
                <span className={tw.softPill}>{rows.length} {rows.length === 1 ? 'booking' : 'bookings'}</span>
              </header>

              {monthly.length === 0 ? (
                <p className="px-4 py-10 text-center text-[13px] text-crm-muted">No bookings fall within this date range and status. Try widening the range or choosing all statuses.</p>
              ) : (
                <>
                  <div className="flex h-[196px] items-end gap-3 px-1 pt-3" role="img" aria-label={'Bookings per month: ' + monthly.map(month => month.label + ' ' + month.count).join(', ')}>
                    {monthly.map(month => {
                      const height = Math.max(10, Math.round((month.count / maxMonthCount) * 100));
                      return (
                        <div key={month.key} className="flex h-full flex-1 flex-col items-center gap-1.5">
                          <div className="flex w-full flex-1 flex-col items-center justify-end gap-1">
                            <span className={clsx('text-[11px] font-bold tabular-nums', month.current ? 'text-crm-forest-deep' : 'text-crm-muted')}>{month.count}</span>
                            <div
                              className={clsx('min-h-1 w-full max-w-[40px] origin-bottom animate-crm-bar rounded-t-lg rounded-b-[3px]', month.current ? 'bg-crm-forest' : 'bg-[#d4dfd6]')}
                              style={{ height: height + '%' }}
                              title={month.label + ': ' + month.count + ' bookings · ' + formatMoney(month.value)}
                            />
                          </div>
                          <span className={clsx('text-[11px]', month.current ? 'font-bold text-crm-forest-deep' : 'font-semibold text-crm-muted')}>{month.label}</span>
                        </div>
                      );
                    })}
                  </div>
                  <footer className="mt-3 flex items-center justify-between border-t border-crm-line pt-2.5 text-xs text-crm-muted">
                    <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-crm-forest" aria-hidden="true" /> Bookings by event month</span>
                    <span><strong>{formatMoney(summary.value)}</strong> total value</span>
                  </footer>
                </>
              )}
            </article>

            <article className={tw.card}>
              <header className={tw.cardHead}>
                <div>
                  <p className="mb-0.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-crm-gold-ink">Status mix</p>
                  <h2 className={tw.cardHeading}>Bookings by status</h2>
                </div>
              </header>

              <div className="flex flex-wrap items-center gap-5">
                <div className="relative grid h-[150px] w-[150px] flex-none place-items-center rounded-full" style={{ background: donutBackground }} role="img" aria-label={'Booking statuses: ' + BOOKING_STATUSES.map(key => key + ' ' + summary.counts[key]).join(', ')}>
                  <div className="flex h-[94px] w-[94px] flex-col items-center justify-center rounded-full bg-crm-surface">
                    <strong className="text-[1.6rem] leading-none text-crm-forest-deep">{statusTotal}</strong>
                    <span className="text-[11px] text-crm-muted">{statusTotal === 1 ? 'booking' : 'bookings'}</span>
                  </div>
                </div>
                <ul className="m-0 grid flex-1 list-none gap-2 p-0">
                  {BOOKING_STATUSES.map(key => {
                    const count = summary.counts[key];
                    const share = statusTotal ? Math.round((count / statusTotal) * 100) : 0;
                    return (
                      <li key={key} className="flex items-center justify-between text-[12.5px]">
                        <span className="inline-flex items-center gap-2 font-semibold">
                          <i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: STATUS_COLORS[key] }} aria-hidden="true" />
                          {key}
                        </span>
                        <span className="font-bold text-crm-forest-deep tabular-nums">{count}<small className="ml-1 font-medium text-crm-muted">{share}%</small></span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </article>
          </section>

          <section className={tw.tableCard}>
            <header className="border-b border-crm-line px-5 pt-4 pb-3">
              <p className="mb-0.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-crm-gold-ink">Detailed list</p>
              <h2 className={tw.cardHeading}>Bookings in this report</h2>
            </header>

            {rows.length === 0 ? (
              <EmptyState
                icon={<CalendarDays size={24} />}
                title="No bookings in this report"
                message="There are no bookings for the selected dates and status. Adjust the filters above and generate the report again."
              />
            ) : (
              <div className={tw.tableWrap}>
                <table className={clsx(tw.table, 'crm-stack-table')}>
                  <thead>
                    <tr>
                      <th className={tw.th}>Guest</th>
                      <th className={tw.th}>Function</th>
                      <th className={tw.th}>Event dates</th>
                      <th className={tw.th}>Halls</th>
                      <th className={clsx(tw.th, tw.thRight)}>Amount</th>
                      <th className={tw.th}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(booking => {
                      const names = hallNames(booking.booking_hall_ids);
                      return (
                        <tr key={booking.id} className="last:[&>td]:border-b-0">
                          <td data-label="Guest" className={tw.td}>
                            <div className="flex items-center gap-2.5">
                              <span className={tw.avatarSm} aria-hidden="true">{initials(booking.booking_full_name)}</span>
                              <span className="text-left">
                                <strong className="block font-bold text-crm-forest-deep">{booking.booking_full_name || 'Unnamed guest'}</strong>
                                <small className="block text-[11.5px] text-crm-muted">{booking.booking_mobile_no || 'No mobile number'}</small>
                              </span>
                            </div>
                          </td>
                          <td data-label="Function" className={tw.td}>
                            <span className="block font-bold text-crm-forest-deep">{functionName(booking.booking_function_id)}</span>
                            {booking.times.length > 0 && (
                              <small className="block text-[11.5px] text-crm-muted">
                                {booking.times.map(time => time.booking_from_time + '–' + time.booking_to_time).join(', ')}
                              </small>
                            )}
                          </td>
                          <td data-label="Event dates" className={tw.td}>{formatDateRange(booking.booking_from_date, booking.booking_to_date)}</td>
                          <td data-label="Halls" className={tw.td}>
                            {names.length ? (
                              <div className={tw.hallChips}>
                                {names.map(name => <span key={name} className={tw.hallChip}>{name}</span>)}
                              </div>
                            ) : (
                              <span className={tw.mutedText}>Not assigned</span>
                            )}
                          </td>
                          <td data-label="Amount" className={clsx(tw.td, tw.thRight, 'whitespace-nowrap font-bold text-crm-forest-deep tabular-nums')}>{formatMoney(booking.booking_amount)}</td>
                          <td data-label="Status" className={tw.td}><Badge tone={bookingStatusTone(booking.booking_status)}>{canonicalBookingStatus(booking.booking_status)}</Badge></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
