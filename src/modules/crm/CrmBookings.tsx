import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Heart,
  IndianRupee,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { ApiError, hallCover } from '../../lib/api';
import {
  BOOKING_STATUSES,
  createBooking,
  deleteBookingTime,
  getActiveFunctions,
  getActiveHalls,
  getAllBookings,
  getBooking,
  getFunctionsPage,
  getHallsPage,
  invalidateBookings,
  updateBooking,
  updateBookingStatus,
  type Booking,
  type BookingPayload,
  type FunctionItem,
  type Hall,
} from './crmApi';
import {
  bookingStatusTone,
  canonicalBookingStatus,
  crmHallThumb,
  errorMessage,
  formatDateRange,
  formatMoney,
  initials,
  monthKeyOf,
  monthLabelLong,
  timeInputValue,
  timeLabel,
  todayISO,
} from './crmUtils';
import type { CrmNavigate } from './crmNav';
import {
  ConfirmDialog,
  EmptyState,
  LoadingState,
  Modal,
  Pagination,
  Spinner,
  tw,
  useToast,
  type Tone,
} from './crmUi';

const PAGE_SIZE = 8;

const STATUS_PILL_TONES: Record<Tone, string> = {
  success: 'bg-crm-booked text-white',
  warning: 'bg-[#f3dfa0] text-[#5c4310]',
  danger: 'bg-crm-terracotta text-white',
  info: 'bg-crm-finish text-white',
  neutral: 'bg-[#e4ded1] text-[#46433b]',
};

export type BookingPrefill = {
  fromDate?: string;
  toDate?: string;
  fullName?: string;
  mobile?: string;
  email?: string;
  address?: string;
  functionId?: string;
  hallIds?: string[];
  noOfPeople?: string;
  amount?: string;
};

type BookingModalState = { mode: 'new'; prefill?: BookingPrefill } | { mode: 'edit'; id: number } | null;

type EditableTime = {
  key: string;
  id?: number;
  from: string;
  to: string;
};

function emptyTime(): EditableTime {
  return {
    key: 'time-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
    from: '',
    to: '',
  };
}

function occasionGoldIcon(label: string) {
  if (/engagement|anniversary|haldi|mehendi/i.test(label)) return <Heart size={18} strokeWidth={1.6} aria-hidden="true" />;
  if (/wedding|reception/i.test(label)) return <Sparkles size={18} strokeWidth={1.6} aria-hidden="true" />;
  return <CalendarDays size={18} strokeWidth={1.6} aria-hidden="true" />;
}

export default function CrmBookings({
  refreshNonce = 0,
  navigate,
  onNewBooking,
}: {
  refreshNonce?: number;
  navigate: CrmNavigate;
  onNewBooking: () => void;
}) {
  const { notify } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [functions, setFunctions] = useState<FunctionItem[]>([]);
  const [halls, setHalls] = useState<Hall[]>([]);
  const [activeFunctions, setActiveFunctions] = useState<FunctionItem[]>([]);
  const [activeHalls, setActiveHalls] = useState<Hall[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [auxError, setAuxError] = useState(false);
  const [modal, setModal] = useState<BookingModalState>(null);
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [statusBusyId, setStatusBusyId] = useState<number | null>(null);

  const load = useCallback(async (force = false, initial = false) => {
    if (initial) setLoading(true);
    else setRefreshing(true);
    setError('');
    const [bookingRes, activeFnRes, activeHallRes, fnPageRes, hallPageRes] = await Promise.allSettled([
      getAllBookings(force),
      getActiveFunctions(),
      getActiveHalls(),
      getFunctionsPage({ perPage: 100 }),
      getHallsPage({ perPage: 100 }),
    ]);

    if (bookingRes.status === 'fulfilled') setBookings(bookingRes.value);
    else setError(errorMessage(bookingRes.reason, 'We could not load bookings right now.'));
    if (activeFnRes.status === 'fulfilled') setActiveFunctions(activeFnRes.value);
    if (activeHallRes.status === 'fulfilled') setActiveHalls(activeHallRes.value);
    if (fnPageRes.status === 'fulfilled') setFunctions(fnPageRes.value.items);
    if (hallPageRes.status === 'fulfilled') setHalls(hallPageRes.value.items);
    setAuxError(
      activeFnRes.status === 'rejected'
      || activeHallRes.status === 'rejected'
      || fnPageRes.status === 'rejected'
      || hallPageRes.status === 'rejected',
    );
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void load(true, bookings.length === 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, refreshNonce]);

  useEffect(() => {
    setPage(1);
  }, [search, monthFilter, areaFilter, statusFilter]);

  const functionMap = useMemo(
    () => new Map(functions.map(item => [String(item.id), item.functions])),
    [functions],
  );
  const hallRecordMap = useMemo(
    () => new Map(halls.map(item => [String(item.id), item])),
    [halls],
  );

  const functionName = useCallback(
    (id: string) => functionMap.get(String(id)) || (id ? 'Function #' + id : 'Function not set'),
    [functionMap],
  );
  const hallName = useCallback(
    (id: string) => hallRecordMap.get(String(id))?.hall || 'Hall #' + id,
    [hallRecordMap],
  );

  const monthOptions = useMemo(() => {
    const keys = Array.from(new Set(bookings.map(b => monthKeyOf(b.booking_from_date)).filter(Boolean))).sort().reverse();
    return keys.map(key => ({ key, label: monthLabelLong(key) }));
  }, [bookings]);

  const areaOptions = useMemo(() => {
    const list = halls.length ? halls : activeHalls;
    return list.map(h => ({ id: String(h.id), label: h.hall }));
  }, [halls, activeHalls]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return bookings.filter(booking => {
      if (statusFilter && canonicalBookingStatus(booking.booking_status) !== statusFilter) return false;
      if (monthFilter && monthKeyOf(booking.booking_from_date) !== monthFilter) return false;
      if (areaFilter && !booking.booking_hall_ids.includes(areaFilter)) return false;
      if (!query) return true;
      const text = [
        booking.id,
        booking.booking_full_name,
        booking.booking_mobile_no,
        booking.booking_email_id,
        booking.booking_address,
        functionName(booking.booking_function_id),
        ...booking.booking_hall_ids.map(hallName),
      ].join(' ').toLowerCase();
      return text.includes(query);
    });
  }, [bookings, search, monthFilter, areaFilter, statusFilter, functionName, hallName]);

  const lastPage = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, lastPage);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const hasFilters = Boolean(search.trim() || monthFilter || areaFilter || statusFilter);

  const clearFilters = () => {
    setSearch('');
    setMonthFilter('');
    setAreaFilter('');
    setStatusFilter('');
  };

  const handleStatusChange = async (booking: Booking, nextStatus: string) => {
    const current = canonicalBookingStatus(booking.booking_status);
    if (nextStatus === current || statusBusyId !== null) return;
    setStatusBusyId(booking.id);
    try {
      await updateBookingStatus(booking.id, nextStatus);
      setBookings(prev => prev.map(row => row.id === booking.id ? { ...row, booking_status: nextStatus } : row));
      invalidateBookings();
      notify((booking.booking_full_name || 'Booking') + ' marked ' + nextStatus.toLowerCase() + '.', 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not update the booking status. Please try again.'), 'error');
    } finally {
      setStatusBusyId(null);
    }
  };

  const handleSaved = () => {
    setModal(null);
    invalidateBookings();
    void load(true, false);
  };

  const filterChip = 'inline-flex h-[38px] items-center gap-1.5 rounded-[10px] border border-crm-line-strong bg-crm-surface px-3 text-crm-ink-soft';

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Bookings</h1>
          <p className={tw.pageSubheading}>Search, filter and manage guest reservations.</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <button
            type="button"
            className={tw.btnSoftSm}
            onClick={() => void load(true, false)}
            disabled={refreshing || loading}
          >
            {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />}
            Refresh
          </button>
        </div>
      </header>

      {auxError && (
        <div className={tw.noticeWarning} role="status">
          <AlertTriangle size={17} aria-hidden="true" />
          <span>Some hall or function options could not be loaded. Refresh before editing a booking.</span>
          <button type="button" className="ml-auto rounded-full border border-current px-2.5 py-0.5 text-[11.5px] font-bold" onClick={() => void load(true, false)} disabled={refreshing}>
            Retry
          </button>
        </div>
      )}

      <section className={tw.filterBar} aria-label="Filter bookings">
        <div className={tw.searchWrap}>
          <Search size={16} className={tw.searchIcon} aria-hidden="true" />
          <input
            className={tw.searchInput}
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Search bookings"
            aria-label="Search bookings"
          />
          {search && (
            <button type="button" className={tw.searchClear} onClick={() => setSearch('')} aria-label="Clear search">
              <X size={15} />
            </button>
          )}
        </div>

        <label className={filterChip}>
          <CalendarDays size={15} aria-hidden="true" />
          <select
            className="cursor-pointer bg-transparent font-crm-sans text-[12.5px] font-semibold text-crm-ink focus:outline-none"
            value={monthFilter}
            onChange={event => setMonthFilter(event.target.value)}
            aria-label="Filter by month"
          >
            <option value="">All months</option>
            {monthOptions.map(opt => <option key={opt.key} value={opt.key}>{opt.label}</option>)}
          </select>
        </label>

        <label className={filterChip}>
          <Layers size={15} aria-hidden="true" />
          <select
            className="cursor-pointer bg-transparent font-crm-sans text-[12.5px] font-semibold text-crm-ink focus:outline-none"
            value={areaFilter}
            onChange={event => setAreaFilter(event.target.value)}
            aria-label="Filter by venue area"
          >
            <option value="">All areas</option>
            {areaOptions.map(opt => <option key={opt.id} value={opt.id}>{opt.label}</option>)}
          </select>
        </label>

        <label className={filterChip}>
          <Tag size={15} aria-hidden="true" />
          <select
            className="cursor-pointer bg-transparent font-crm-sans text-[12.5px] font-semibold text-crm-ink focus:outline-none"
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="">Status</option>
            {BOOKING_STATUSES.map(status => <option key={status} value={status}>{status}</option>)}
          </select>
        </label>

        {hasFilters && (
          <button type="button" className={tw.btnSoftSm} onClick={clearFilters}>
            <X size={14} aria-hidden="true" /> Clear
          </button>
        )}
      </section>

      <section className={tw.tableCard}>
        {loading ? (
          <LoadingState label="Loading bookings…" />
        ) : error && bookings.length === 0 ? (
          <EmptyState
            icon={<AlertTriangle size={24} />}
            title="Could not load bookings"
            message={error}
            action={
              <button type="button" className={tw.btnPrimary} onClick={() => void load(true, true)}>
                <RefreshCw size={16} aria-hidden="true" /> Try again
              </button>
            }
          />
        ) : bookings.length === 0 ? (
          <EmptyState
            icon={<CalendarDays size={24} />}
            title="No bookings yet"
            message="When a guest reserves a date, their booking will appear here. Use New booking to add one."
            action={
              <button type="button" className={tw.btnPrimary} onClick={onNewBooking}>
                New booking
              </button>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Search size={24} />}
            title="No bookings match these filters"
            message="Try a different name, month, area or status — or clear filters to view every booking."
            action={
              <button type="button" className={tw.btnSoft} onClick={clearFilters}>
                Clear filters
              </button>
            }
          />
        ) : (
          <div className={tw.tableWrap} tabIndex={0} role="region" aria-label="Bookings list">
            <table className={clsx(tw.table, 'crm-stack-table')}>
              <thead>
                <tr>
                  <th className={tw.th}>Customer</th>
                  <th className={tw.th}>Occasion</th>
                  <th className={tw.th}>Event date</th>
                  <th className={tw.th}>Venue areas</th>
                  <th className={clsx(tw.th, tw.thRight)}>Amount</th>
                  <th className={tw.th}>Status</th>
                  <th className={tw.th} aria-label="Open details" />
                </tr>
              </thead>
              <tbody>
                {paged.map(booking => {
                  const currentStatus = canonicalBookingStatus(booking.booking_status);
                  const tone = bookingStatusTone(currentStatus);
                  const busy = statusBusyId === booking.id;
                  const fnLabel = functionName(booking.booking_function_id);
                  const hallNamesList = booking.booking_hall_ids.map(hallName);
                  const firstHall = booking.booking_hall_ids[0] ? hallRecordMap.get(String(booking.booking_hall_ids[0])) : undefined;
                  const thumb = crmHallThumb(firstHall?.hall || '', firstHall ? hallCover(firstHall, '') : '');
                  return (
                    <tr
                      key={booking.id}
                      className="cursor-pointer transition hover:bg-[#fbf8f1] last:[&>td]:border-b-0"
                      onClick={() => navigate(`/crm/bookings/${booking.id}`)}
                    >
                      <td data-label="Customer" className={tw.td}>
                        <div className="flex items-center gap-2.5">
                          <span className={tw.avatarSm} aria-hidden="true">{initials(booking.booking_full_name || 'G')}</span>
                          <span className="text-left">
                            <strong className="block text-[13.5px] font-bold text-crm-forest-deep">{booking.booking_full_name || 'Unnamed guest'}</strong>
                            <small className="block text-[11.5px] text-crm-muted">{booking.booking_mobile_no || 'No mobile'}</small>
                          </span>
                        </div>
                      </td>
                      <td data-label="Occasion" className={tw.td}>
                        <div className="inline-flex items-center gap-2">
                          <span className="text-crm-gold-ink">{occasionGoldIcon(fnLabel)}</span>
                          <span>{fnLabel}</span>
                        </div>
                      </td>
                      <td data-label="Event date" className={tw.td}>
                        <div className="inline-flex items-center gap-2 whitespace-nowrap font-semibold text-crm-ink">
                          <CalendarDays size={14} strokeWidth={1.6} className="flex-none text-crm-gold-ink" aria-hidden="true" />
                          <span>{formatDateRange(booking.booking_from_date, booking.booking_to_date)}</span>
                        </div>
                        {booking.times.length > 0 && (
                          <small className="block text-[11.5px] text-crm-muted">
                            {booking.times.map(t => timeLabel(t.booking_from_time) + '–' + timeLabel(t.booking_to_time)).join(', ')}
                          </small>
                        )}
                      </td>
                      <td data-label="Venue areas" className={tw.td}>
                        <div className="inline-flex items-center gap-2.5">
                          <span className="grid h-9 w-[52px] flex-none place-items-center overflow-hidden rounded-lg bg-crm-bg">
                            <img src={thumb} alt="" className="h-full w-full object-contain" />
                          </span>
                          <span className="font-semibold text-crm-forest-deep">{hallNamesList.length ? hallNamesList.join(' + ') : 'Not assigned'}</span>
                        </div>
                      </td>
                      <td data-label="Amount" className={clsx(tw.td, tw.thRight, 'whitespace-nowrap font-bold text-crm-forest-deep tabular-nums')}>
                        {formatMoney(booking.booking_amount)}
                      </td>
                      <td data-label="Status" className={tw.td} onClick={event => event.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5">
                          <select
                            className={clsx('crm-status-select h-[30px] cursor-pointer rounded-full pl-3 font-crm-sans text-[11.5px] font-bold', STATUS_PILL_TONES[tone])}
                            value={currentStatus}
                            onChange={event => void handleStatusChange(booking, event.target.value)}
                            disabled={busy || statusBusyId !== null}
                            aria-label={'Booking status for ' + (booking.booking_full_name || 'booking #' + booking.id)}
                          >
                            {BOOKING_STATUSES.map(status => <option key={status} value={status}>{status}</option>)}
                          </select>
                          {busy && <Spinner size={14} />}
                        </div>
                      </td>
                      <td className={clsx(tw.td, tw.thRight)}>
                        <button
                          type="button"
                          className="inline-grid h-7 w-7 place-items-center rounded-lg border border-crm-line bg-crm-surface text-crm-ink-soft hover:border-crm-gold-line hover:bg-crm-bg hover:text-crm-forest-deep"
                          onClick={event => {
                            event.stopPropagation();
                            navigate(`/crm/bookings/${booking.id}`);
                          }}
                          aria-label={'View details for ' + (booking.booking_full_name || 'booking #' + booking.id)}
                        >
                          <ChevronRight size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {filtered.length > 0 && (
        <Pagination
          page={safePage}
          lastPage={lastPage}
          total={filtered.length}
          from={filtered.length ? (safePage - 1) * PAGE_SIZE + 1 : null}
          to={Math.min(safePage * PAGE_SIZE, filtered.length)}
          onChange={nextPage => setPage(nextPage)}
        />
      )}

      {modal && (
        <BookingFormModal
          bookingId={modal.mode === 'edit' ? modal.id : 'new'}
          prefill={modal.mode === 'new' ? modal.prefill : undefined}
          activeFunctions={activeFunctions}
          activeHalls={activeHalls}
          allFunctions={functions}
          allHalls={halls}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Booking create / edit dialog (exported for global + detail reuse)           */
/* -------------------------------------------------------------------------- */

export function BookingFormModal({
  bookingId,
  prefill,
  activeFunctions,
  activeHalls,
  allFunctions,
  allHalls,
  onClose,
  onSaved,
}: {
  bookingId: number | 'new';
  prefill?: BookingPrefill;
  activeFunctions: FunctionItem[];
  activeHalls: Hall[];
  allFunctions: FunctionItem[];
  allHalls: Hall[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = bookingId !== 'new';
  const { notify } = useToast();

  const [fromDate, setFromDate] = useState(prefill?.fromDate || todayISO());
  const [toDate, setToDate] = useState(prefill?.toDate || '');
  const [fullName, setFullName] = useState(prefill?.fullName || '');
  const [mobile, setMobile] = useState(prefill?.mobile || '');
  const [email, setEmail] = useState(prefill?.email || '');
  const [address, setAddress] = useState(prefill?.address || '');
  const [functionId, setFunctionId] = useState(prefill?.functionId || '');
  const [hallIds, setHallIds] = useState<string[]>(prefill?.hallIds || []);
  const [noOfPeople, setNoOfPeople] = useState(prefill?.noOfPeople || '');
  const [amount, setAmount] = useState(prefill?.amount || '');
  const [status, setStatus] = useState('Pending');
  const [times, setTimes] = useState<EditableTime[]>([]);
  const [initialLoading, setInitialLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [pendingDeleteTime, setPendingDeleteTime] = useState<EditableTime | null>(null);
  const [deletingTime, setDeletingTime] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    setInitialLoading(true);
    setLoadError('');
    getBooking(bookingId)
      .then(booking => {
        if (!active) return;
        setFromDate(booking.booking_from_date || todayISO());
        setToDate(booking.booking_to_date || '');
        setFullName(booking.booking_full_name || '');
        setMobile(booking.booking_mobile_no || '');
        setEmail(booking.booking_email_id || '');
        setAddress(booking.booking_address || '');
        setFunctionId(booking.booking_function_id || '');
        setHallIds(booking.booking_hall_ids);
        setNoOfPeople(booking.booking_no_of_people || '');
        setAmount(booking.booking_amount ? String(booking.booking_amount) : '');
        setStatus(canonicalBookingStatus(booking.booking_status));
        setTimes(booking.times.map((time, index) => ({
          key: 'existing-' + (time.id ?? index),
          id: time.id,
          from: timeInputValue(time.booking_from_time),
          to: timeInputValue(time.booking_to_time),
        })));
      })
      .catch(err => {
        if (active) setLoadError(errorMessage(err, 'We could not load this booking.'));
      })
      .finally(() => {
        if (active) setInitialLoading(false);
      });
    return () => { active = false; };
  }, [bookingId, isEdit]);

  const clearFieldError = (key: string) => {
    setFieldErrors(prev => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const toggleHall = (id: string) => {
    setHallIds(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const addTimeRow = () => setTimes(prev => [...prev, emptyTime()]);
  const updateTimeRow = (key: string, patch: Partial<Pick<EditableTime, 'from' | 'to'>>) => {
    setTimes(prev => prev.map(time => time.key === key ? { ...time, ...patch } : time));
    clearFieldError('time:' + key);
  };

  const removeTimeRow = (time: EditableTime) => {
    if (time.id !== undefined) {
      setPendingDeleteTime(time);
      return;
    }
    setTimes(prev => prev.filter(row => row.key !== time.key));
  };

  const confirmDeleteSavedTime = async () => {
    const target = pendingDeleteTime;
    if (!target || target.id === undefined) return;
    setDeletingTime(true);
    try {
      await deleteBookingTime(target.id);
      setTimes(prev => prev.filter(row => row.key !== target.key));
      setPendingDeleteTime(null);
      notify('Time slot removed from the booking.', 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not remove that time slot. Please try again.'), 'error');
    } finally {
      setDeletingTime(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const errors: Record<string, string> = {};

    if (!fromDate) errors.booking_from_date = 'Choose the event start date.';
    if (toDate && fromDate && toDate < fromDate) errors.booking_to_date = 'End date cannot be before the start date.';
    if (!fullName.trim()) errors.booking_full_name = 'Enter the guest’s full name.';
    const digits = mobile.replace(/\D/g, '');
    if (!mobile.trim()) errors.booking_mobile_no = 'Enter the guest’s mobile number.';
    else if (digits.length < 10 || digits.length > 15) errors.booking_mobile_no = 'Enter a valid mobile number with 10 to 15 digits.';
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.booking_email_id = 'Enter a valid email address.';
    }
    if (!functionId) errors.booking_function_id = 'Select a function for this booking.';
    const guestsNumber = Number(noOfPeople);
    if (noOfPeople.trim() === '') errors.booking_no_of_people = 'Enter the expected number of guests.';
    else if (!Number.isFinite(guestsNumber) || guestsNumber < 1) errors.booking_no_of_people = 'Enter at least 1 guest.';
    const amountNumber = Number(amount);
    if (amount.trim() === '') errors.booking_amount = 'Enter the booking amount.';
    else if (!Number.isFinite(amountNumber) || amountNumber < 0) errors.booking_amount = 'Enter a valid amount of zero or more.';

    times.forEach((time, index) => {
      if (!time.from && !time.to) return;
      if (!time.from || !time.to) {
        errors['time:' + time.key] = 'Add both a start and end time for slot ' + (index + 1) + ', or remove the row.';
      } else if (time.to <= time.from) {
        errors['time:' + time.key] = 'The end time for slot ' + (index + 1) + ' must be after its start time.';
      }
    });

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setFormError('Please check the highlighted details and try again.');
      return;
    }

    const payloadTimes = times
      .filter(time => time.from && time.to)
      .map(time => ({
        ...(time.id !== undefined ? { id: time.id } : {}),
        booking_from_time: time.from,
        booking_to_time: time.to,
      }));

    const payload: BookingPayload = {
      booking_from_date: fromDate,
      booking_to_date: toDate,
      booking_full_name: fullName.trim(),
      booking_mobile_no: mobile.trim(),
      booking_email_id: email.trim(),
      booking_address: address.trim(),
      booking_function_id: functionId,
      booking_hall_ids: hallIds,
      booking_no_of_people: String(Math.round(guestsNumber)),
      booking_amount: amountNumber,
      booking_status: status,
      times: payloadTimes,
    };

    setFormError('');
    setSaving(true);
    try {
      if (isEdit) await updateBooking(bookingId, payload);
      else await createBooking(payload);
      notify(isEdit ? 'Booking updated successfully.' : 'Booking created successfully.', 'success');
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        const mapped: Record<string, string> = {};
        Object.entries(err.errors).forEach(([key, value]) => {
          const first = Array.isArray(value) ? value[0] : value;
          if (first) mapped[key] = String(first);
        });
        if (Object.keys(mapped).length) setFieldErrors(prev => ({ ...prev, ...mapped }));
      }
      setFormError(errorMessage(err, 'We could not save the booking. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const missingFunction = Boolean(
    functionId && !activeFunctions.some(item => String(item.id) === String(functionId)),
  );
  const missingFunctionLabel = useMemo(() => {
    const found = allFunctions.find(item => String(item.id) === String(functionId));
    return found?.functions || (functionId ? 'Function #' + functionId : '');
  }, [allFunctions, functionId]);
  const missingHallIds = hallIds.filter(id => !activeHalls.some(item => String(item.id) === id));
  const hallLabelFor = (id: string) => allHalls.find(item => String(item.id) === id)?.hall || 'Hall #' + id;

  const busy = saving || deletingTime;
  const handleClose = () => { if (!busy) onClose(); };

  return (
    <>
      <Modal
        title={isEdit ? 'Edit booking' : 'New booking'}
        eyebrow="Guest reservation"
        subtitle={isEdit ? 'Update guest details, schedule, spaces and payment status.' : 'Capture the guest, event date, function, halls and amount.'}
        size="lg"
        onClose={handleClose}
      >
        {initialLoading ? (
          <div className={tw.modalBody}>
            <LoadingState variant="form" label="Loading booking…" />
          </div>
        ) : loadError ? (
          <div className={tw.modalBody}>
            <EmptyState
              icon={<AlertTriangle size={24} />}
              title="Booking unavailable"
              message={loadError}
              action={<button type="button" className={tw.btnSoft} onClick={onClose}>Close</button>}
            />
          </div>
        ) : (
          <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
            <div className={tw.modalBody}>
              {formError && (
                <div className={tw.formError} role="alert">
                  <AlertTriangle size={17} aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <section className={tw.formSection}>
                <div className="flex flex-col gap-0.5">
                  <h3 className="m-0 text-[14.5px] font-bold text-crm-forest-deep">Guest details</h3>
                  <p className="m-0 text-xs text-crm-muted">Who is celebrating with us?</p>
                </div>
                <div className={tw.formGridTwo}>
                  <label className={tw.field}>
                    <span className={tw.fieldLabel}>Full name <em className="not-italic text-crm-terracotta">*</em></span>
                    <input
                      className={clsx(tw.input, fieldErrors.booking_full_name && tw.inputError)}
                      type="text"
                      value={fullName}
                      onChange={event => { setFullName(event.target.value); clearFieldError('booking_full_name'); }}
                      placeholder="e.g. Ananya Sharma"
                      autoComplete="off"
                      disabled={busy}
                      aria-invalid={fieldErrors.booking_full_name ? true : undefined}
                    />
                    {fieldErrors.booking_full_name && <span className={tw.fieldError}>{fieldErrors.booking_full_name}</span>}
                  </label>

                  <label className={tw.field}>
                    <span className={tw.fieldLabel}>Mobile number <em className="not-italic text-crm-terracotta">*</em></span>
                    <input
                      className={clsx(tw.input, fieldErrors.booking_mobile_no && tw.inputError)}
                      type="tel"
                      value={mobile}
                      onChange={event => { setMobile(event.target.value); clearFieldError('booking_mobile_no'); }}
                      placeholder="e.g. 98765 43210"
                      autoComplete="off"
                      disabled={busy}
                      aria-invalid={fieldErrors.booking_mobile_no ? true : undefined}
                    />
                    {fieldErrors.booking_mobile_no && <span className={tw.fieldError}>{fieldErrors.booking_mobile_no}</span>}
                  </label>

                  <label className={tw.field}>
                    <span className={tw.fieldLabel}>Email address <small className="font-medium text-crm-soft">Optional</small></span>
                    <input
                      className={clsx(tw.input, fieldErrors.booking_email_id && tw.inputError)}
                      type="email"
                      value={email}
                      onChange={event => { setEmail(event.target.value); clearFieldError('booking_email_id'); }}
                      placeholder="guest@example.com"
                      autoComplete="off"
                      disabled={busy}
                      aria-invalid={fieldErrors.booking_email_id ? true : undefined}
                    />
                    {fieldErrors.booking_email_id && <span className={tw.fieldError}>{fieldErrors.booking_email_id}</span>}
                  </label>

                  <label className={clsx(tw.field, tw.fieldFull)}>
                    <span className={tw.fieldLabel}>Address <small className="font-medium text-crm-soft">Optional</small></span>
                    <textarea
                      className={clsx(tw.textarea, fieldErrors.booking_address && tw.inputError)}
                      rows={2}
                      value={address}
                      onChange={event => { setAddress(event.target.value); clearFieldError('booking_address'); }}
                      placeholder="Guest’s address, if shared"
                      disabled={busy}
                      aria-invalid={fieldErrors.booking_address ? true : undefined}
                    />
                    {fieldErrors.booking_address && <span className={tw.fieldError}>{fieldErrors.booking_address}</span>}
                  </label>
                </div>
              </section>

              <section className={tw.formSection}>
                <div className="flex flex-col gap-0.5">
                  <h3 className="m-0 text-[14.5px] font-bold text-crm-forest-deep">Event &amp; payment</h3>
                  <p className="m-0 text-xs text-crm-muted">Dates, occasion, spaces and the agreed amount.</p>
                </div>
                <div className={tw.formGridTwo}>
                  <label className={tw.field}>
                    <span className={tw.fieldLabel}>From date <em className="not-italic text-crm-terracotta">*</em></span>
                    <input
                      className={clsx(tw.input, fieldErrors.booking_from_date && tw.inputError)}
                      type="date"
                      value={fromDate}
                      onChange={event => { setFromDate(event.target.value); clearFieldError('booking_from_date'); clearFieldError('booking_to_date'); }}
                      disabled={busy}
                      aria-invalid={fieldErrors.booking_from_date ? true : undefined}
                    />
                    {fieldErrors.booking_from_date && <span className={tw.fieldError}>{fieldErrors.booking_from_date}</span>}
                  </label>

                  <label className={tw.field}>
                    <span className={tw.fieldLabel}>To date <small className="font-medium text-crm-soft">Optional</small></span>
                    <input
                      className={clsx(tw.input, fieldErrors.booking_to_date && tw.inputError)}
                      type="date"
                      value={toDate}
                      min={fromDate || undefined}
                      onChange={event => { setToDate(event.target.value); clearFieldError('booking_to_date'); }}
                      disabled={busy}
                      aria-invalid={fieldErrors.booking_to_date ? true : undefined}
                    />
                    {fieldErrors.booking_to_date
                      ? <span className={tw.fieldError}>{fieldErrors.booking_to_date}</span>
                      : <span className={tw.fieldHint}>Leave blank for a single-day event.</span>}
                  </label>

                  <label className={clsx(tw.field, tw.fieldFull)}>
                    <span className={tw.fieldLabel}>Function <em className="not-italic text-crm-terracotta">*</em></span>
                    <select
                      className={clsx(tw.select, fieldErrors.booking_function_id && tw.inputError)}
                      value={functionId}
                      onChange={event => { setFunctionId(event.target.value); clearFieldError('booking_function_id'); }}
                      disabled={busy || activeFunctions.length === 0}
                      aria-invalid={fieldErrors.booking_function_id ? true : undefined}
                    >
                      <option value="">{activeFunctions.length ? 'Select a function' : 'No active functions available'}</option>
                      {missingFunction && functionId && (
                        <option value={functionId}>{missingFunctionLabel} (inactive)</option>
                      )}
                      {activeFunctions.map(item => <option key={item.id} value={String(item.id)}>{item.functions}</option>)}
                    </select>
                    {fieldErrors.booking_function_id && <span className={tw.fieldError}>{fieldErrors.booking_function_id}</span>}
                  </label>

                  <label className={tw.field}>
                    <span className={tw.fieldLabel}>No. of guests <em className="not-italic text-crm-terracotta">*</em></span>
                    <input
                      className={clsx(tw.input, fieldErrors.booking_no_of_people && tw.inputError)}
                      type="number"
                      min={1}
                      step={1}
                      inputMode="numeric"
                      value={noOfPeople}
                      onChange={event => { setNoOfPeople(event.target.value); clearFieldError('booking_no_of_people'); }}
                      placeholder="e.g. 150"
                      disabled={busy}
                      aria-invalid={fieldErrors.booking_no_of_people ? true : undefined}
                    />
                    {fieldErrors.booking_no_of_people && <span className={tw.fieldError}>{fieldErrors.booking_no_of_people}</span>}
                  </label>

                  <label className={tw.field}>
                    <span className={tw.fieldLabel}>Booking amount <em className="not-italic text-crm-terracotta">*</em></span>
                    <span className="relative block">
                      <IndianRupee size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-crm-muted" aria-hidden="true" />
                      <input
                        className={clsx(tw.input, 'pl-8', fieldErrors.booking_amount && tw.inputError)}
                        type="number"
                        min={0}
                        step={1}
                        inputMode="decimal"
                        value={amount}
                        onChange={event => { setAmount(event.target.value); clearFieldError('booking_amount'); }}
                        placeholder="0"
                        disabled={busy}
                        aria-invalid={fieldErrors.booking_amount ? true : undefined}
                      />
                    </span>
                    {fieldErrors.booking_amount && <span className={tw.fieldError}>{fieldErrors.booking_amount}</span>}
                  </label>

                  <label className={tw.field}>
                    <span className={tw.fieldLabel}>Booking status</span>
                    <select className={tw.select} value={status} onChange={event => setStatus(event.target.value)} disabled={busy}>
                      {BOOKING_STATUSES.map(option => <option key={option} value={option}>{option}</option>)}
                    </select>
                  </label>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className={tw.fieldLabel}>Halls <small className="font-medium text-crm-soft">Select one or more active spaces</small></span>
                    {hallIds.length > 0 && <span className="text-[11.5px] font-bold text-crm-gold-ink">{hallIds.length} selected</span>}
                  </div>
                  {activeHalls.length === 0 && missingHallIds.length === 0 ? (
                    <p className={tw.fieldHint}>No active halls are available right now.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Select halls">
                      {activeHalls.map(hall => {
                        const id = String(hall.id);
                        const selected = hallIds.includes(id);
                        return (
                          <button
                            key={id}
                            type="button"
                            className={clsx(
                              'inline-flex h-[34px] items-center gap-1.5 rounded-[9px] border px-3 text-[12.5px] font-semibold transition',
                              selected ? 'border-crm-forest bg-crm-forest text-white' : 'border-crm-line-strong bg-crm-bg text-crm-ink hover:bg-[#eee6d4]',
                            )}
                            onClick={() => toggleHall(id)}
                            aria-pressed={selected}
                            disabled={busy}
                          >
                            <span className="grid h-[15px] w-[15px] place-items-center rounded border border-current" aria-hidden="true">
                              {selected && <Check size={11} strokeWidth={2.8} />}
                            </span>
                            <span>{hall.hall}</span>
                          </button>
                        );
                      })}
                      {missingHallIds.map(id => {
                        const selected = hallIds.includes(id);
                        return (
                          <button
                            key={'inactive-' + id}
                            type="button"
                            className={clsx(
                              'inline-flex h-[34px] items-center gap-1.5 rounded-[9px] border border-dashed px-3 text-[12.5px] font-semibold transition',
                              selected ? 'border-crm-forest bg-crm-forest text-white' : 'border-crm-line-strong bg-crm-bg text-crm-ink',
                            )}
                            onClick={() => toggleHall(id)}
                            aria-pressed={selected}
                            disabled={busy}
                          >
                            <span className="grid h-[15px] w-[15px] place-items-center rounded border border-current" aria-hidden="true">
                              {selected && <Check size={11} strokeWidth={2.8} />}
                            </span>
                            <span>{hallLabelFor(id)} <small>(inactive)</small></span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {fieldErrors.booking_hall_ids && <span className={tw.fieldError}>{fieldErrors.booking_hall_ids}</span>}
                </div>
              </section>

              <section className={tw.formSection}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex flex-col gap-0.5">
                    <h3 className="m-0 text-[14.5px] font-bold text-crm-forest-deep">Time slots <small className="text-[11px] font-medium text-crm-muted">Optional</small></h3>
                    <p className="m-0 text-xs text-crm-muted">Add one or more time ranges for the event day.</p>
                  </div>
                  <button type="button" className={tw.btnSoftSm} onClick={addTimeRow} disabled={busy}>
                    <Plus size={14} aria-hidden="true" /> Add time slot
                  </button>
                </div>

                {times.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-[9px] border border-dashed border-crm-line-strong px-3.5 py-2.5 text-[12.5px] text-crm-muted">
                    <Clock3 size={17} aria-hidden="true" />
                    <p className="m-0">No time slots added yet. You can add them now or later.</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {times.map((time, index) => {
                      const error = fieldErrors['time:' + time.key];
                      return (
                        <div key={time.key} className="flex flex-col gap-1">
                          <div className="grid grid-cols-2 items-end gap-2 rounded-[9px] border border-crm-line bg-crm-tint p-2.5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto]">
                            <label className={tw.field}>
                              <span className={tw.fieldLabel}>From <small className="font-medium text-crm-soft">Slot {index + 1}</small></span>
                              <input
                                className={clsx(tw.input, error && tw.inputError)}
                                type="time"
                                value={time.from}
                                onChange={event => updateTimeRow(time.key, { from: event.target.value })}
                                disabled={busy}
                              />
                            </label>
                            <span className="hidden pb-2.5 text-xs font-semibold text-crm-muted sm:inline" aria-hidden="true">to</span>
                            <label className={tw.field}>
                              <span className={tw.fieldLabel}>To</span>
                              <input
                                className={clsx(tw.input, error && tw.inputError)}
                                type="time"
                                value={time.to}
                                onChange={event => updateTimeRow(time.key, { to: event.target.value })}
                                disabled={busy}
                              />
                            </label>
                            <button
                              type="button"
                              className="col-span-2 grid h-9 w-full place-items-center rounded-lg border border-[#e7cdc5] bg-[#fdf2ee] text-crm-danger hover:bg-[#fae4dd] sm:col-span-1 sm:h-10 sm:w-[38px]"
                              onClick={() => removeTimeRow(time)}
                              disabled={busy}
                              aria-label={'Remove time slot ' + (index + 1)}
                              title="Remove time slot"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                          {error && <span className={tw.fieldError}>{error}</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
                {fieldErrors.booking_times && <span className={tw.fieldError}>{fieldErrors.booking_times}</span>}
              </section>
            </div>

            <div className={tw.modalFooter}>
              <p className={tw.modalFootNote}>
                {isEdit ? 'Changes are applied to this booking only.' : 'You can edit these details any time after saving.'}
              </p>
              <div className={tw.modalFootActions}>
                <button type="button" className={tw.btnGhost} onClick={handleClose} disabled={busy}>
                  Cancel
                </button>
                <button type="submit" className={tw.btnPrimary} disabled={busy}>
                  {saving && <Spinner size={16} />}
                  {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create booking'}
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={pendingDeleteTime !== null}
        title="Remove this time slot?"
        message="This saved time slot will be removed from the booking right away. Other details are unchanged until you save."
        confirmLabel="Remove slot"
        busy={deletingTime}
        onConfirm={() => void confirmDeleteSavedTime()}
        onClose={() => { if (!deletingTime) setPendingDeleteTime(null); }}
      />
    </>
  );
}
