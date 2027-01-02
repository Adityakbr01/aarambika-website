import { useEffect, useMemo, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  CalendarDays,
  CalendarOff,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { PaginationMeta } from '../../lib/api';
import {
  createHoliday,
  deleteHoliday,
  getHolidaysPage,
  updateHoliday,
  type HolidayRecord,
} from './crmMarketingApi';
import { useCrmAuth } from './crmAuth';
import { errorMessage, formatDate, todayISO } from './crmUtils';
import {
  Badge,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  Modal,
  Pagination,
  Spinner,
  tw,
  useDebouncedValue,
  useToast,
} from './crmUi';

const EMPTY_PAGE: PaginationMeta = { currentPage: 1, lastPage: 1, perPage: 12, total: 0, from: null, to: null };

function dayOfWeek(dateISO: string): string {
  const date = new Date(dateISO.slice(0, 10) + 'T00:00:00Z');
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', { weekday: 'long', timeZone: 'UTC' }).format(date);
}

function periodOf(dateISO: string, today: string): 'today' | 'upcoming' | 'past' {
  if (dateISO === today) return 'today';
  return dateISO > today ? 'upcoming' : 'past';
}

export default function CrmHolidays() {
  const { notify } = useToast();
  const { isAdmin } = useCrmAuth();
  const today = useMemo(() => todayISO(), []);
  const [items, setItems] = useState<HolidayRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(EMPTY_PAGE);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 350);
  const [periodFilter, setPeriodFilter] = useState<'all' | 'upcoming' | 'past'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [modal, setModal] = useState<{ mode: 'new' } | { mode: 'edit'; item: HolidayRecord } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<HolidayRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let alive = true;
    getHolidaysPage({ page, search: debouncedSearch, perPage: 12 })
      .then(res => {
        if (!alive) return;
        setItems(res.items);
        setPagination(res.pagination);
        setError('');
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load holidays right now.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, debouncedSearch, refreshTick]);

  const reload = () => { setLoading(true); setRefreshTick(t => t + 1); };

  const visible = useMemo(() => {
    if (periodFilter === 'all') return items;
    return items.filter(item => {
      const p = periodOf(item.holiday_date, today);
      return periodFilter === 'upcoming' ? p === 'upcoming' || p === 'today' : p === 'past';
    });
  }, [items, periodFilter, today]);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteHoliday(pendingDelete.id);
      setPendingDelete(null);
      notify('Holiday removed.', 'success');
      reload();
    } catch (err) {
      notify(errorMessage(err, 'Could not delete holiday.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Holidays</h1>
          <p className={tw.pageSubheading}>Configure blackout dates where Email and WhatsApp campaigns pause automatically.</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <button type="button" className={tw.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
          <button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
            <Plus size={15} aria-hidden="true" /> Add holiday
          </button>
        </div>
      </header>

      <section className={tw.filterBar} aria-label="Filter holidays">
        <div className={tw.searchWrap}>
          <Search size={16} className={tw.searchIcon} aria-hidden="true" />
          <input
            className={tw.searchInput}
            type="search"
            value={searchInput}
            onChange={e => { setSearchInput(e.target.value); setPage(1); }}
            placeholder="Search holiday date or name"
            aria-label="Search holidays"
          />
          {searchInput && (
            <button type="button" className={tw.searchClear} onClick={() => { setSearchInput(''); setPage(1); }} aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </div>
        <div className={tw.tabRow} role="group" aria-label="Filter by timeframe">
          {([
            { id: 'all', label: 'All' },
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'past', label: 'Past' },
          ] as const).map(opt => (
            <button
              key={opt.id}
              type="button"
              className={clsx(tw.tabBtn, periodFilter === opt.id ? tw.tabBtnActive : tw.tabBtnInactive)}
              onClick={() => setPeriodFilter(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      <section className={tw.tableCard}>
        {loading ? (
          <LoadingState label="Loading holidays…" />
        ) : error && items.length === 0 ? (
          <EmptyState icon={<AlertTriangle size={24} />} title="Could not load holidays" message={error} action={<button type="button" className={tw.btnPrimary} onClick={reload}>Retry</button>} />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<CalendarOff size={24} />}
            title="No holidays found"
            message={debouncedSearch || periodFilter !== 'all' ? 'Try changing your search or timeframe filter.' : 'Add blackout dates to skip automated marketing sends.'}
            action={<button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}><Plus size={15} aria-hidden="true" /> Add holiday</button>}
          />
        ) : (
          <div className={tw.tableWrap} tabIndex={0} role="region" aria-label="Holiday calendar">
            <table className={clsx(tw.table, 'crm-stack-table')}>
              <thead>
                <tr>
                  <th className={tw.th}>Date</th>
                  <th className={tw.th}>Day</th>
                  <th className={tw.th}>Occasion</th>
                  <th className={tw.th}>Timing</th>
                  <th className={clsx(tw.th, tw.thRight)}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(item => {
                  const period = periodOf(item.holiday_date, today);
                  return (
                    <tr key={item.id} className="last:[&>td]:border-b-0">
                      <td data-label="Date" className={tw.td}>
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-[#faf3e4] text-crm-gold-ink" aria-hidden="true">
                            <CalendarDays size={15} />
                          </span>
                          <strong className="font-bold text-crm-forest-deep">{formatDate(item.holiday_date)}</strong>
                        </div>
                      </td>
                      <td data-label="Day" className={tw.td}>{dayOfWeek(item.holiday_date)}</td>
                      <td data-label="Occasion" className={tw.td}>{item.holiday_name || 'Official holiday'}</td>
                      <td data-label="Timing" className={tw.td}>
                        <Badge tone={period === 'today' ? 'warning' : period === 'upcoming' ? 'success' : 'neutral'}>
                          {period === 'today' ? 'Today' : period === 'upcoming' ? 'Upcoming' : 'Past'}
                        </Badge>
                      </td>
                      <td className={clsx(tw.td, tw.thRight)}>
                        <div className={tw.rowActions}>
                          <button type="button" className={tw.squareBtn} onClick={() => setModal({ mode: 'edit', item })} aria-label="Edit holiday"><Pencil size={14} /></button>
                          {isAdmin && (
                            <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger)} onClick={() => setPendingDelete(item)} aria-label="Delete holiday"><Trash2 size={14} /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {pagination.total > 0 && (
        <Pagination page={pagination.currentPage} lastPage={pagination.lastPage} total={pagination.total} from={pagination.from} to={pagination.to} onChange={p => { setLoading(true); setPage(p); }} />
      )}

      {modal && (
        <HolidayFormModal
          initial={modal.mode === 'edit' ? modal.item : undefined}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); reload(); }}
        />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this holiday?"
        message={`Remove ${pendingDelete ? formatDate(pendingDelete.holiday_date) : ''} from the blackout calendar?`}
        confirmLabel="Delete holiday"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
      />
    </div>
  );
}

function HolidayFormModal({
  initial,
  onClose,
  onSaved,
}: {
  initial?: HolidayRecord;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = Boolean(initial);
  const { notify } = useToast();
  const [date, setDate] = useState(initial?.holiday_date || todayISO());
  const [name, setName] = useState(initial?.holiday_name || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    if (!date) { setError('Select a holiday date.'); return; }
    setError('');
    setSaving(true);
    try {
      if (isEdit && initial) await updateHoliday(initial.id, { holiday_date: date, holiday_name: name });
      else await createHoliday({ holiday_date: date, holiday_name: name });
      notify(isEdit ? 'Holiday updated.' : 'Holiday added.', 'success');
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Could not save holiday.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={isEdit ? 'Edit holiday' : 'Add holiday'} eyebrow="Marketing" size="sm" onClose={() => { if (!saving) onClose(); }}>
      <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
        <div className={tw.modalBody}>
          {error && <div className={tw.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}
          <label className={tw.field}>
            <span className={tw.fieldLabel}>Holiday date <em className="not-italic text-crm-terracotta">*</em></span>
            <input type="date" className={tw.input} value={date} onChange={e => setDate(e.target.value)} />
          </label>
          <label className={tw.field}>
            <span className={tw.fieldLabel}>Occasion / name <small className="font-medium text-crm-soft">Optional</small></span>
            <input className={tw.input} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Republic Day" />
          </label>
        </div>
        <div className={tw.modalFooter}>
          <div className={tw.modalFootActions}>
            <button type="button" className={tw.btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className={tw.btnPrimary} disabled={saving}>
              {saving && <Spinner size={15} />}
              {saving ? 'Saving…' : isEdit ? 'Update holiday' : 'Add holiday'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
