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
import { useCrmAuth } from './crmAuth';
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
import { ConfirmDialog, EmptyState, LoadingState, Spinner, tw, useToast, type Tone } from './crmUi';
import type { BookingPrefill } from './CrmBookings';

type BucketFilter = 'new' | 'followup' | 'closed' | 'all';

const STATUS_PILL_TONES: Record<Tone, string> = {
  success: 'bg-crm-booked text-white',
  warning: 'bg-[#f3dfa0] text-[#5c4310]',
  danger: 'bg-crm-terracotta text-white',
  info: 'bg-crm-finish text-white',
  neutral: 'bg-[#e4ded1] text-[#46433b]',
};

const MINI_BADGE_TONES: Record<Tone, string> = {
  success: 'bg-[#e5f1e7] text-[#225a37]',
  warning: 'bg-[#f3e6ca] text-[#705018]',
  danger: 'bg-[#f8e3dc] text-[#9c402c]',
  info: 'bg-[#e3ebe7] text-[#36564a]',
  neutral: 'bg-[#eeeadf] text-[#5b574f]',
};

export default function CrmEnquiries({
  onConvertToBooking,
}: {
  onConvertToBooking: (prefill: BookingPrefill) => void;
}) {
  const { notify } = useToast();
  const { isAdmin, hasEmail, hasWhatsApp } = useCrmAuth();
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
      return [
        e.name,
        e.mobile,
        e.email,
        e.service,
        e.from,
        e.message,
        String(e.raw.utm_source || ''),
        String(e.raw.utm_medium || ''),
        String(e.raw.utm_campaign || ''),
      ].join(' ').toLowerCase().includes(q);
    });
    if (sortOrder === 'oldest') return [...list].reverse();
    return list;
  }, [enquiries, bucket, search, sortOrder]);

  const activeEnquiry = useMemo(
    () => filtered.find(e => e.id === selectedId) || filtered[0] || null,
    [filtered, selectedId],
  );

  const parsed = useMemo(() => parseEnquiryMessage(activeEnquiry?.message || ''), [activeEnquiry]);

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
      noOfPeople: info.guests || '',
    });
  };

  const tabs: Array<{ id: BucketFilter; label: string; count: number }> = [
    { id: 'new', label: 'New', count: counts.new },
    { id: 'followup', label: 'Follow-up', count: counts.followup },
    { id: 'closed', label: 'Closed', count: counts.closed },
    { id: 'all', label: 'All', count: counts.all },
  ];

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Enquiries</h1>
          <p className={tw.pageSubheading}>Review website enquiries and convert them into bookings.</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <button type="button" className={tw.btnSoftSm} onClick={() => void load(false)} disabled={refreshing || loading}>
            {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />}
            Refresh
          </button>
        </div>
      </header>

      <section className={tw.filterBar} aria-label="Search and filter enquiries">
        <div className={tw.searchWrap}>
          <Search size={16} className={tw.searchIcon} aria-hidden="true" />
          <input
            className={tw.searchInput}
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search enquiries"
            aria-label="Search enquiries"
          />
          {search && (
            <button type="button" className={tw.searchClear} onClick={() => setSearch('')} aria-label="Clear search">
              <X size={15} />
            </button>
          )}
        </div>

        <div className={tw.tabRow} role="tablist" aria-label="Enquiry status filter">
          {tabs.map(tab => {
            const active = bucket === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={clsx(tw.tabBtn, active ? tw.tabBtnActive : tw.tabBtnInactive)}
                onClick={() => setBucket(tab.id)}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>
      </section>

      {loading ? (
        <section className={tw.card}><LoadingState variant="split" label="Loading enquiries…" /></section>
      ) : error && enquiries.length === 0 ? (
        <section className={tw.card}>
          <EmptyState
            icon={<AlertTriangle size={24} />}
            title="Could not load enquiries"
            message={error}
            action={
              <button type="button" className={tw.btnPrimary} onClick={() => void load(true)}>
                <RefreshCw size={15} aria-hidden="true" /> Try again
              </button>
            }
          />
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
          <section className={clsx(tw.card, 'flex flex-col overflow-hidden p-0')} aria-label="Enquiries list">
            <header className="flex items-center justify-between border-b border-crm-line bg-crm-tint px-4 py-3">
              <strong className="text-[13px] font-bold text-crm-forest-deep">{filtered.length} {filtered.length === 1 ? 'Enquiry' : 'Enquiries'}</strong>
              <select
                className="bg-transparent font-crm-sans text-xs font-semibold text-crm-ink-soft focus:outline-none"
                value={sortOrder}
                onChange={e => setSortOrder(e.target.value as 'latest' | 'oldest')}
                aria-label="Sort enquiries"
              >
                <option value="latest">Sort: Latest</option>
                <option value="oldest">Sort: Oldest</option>
              </select>
            </header>

            {filtered.length === 0 ? (
              <div className="flex flex-col items-center gap-2 p-10 text-center text-crm-muted">
                <MessageSquare size={22} aria-hidden="true" />
                <p className="m-0 text-[13px]">No enquiries in this view.</p>
              </div>
            ) : (
              <ul className="m-0 flex max-h-[540px] list-none flex-col divide-y divide-[#f0ebe2] overflow-y-auto p-0">
                {filtered.map(item => {
                  const active = activeEnquiry?.id === item.id;
                  const tone = enquiryStatusTone(item.status);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={clsx(
                          'flex w-full items-start gap-3 px-4 py-3 text-left transition',
                          active ? 'bg-[#fbf4e2]' : 'hover:bg-[#fbf8f1]',
                        )}
                        onClick={() => setSelectedId(item.id)}
                      >
                        <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-[#efe6d4] text-[11.5px] font-bold text-crm-forest-deep" aria-hidden="true">
                          {initials(item.name)}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="flex items-center justify-between gap-2">
                            <strong className="truncate text-[13px] font-bold text-crm-forest-deep">{item.name}</strong>
                            <small className="flex-none text-[11px] text-crm-muted">{relativeDateLabel(item.created_at)}</small>
                          </span>
                          <span className="line-clamp-2 text-xs text-crm-ink-soft">{item.message || item.service || 'Website enquiry'}</span>
                          <span className={clsx('w-fit rounded-full px-2 py-0.5 text-[10.5px] font-bold', MINI_BADGE_TONES[tone])}>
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

          <section className={clsx(tw.card, 'flex flex-col gap-4')} aria-label="Selected enquiry details">
            {!activeEnquiry ? (
              <EmptyState
                icon={<MessageSquare size={24} />}
                title="Select an enquiry"
                message="Pick an enquiry on the left to review the message and convert it to a booking."
              />
            ) : (
              <>
                <header className="flex flex-wrap items-center gap-3.5 border-b border-crm-line pb-4">
                  <span className="grid h-12 w-12 flex-none place-items-center rounded-full bg-[#efe6d4] text-sm font-bold text-crm-forest-deep" aria-hidden="true">
                    {initials(activeEnquiry.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="m-0 font-crm-serif text-[1.55rem] font-bold text-crm-forest-deep">{activeEnquiry.name}</h2>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-crm-ink-soft">
                      {hasWhatsApp && activeEnquiry.mobile && (
                        <a href={telHref(activeEnquiry.mobile)} className="inline-flex items-center gap-1 hover:text-crm-forest-deep">
                          <Phone size={13} aria-hidden="true" /> {activeEnquiry.mobile}
                        </a>
                      )}
                      {hasEmail && activeEnquiry.email && (
                        <a href={'mailto:' + activeEnquiry.email} className="inline-flex items-center gap-1 hover:text-crm-forest-deep">
                          <Mail size={13} aria-hidden="true" /> {activeEnquiry.email}
                        </a>
                      )}
                      {activeEnquiry.from && (
                        <span className={tw.softPill}>Source: {activeEnquiry.from}</span>
                      )}
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1.5">
                    {isAdmin ? (
                      <select
                        className={clsx('crm-status-select h-[30px] cursor-pointer rounded-full pl-3 font-crm-sans text-[11.5px] font-bold', STATUS_PILL_TONES[enquiryStatusTone(activeEnquiry.status)])}
                        value={canonicalEnquiryStatus(activeEnquiry.status)}
                        onChange={e => void handleStatusChange(e.target.value)}
                        disabled={statusBusy}
                        aria-label="Update enquiry status"
                      >
                        {ENQUIRY_STATUSES.map(st => (
                          <option key={st} value={st}>{enquiryStatusLabel(st)} ({st})</option>
                        ))}
                      </select>
                    ) : (
                      <span className={clsx('inline-flex h-[30px] items-center rounded-full px-3 text-[11.5px] font-bold', STATUS_PILL_TONES[enquiryStatusTone(activeEnquiry.status)])}>
                        {enquiryStatusLabel(activeEnquiry.status)}
                      </span>
                    )}
                    {statusBusy && <Spinner size={14} />}
                  </div>
                </header>

                <div className="flex items-start justify-between gap-4 rounded-xl bg-crm-tint px-4 py-3.5 text-[13.5px] leading-relaxed text-crm-ink">
                  <p className="m-0 whitespace-pre-line">{activeEnquiry.message || activeEnquiry.service || 'No message body provided.'}</p>
                  <small className="flex-none text-[11px] text-crm-muted">{relativeDateLabel(activeEnquiry.created_at)}</small>
                </div>

                {(Boolean(activeEnquiry.raw.utm_source) || Boolean(activeEnquiry.raw.utm_medium) || Boolean(activeEnquiry.raw.utm_campaign)) && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-crm-line bg-crm-surface px-3.5 py-2.5 text-xs">
                    <span className="font-bold text-crm-muted">Attribution:</span>
                    {Boolean(activeEnquiry.raw.utm_source) && (
                      <span className={tw.softPill}>Source: {String(activeEnquiry.raw.utm_source)}</span>
                    )}
                    {Boolean(activeEnquiry.raw.utm_medium) && (
                      <span className={tw.softPill}>Medium: {String(activeEnquiry.raw.utm_medium)}</span>
                    )}
                    {Boolean(activeEnquiry.raw.utm_campaign) && (
                      <span className={tw.softPill}>Campaign: {String(activeEnquiry.raw.utm_campaign)}</span>
                    )}
                  </div>
                )}

                {(parsed.functionName || parsed.preferredDate || parsed.guests || matchedHall) && (
                  <div className="grid grid-cols-1 items-center gap-4 rounded-xl border border-crm-line bg-crm-surface p-3.5 sm:grid-cols-[180px_minmax(0,1fr)]">
                    {matchedHall && (
                      <img
                        src={crmHallThumb(matchedHall.hall, hallCover(matchedHall, ''))}
                        alt={matchedHall.hall}
                        className="h-[116px] w-full rounded-lg bg-crm-bg object-contain p-1.5"
                      />
                    )}
                    <div>
                      <h3 className="m-0 font-crm-serif text-[1.35rem] font-bold text-crm-forest-deep">{matchedHall?.hall || activeEnquiry.service || 'Requested space'}</h3>
                      <ul className="mt-2 flex list-none flex-col gap-1.5 p-0 text-[12.5px] text-crm-ink-soft">
                        {(parsed.functionName || activeEnquiry.service) && (
                          <li className="inline-flex items-center gap-2"><Sparkles size={14} className="text-crm-gold-ink" aria-hidden="true" /> {parsed.functionName || activeEnquiry.service}</li>
                        )}
                        {parsed.preferredDate && (
                          <li className="inline-flex items-center gap-2"><CalendarPlus size={14} className="text-crm-gold-ink" aria-hidden="true" /> Preferred: {parsed.preferredDate}{parsed.endDate ? ` – ${parsed.endDate}` : ''}</li>
                        )}
                        {parsed.guests && (
                          <li className="inline-flex items-center gap-2"><Users size={14} className="text-crm-gold-ink" aria-hidden="true" /> Approx. {parsed.guests} guests</li>
                        )}
                        {parsed.spaces?.length ? (
                          <li className="inline-flex items-center gap-2"><MessageSquare size={14} className="text-crm-gold-ink" aria-hidden="true" /> {parsed.spaces.join(', ')}</li>
                        ) : null}
                      </ul>
                    </div>
                  </div>
                )}

                <footer className="mt-auto flex flex-wrap items-center gap-2 border-t border-crm-line pt-4">
                  {hasWhatsApp && activeEnquiry.mobile && (
                    <a className={tw.btnSoft} href={telHref(activeEnquiry.mobile)}>
                      <Phone size={15} aria-hidden="true" /> Call
                    </a>
                  )}
                  {hasWhatsApp && activeEnquiry.mobile && (
                    <a
                      className={tw.btnSoft}
                      href={whatsappHref(activeEnquiry.mobile, `Hello ${activeEnquiry.name}, thank you for contacting Aarambika Convention Hall.`)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle size={15} aria-hidden="true" /> WhatsApp
                    </a>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      className={clsx(tw.squareBtn, tw.squareBtnDanger, 'h-[38px] w-[38px]')}
                      onClick={() => setPendingDelete(activeEnquiry)}
                      title="Delete enquiry"
                      aria-label="Delete enquiry"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    className={clsx(tw.btnPrimary, 'w-full sm:ml-auto sm:w-auto')}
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
