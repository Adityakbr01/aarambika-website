import { useCallback, useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  CalendarPlus,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { hallCover } from '../../lib/api';
import {
  ENQUIRY_STATUSES,
  deleteEnquiry,
  getActiveFunctions,
  getActiveHalls,
  getAllEnquiries,
  updateEnquiryStatus,
  type Enquiry,
  type FunctionItem,
  type Hall,
} from './crmApi';
import {
  canonicalEnquiryStatus,
  crmHallThumb,
  enquiryBucket,
  enquiryStatusLabel,
  enquiryStatusTone,
  errorMessage,
  initials,
  parseEnquiryMessage,
  relativeDateLabel,
  telHref,
  whatsappHref,
} from './crmUtils';
import { ConfirmDialog, EmptyState, LoadingState, Spinner, useToast } from './crmUi';
import type { BookingPrefill } from './CrmBookings';
import styles from './Crm.module.css';

type BucketFilter = 'new' | 'followup' | 'closed' | 'all';

export default function CrmEnquiries({
  onConvertToBooking,
}: {
  onConvertToBooking: (prefill: BookingPrefill) => void;
}) {
  const { notify } = useToast();
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [halls, setHalls] = useState<Hall[]>([]);
  const [functions, setFunctions] = useState<FunctionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [bucket, setBucket] = useState<BucketFilter>('all');
  const [sortOrder, setSortOrder] = useState<'latest' | 'oldest'>('latest');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Enquiry | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    else setRefreshing(true);
    setError('');
    const [eRes, hRes, fRes] = await Promise.allSettled([
      getAllEnquiries(),
      getActiveHalls(),
      getActiveFunctions(),
    ]);
    if (eRes.status === 'fulfilled') {
      setEnquiries(eRes.value);
      setSelectedId(prev => prev && eRes.value.some(e => e.id === prev) ? prev : eRes.value[0]?.id ?? null);
    } else {
      setError(errorMessage(eRes.reason, 'Could not load enquiries right now.'));
    }
    if (hRes.status === 'fulfilled') setHalls(hRes.value);
    if (fRes.status === 'fulfilled') setFunctions(fRes.value);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void load(true);
  }, [load]);

  const counts = useMemo(() => {
    let newCount = 0;
    let followup = 0;
    let closed = 0;
    for (const e of enquiries) {
      const b = enquiryBucket(e.status);
      if (b === 'new') newCount += 1;
      else if (b === 'followup') followup += 1;
      else closed += 1;
    }
    return { new: newCount, followup, closed, all: enquiries.length };
  }, [enquiries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enquiries.filter(e => {
      if (bucket !== 'all' && enquiryBucket(e.status) !== bucket) return false;
      if (!q) return true;
      return [e.name, e.mobile, e.email, e.service, e.message].join(' ').toLowerCase().includes(q);
    });
    if (sortOrder === 'oldest') return [...list].reverse();
    return list;
  }, [enquiries, bucket, search, sortOrder]);

  const activeEnquiry = useMemo(
    () => filtered.find(e => e.id === selectedId) || filtered[0] || null,
    [filtered, selectedId],
  );

  const parsed = useMemo(
    () => parseEnquiryMessage(activeEnquiry?.message || ''),
    [activeEnquiry],
  );

  const matchedHall = useMemo(() => {
    if (!activeEnquiry) return null;
    const text = [activeEnquiry.service, activeEnquiry.message, ...(parsed.spaces || [])].join(' ').toLowerCase();
    return halls.find(h => text.includes(h.hall.toLowerCase()))
      || (parsed.spaces?.length ? halls.find(h => h.hall.toLowerCase().includes(parsed.spaces![0].toLowerCase())) : null)
      || halls[0]
      || null;
  }, [activeEnquiry, halls, parsed]);

  const handleStatusChange = async (nextStatus: string) => {
    if (!activeEnquiry || statusBusy) return;
    setStatusBusy(true);
    try {
      await updateEnquiryStatus(activeEnquiry.id, nextStatus);
      setEnquiries(prev => prev.map(e => e.id === activeEnquiry.id ? { ...e, status: nextStatus } : e));
      notify(`Enquiry marked ${enquiryStatusLabel(nextStatus)}.`, 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not update enquiry status.'), 'error');
    } finally {
      setStatusBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteEnquiry(pendingDelete.id);
      setEnquiries(prev => prev.filter(e => e.id !== pendingDelete.id));
      if (selectedId === pendingDelete.id) setSelectedId(null);
      setPendingDelete(null);
      notify('Enquiry deleted.', 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not delete enquiry.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleConvert = (enquiry: Enquiry) => {
    const info = parseEnquiryMessage(enquiry.message);
    const matchedFn = functions.find(f =>
      (info.functionName && f.functions.toLowerCase() === info.functionName.toLowerCase())
      || (enquiry.service && f.functions.toLowerCase() === enquiry.service.toLowerCase()),
    );
    const matchedHallIds = (info.spaces || [])
      .map(name => halls.find(h => h.hall.toLowerCase().includes(name.toLowerCase()))?.id)
      .filter((id): id is number => id !== undefined)
      .map(String);

    onConvertToBooking({
      fullName: enquiry.name === 'Unnamed visitor' ? '' : enquiry.name,
      mobile: enquiry.mobile,
      email: enquiry.email,
      address: info.address || '',
      fromDate: info.preferredDate && /^\d{4}-\d{2}-\d{2}$/.test(info.preferredDate) ? info.preferredDate : undefined,
      toDate: info.endDate && /^\d{4}-\d{2}-\d{2}$/.test(info.endDate) ? info.endDate : undefined,
      functionId: matchedFn ? String(matchedFn.id) : '',
      hallIds: matchedHallIds,
    });
  };

  const tabs: Array<{ id: BucketFilter; label: string; count: number }> = [
    { id: 'new', label: 'New', count: counts.new },
    { id: 'followup', label: 'Follow-up', count: counts.followup },
    { id: 'closed', label: 'Closed', count: counts.closed },
    { id: 'all', label: 'All', count: counts.all },
  ];

  return (
    <div className={styles.page}>
      <header className={styles.pageHeaderRow}>
        <div>
          <h1 className={styles.pageHeading}>Enquiries</h1>
          <p className={styles.pageSubheading}>Review website enquiries and convert them into bookings.</p>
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

      <section className={styles.enquiryToolbar} aria-label="Search and filter enquiries">
        <div className={styles.filterSearch}>
          <Search size={16} className={styles.searchIcon} aria-hidden="true" />
          <input
            className={styles.searchInput}
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search enquiries"
            aria-label="Search enquiries"
          />
          {search && (
            <button type="button" className={styles.searchClear} onClick={() => setSearch('')} aria-label="Clear search">
              <X size={15} />
            </button>
          )}
        </div>

        <div className={styles.enquiryTabs} role="tablist" aria-label="Enquiry status filter">
          {tabs.map(tab => {
            const active = bucket === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={clsx(styles.enquiryTab, active && styles.enquiryTabActive)}
                onClick={() => setBucket(tab.id)}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>
      </section>

      {loading ? (
        <section className={styles.card}><LoadingState variant="split" label="Loading enquiries…" /></section>
      ) : error && enquiries.length === 0 ? (
        <section className={styles.card}>
          <EmptyState
            icon={<AlertTriangle size={24} />}
            title="Could not load enquiries"
            message={error}
            action={
              <button type="button" className={styles.btnPrimary} onClick={() => void load(true)}>
                <RefreshCw size={15} aria-hidden="true" /> Try again
              </button>
            }
          />
        </section>
      ) : (
        <div className={styles.enquirySplit}>
          {/* Left column: scrollable enquiry list */}
          <section className={clsx(styles.card, styles.enquiryListCard)} aria-label="Enquiries list">
            <header className={styles.enquiryListHead}>
              <strong>{filtered.length} {filtered.length === 1 ? 'Enquiry' : 'Enquiries'}</strong>
              <select
                className={styles.enquirySort}
                value={sortOrder}
                onChange={e => setSortOrder(e.target.value as 'latest' | 'oldest')}
                aria-label="Sort enquiries"
              >
                <option value="latest">Sort: Latest</option>
                <option value="oldest">Sort: Oldest</option>
              </select>
            </header>

            {filtered.length === 0 ? (
              <div className={styles.enquiryEmptyList}>
                <MessageSquare size={22} aria-hidden="true" />
                <p>No enquiries in this view.</p>
              </div>
            ) : (
              <ul className={styles.enquiryList}>
                {filtered.map(item => {
                  const active = activeEnquiry?.id === item.id;
                  const tone = enquiryStatusTone(item.status);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={clsx(styles.enquiryListItem, active && styles.enquiryListItemActive)}
                        onClick={() => setSelectedId(item.id)}
                      >
                        <span className={styles.enquiryAvatar} aria-hidden="true">{initials(item.name)}</span>
                        <span className={styles.enquiryListCopy}>
                          <span className={styles.enquiryListTop}>
                            <strong>{item.name}</strong>
                            <small>{relativeDateLabel(item.created_at)}</small>
                          </span>
                          <span className={styles.enquiryListSnippet}>{item.message || item.service || 'Website enquiry'}</span>
                          <span className={clsx(styles.enquiryMiniBadge, styles['enquiryBadge_' + tone])}>
                            {enquiryStatusLabel(item.status)}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Right column: detail pane */}
          <section className={clsx(styles.card, styles.enquiryDetailCard)} aria-label="Selected enquiry details">
            {!activeEnquiry ? (
              <EmptyState
                icon={<MessageSquare size={24} />}
                title="Select an enquiry"
                message="Pick an enquiry on the left to review the message and convert it to a booking."
              />
            ) : (
              <>
                <header className={styles.enquiryDetailHead}>
                  <span className={styles.enquiryDetailAvatar} aria-hidden="true">{initials(activeEnquiry.name)}</span>
                  <div className={styles.enquiryDetailIdentity}>
                    <h2>{activeEnquiry.name}</h2>
                    <div className={styles.enquiryContactLine}>
                      {activeEnquiry.mobile && (
                        <a href={telHref(activeEnquiry.mobile)}>
                          <Phone size={13} aria-hidden="true" /> {activeEnquiry.mobile}
                        </a>
                      )}
                      {activeEnquiry.email && (
                        <a href={'mailto:' + activeEnquiry.email}>
                          <Mail size={13} aria-hidden="true" /> {activeEnquiry.email}
                        </a>
                      )}
                    </div>
                  </div>
                  <div className={styles.statusCell}>
                    <select
                      className={clsx(styles.statusSelect, styles['status_' + enquiryStatusTone(activeEnquiry.status)])}
                      value={canonicalEnquiryStatus(activeEnquiry.status)}
                      onChange={e => void handleStatusChange(e.target.value)}
                      disabled={statusBusy}
                      aria-label="Update enquiry status"
                    >
                      {ENQUIRY_STATUSES.map(st => (
                        <option key={st} value={st}>{enquiryStatusLabel(st)} ({st})</option>
                      ))}
                    </select>
                    {statusBusy && <Spinner size={14} />}
                  </div>
                </header>

                <div className={styles.enquiryMessageBubble}>
                  <p>{activeEnquiry.message || activeEnquiry.service || 'No message body provided.'}</p>
                  <small>{relativeDateLabel(activeEnquiry.created_at)}</small>
                </div>

                {(parsed.functionName || parsed.preferredDate || parsed.guests || matchedHall) && (
                  <div className={styles.enquiryPreviewBox}>
                    {matchedHall && (
                      <img
                        src={crmHallThumb(matchedHall.hall, hallCover(matchedHall, ''))}
                        alt={matchedHall.hall}
                        className={styles.enquiryPreviewImg}
                      />
                    )}
                    <div className={styles.enquiryPreviewCopy}>
                      <h3>{matchedHall?.hall || activeEnquiry.service || 'Requested space'}</h3>
                      <ul>
                        {(parsed.functionName || activeEnquiry.service) && (
                          <li><Sparkles size={14} aria-hidden="true" /> {parsed.functionName || activeEnquiry.service}</li>
                        )}
                        {parsed.preferredDate && (
                          <li><CalendarPlus size={14} aria-hidden="true" /> Preferred: {parsed.preferredDate}{parsed.endDate ? ` – ${parsed.endDate}` : ''}</li>
                        )}
                        {parsed.guests && (
                          <li><Users size={14} aria-hidden="true" /> Approx. {parsed.guests} guests</li>
                        )}
                        {parsed.spaces?.length ? (
                          <li><MessageSquare size={14} aria-hidden="true" /> {parsed.spaces.join(', ')}</li>
                        ) : null}
                      </ul>
                    </div>
                  </div>
                )}

                <footer className={styles.enquiryActions}>
                  {activeEnquiry.mobile && (
                    <a className={styles.btnSoft} href={telHref(activeEnquiry.mobile)}>
                      <Phone size={15} aria-hidden="true" /> Call
                    </a>
                  )}
                  {activeEnquiry.mobile && (
                    <a
                      className={styles.btnSoft}
                      href={whatsappHref(activeEnquiry.mobile, `Hello ${activeEnquiry.name}, thank you for contacting Aarambika Convention Hall.`)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle size={15} aria-hidden="true" /> WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    className={clsx(styles.btnGhostSm, styles.btnDeactivate)}
                    onClick={() => setPendingDelete(activeEnquiry)}
                    title="Delete enquiry"
                    aria-label="Delete enquiry"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.btnPrimary}
                    onClick={() => handleConvert(activeEnquiry)}
                  >
                    <CalendarPlus size={16} aria-hidden="true" /> Convert to booking
                  </button>
                </footer>
              </>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this enquiry?"
        message={`This removes the enquiry from ${pendingDelete?.name || 'this visitor'} permanently.`}
        confirmLabel="Delete enquiry"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
      />
    </div>
  );
}
