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
import { EmptyState, LoadingState, Spinner, useToast } from './crmUi';
import { BookingFormModal } from './CrmBookings';
import type { CrmNavigate } from './crmNav';
import styles from './Crm.module.css';

export default function CrmBookingDetail({
  bookingId,
  navigate,
  onChanged,
}: {
  bookingId: number;
  navigate: CrmNavigate;
  onChanged: () => void;
}) {
  const { notify } = useToast();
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
      notify('Booking status updated to ' + nextStatus + '.', 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not update booking status.'), 'error');
    } finally {
      setBusyStatus(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.page}>
        <section className={styles.card}><LoadingState variant="detail" label="Loading booking details…" /></section>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className={styles.page}>
        <button type="button" className={styles.backLink} onClick={() => navigate('/crm/bookings')}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to bookings
        </button>
        <section className={styles.card}>
          <EmptyState
            icon={<AlertTriangle size={24} />}
            title="Booking unavailable"
            message={error || 'This booking could not be found.'}
            action={
              <button type="button" className={styles.btnPrimary} onClick={() => void load()}>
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
    <div className={styles.page}>
      <header className={styles.pageHeaderRow}>
        <div>
          <button type="button" className={styles.backLink} onClick={() => navigate('/crm/bookings')}>
            <ArrowLeft size={14} aria-hidden="true" /> Back to bookings
          </button>
          <h1 className={styles.pageHeading}>{booking.booking_full_name || 'Booking details'}</h1>
          <p className={styles.pageSubheading}>{functionName} · Booking #{booking.id}</p>
        </div>
        <div className={styles.pageHeaderControls}>
          <div className={styles.statusCell}>
            <select
              className={clsx(styles.statusSelect, styles['status_' + tone])}
              value={currentStatus}
              onChange={e => void handleStatusChange(e.target.value)}
              disabled={busyStatus}
              aria-label="Update booking status"
            >
              {BOOKING_STATUSES.map(status => <option key={status} value={status}>{status}</option>)}
            </select>
            {busyStatus && <Spinner size={14} />}
          </div>
          <button type="button" className={styles.btnSoftSm} onClick={() => setEditing(true)}>
            <Pencil size={14} aria-hidden="true" /> Edit booking
          </button>
        </div>
      </header>

      <section className={styles.detailStrip} aria-label="Booking overview">
        <div className={styles.detailStripItem}>
          <Users size={16} strokeWidth={1.7} className={styles.goldLineIcon} aria-hidden="true" />
          <strong>{booking.booking_full_name || 'Unnamed guest'}</strong>
        </div>
        <span className={styles.detailStripSep} aria-hidden="true" />
        <div className={styles.detailStripItem}>
          <Building2 size={16} strokeWidth={1.7} className={styles.goldLineIcon} aria-hidden="true" />
          <span>{functionName}</span>
        </div>
        <span className={styles.detailStripSep} aria-hidden="true" />
        <div className={styles.detailStripItem}>
          <CalendarDays size={15} strokeWidth={1.7} aria-hidden="true" />
          <span>{formatDateRange(booking.booking_from_date, booking.booking_to_date)}</span>
        </div>
        <span className={styles.detailStripSep} aria-hidden="true" />
        <div className={styles.detailStripItem}>
          <IndianRupee size={15} strokeWidth={1.8} className={styles.goldLineIcon} aria-hidden="true" />
          <strong>{formatMoney(booking.booking_amount)}</strong>
        </div>
      </section>

      <div className={styles.detailGrid}>
        {/* Left column: booked area chips cleanly above unobstructed transparent courtyard illustration */}
        <section className={styles.detailVisualCard}>
          <div className={styles.detailAreaChipBar}>
            <span className={styles.detailAreaChipLabel}>Reserved spaces</span>
            <div className={styles.hallChips}>
              {(bookedHallNames.length ? bookedHallNames : ['Venue TBC']).map(name => (
                <span key={name} className={styles.estateStatusChip + ' ' + styles.chipFree}>
                  <MapPin size={12} aria-hidden="true" /> {name}
                </span>
              ))}
            </div>
          </div>

          <div className={styles.detailStage}>
            <img
              src="/images/crm/booking-detail-iso.webp"
              alt="Isometric illustration of Aarambika Convention Hall and Main Dining Courtyard"
              className={styles.detailImage}
            />
          </div>

          <div className={styles.detailAreaSpecs}>
            <div>
              <Building2 size={17} strokeWidth={1.7} className={styles.goldLineIcon} aria-hidden="true" />
              <span>
                <strong>{primaryPin}</strong>
                <small>{secondaryPin ? `+ ${secondaryPin}` : bookedHallNames.length ? 'Reserved space' : 'Venue TBC'}</small>
              </span>
            </div>
            <div>
              <UtensilsCrossed size={17} strokeWidth={1.7} className={styles.goldLineIcon} aria-hidden="true" />
              <span>
                <strong>Time slots</strong>
                <small>
                  {booking.times.length
                    ? booking.times.map(t => timeLabel(t.booking_from_time) + '–' + timeLabel(t.booking_to_time)).join(', ')
                    : 'Schedule flexible'}
                </small>
              </span>
            </div>
            <div>
              <MapPin size={17} strokeWidth={1.7} className={styles.goldLineIcon} aria-hidden="true" />
              <span>
                <strong>Booking #{booking.id}</strong>
                <small>{booking.booking_hall_ids.length || 0} {booking.booking_hall_ids.length === 1 ? 'area' : 'areas'} selected</small>
              </span>
            </div>
          </div>
        </section>

        {/* Right column: summary, contact actions, real timeline */}
        <aside className={styles.detailRail}>
          <section className={styles.card}>
            <h2 className={styles.cardHeading}>Booking summary</h2>
            <dl className={styles.detailDl}>
              <div>
                <dt>Venue areas</dt>
                <dd>{bookedHallNames.length ? bookedHallNames.join(' + ') : 'Not assigned'}</dd>
              </div>
              <div>
                <dt>Event type</dt>
                <dd>{functionName}</dd>
              </div>
              <div>
                <dt>Event dates</dt>
                <dd>{formatDateRange(booking.booking_from_date, booking.booking_to_date)}</dd>
              </div>
              <div>
                <dt>Amount</dt>
                <dd>{formatMoney(booking.booking_amount)}</dd>
              </div>
              <div>
                <dt>Mobile</dt>
                <dd>{booking.booking_mobile_no || '—'}</dd>
              </div>
              {booking.booking_email_id && (
                <div>
                  <dt>Email</dt>
                  <dd>{booking.booking_email_id}</dd>
                </div>
              )}
              {booking.booking_address && (
                <div>
                  <dt>Address</dt>
                  <dd>{booking.booking_address}</dd>
                </div>
              )}
            </dl>
          </section>

          <section className={styles.detailContactCard}>
            <div className={styles.detailContactRow}>
              {waUrl && (
                <a className={styles.btnPrimaryWide} href={waUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={16} aria-hidden="true" /> WhatsApp customer
                </a>
              )}
              <div className={styles.detailContactSplit}>
                {phoneUrl && (
                  <a className={styles.btnSoft} href={phoneUrl}>
                    <Phone size={15} aria-hidden="true" /> Call
                  </a>
                )}
                {booking.booking_email_id && (
                  <a className={styles.btnSoft} href={'mailto:' + booking.booking_email_id}>
                    <Mail size={15} aria-hidden="true" /> Email
                  </a>
                )}
              </div>
            </div>
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardHeading}>Booking timeline</h2>
            <ol className={styles.timeline}>
              <li className={styles.timelineDone}>
                <span className={styles.timelineDot}><Check size={12} strokeWidth={2.5} aria-hidden="true" /></span>
                <span>
                  <strong>Booking created</strong>
                  <small>{booking.created_at ? formatDateTime(booking.created_at) : 'Recorded in system'}</small>
                </span>
              </li>
              {booking.updated_at && booking.updated_at !== booking.created_at && (
                <li className={styles.timelineDone}>
                  <span className={styles.timelineDot}><Clock3 size={12} strokeWidth={2.2} aria-hidden="true" /></span>
                  <span>
                    <strong>Last updated</strong>
                    <small>{formatDateTime(booking.updated_at)}</small>
                  </span>
                </li>
              )}
              <li className={clsx(styles.timelineCurrent, styles['timeline_' + tone])}>
                <span className={styles.timelineDot}><Check size={12} strokeWidth={2.5} aria-hidden="true" /></span>
                <span>
                  <strong>Status: {currentStatus}</strong>
                  <small>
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
