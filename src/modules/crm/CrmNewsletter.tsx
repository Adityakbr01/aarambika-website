import { useEffect, useState } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  Check,
  Copy,
  Mail,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { PaginationMeta } from '../../lib/api';
import {
  deleteNewsletter,
  getNewslettersPage,
  type NewsletterRecord,
} from './crmContentApi';
import { useCrmAuth } from './crmAuth';
import { errorMessage, formatDate } from './crmUtils';
import {
  ConfirmDialog,
  EmptyState,
  LoadingState,
  Pagination,
  Spinner,
  tw,
  useDebouncedValue,
  useToast,
} from './crmUi';

const EMPTY_PAGE: PaginationMeta = { currentPage: 1, lastPage: 1, perPage: 10, total: 0, from: null, to: null };

export default function CrmNewsletter() {
  const { notify } = useToast();
  const { isAdmin } = useCrmAuth();
  const [items, setItems] = useState<NewsletterRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(EMPTY_PAGE);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 350);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<NewsletterRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let alive = true;
    getNewslettersPage({ page, search: debouncedSearch, perPage: 10 })
      .then(res => {
        if (!alive) return;
        setItems(res.items);
        setPagination(res.pagination);
        setError('');
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load newsletter subscribers.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, debouncedSearch, refreshTick]);

  const reload = () => { setLoading(true); setRefreshTick(t => t + 1); };

  const copyEmail = async (item: NewsletterRecord) => {
    if (!item.email) return;
    try {
      await navigator.clipboard.writeText(item.email);
      setCopiedId(item.id);
      notify('Email copied to clipboard.', 'success');
      window.setTimeout(() => setCopiedId(prev => prev === item.id ? null : prev), 1800);
    } catch {
      notify('Could not access clipboard.', 'error');
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteNewsletter(pendingDelete.id);
      setPendingDelete(null);
      notify('Subscriber removed.', 'success');
      reload();
    } catch (err) {
      notify(errorMessage(err, 'Could not remove subscriber.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Newsletter</h1>
          <p className={tw.pageSubheading}>Email subscribers opted in via the public website.</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <span className={tw.softPill}>{pagination.total} subscribers</span>
          <button type="button" className={tw.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
        </div>
      </header>

      <section className={tw.filterBar} aria-label="Search subscribers">
        <div className={tw.searchWrap}>
          <Search size={16} className={tw.searchIcon} aria-hidden="true" />
          <input
            className={tw.searchInput}
            type="search"
            value={searchInput}
            onChange={e => { setSearchInput(e.target.value); setPage(1); }}
            placeholder="Search subscriber email"
            aria-label="Search subscriber email"
          />
          {searchInput && (
            <button type="button" className={tw.searchClear} onClick={() => { setSearchInput(''); setPage(1); }} aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </div>
      </section>

      <section className={tw.tableCard}>
        {loading ? (
          <LoadingState label="Loading subscribers…" />
        ) : error && items.length === 0 ? (
          <EmptyState icon={<AlertTriangle size={24} />} title="Could not load subscribers" message={error} action={<button type="button" className={tw.btnPrimary} onClick={reload}>Retry</button>} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Mail size={24} />}
            title="No subscribers found"
            message={debouncedSearch ? 'No subscriber matches your search.' : 'Email signups from the website footer will appear here.'}
          />
        ) : (
          <div className={tw.tableWrap} tabIndex={0} role="region" aria-label="Newsletter subscribers">
            <table className={clsx(tw.table, 'crm-stack-table')}>
              <thead>
                <tr>
                  <th className={tw.th}>Subscriber email</th>
                  <th className={tw.th}>Joined</th>
                  <th className={clsx(tw.th, tw.thRight)}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => (
                  <tr key={item.id} className="last:[&>td]:border-b-0">
                    <td data-label="Email" className={tw.td}>
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-[#faf3e4] text-crm-gold-ink" aria-hidden="true">
                          <Mail size={14} />
                        </span>
                        <strong className="font-semibold text-crm-forest-deep">{item.email}</strong>
                      </div>
                    </td>
                    <td data-label="Joined" className={tw.td}>{formatDate(item.created_at)}</td>
                    <td className={clsx(tw.td, tw.thRight)}>
                      <div className={tw.rowActions}>
                        <button type="button" className={tw.squareBtn} onClick={() => void copyEmail(item)} aria-label={`Copy ${item.email}`} title="Copy email">
                          {copiedId === item.id ? <Check size={14} className="text-crm-booked" /> : <Copy size={14} />}
                        </button>
                        {isAdmin && (
                          <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger)} onClick={() => setPendingDelete(item)} aria-label={`Delete ${item.email}`}>
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {pagination.total > 0 && (
        <Pagination page={pagination.currentPage} lastPage={pagination.lastPage} total={pagination.total} from={pagination.from} to={pagination.to} onChange={p => { setLoading(true); setPage(p); }} />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Remove subscriber?"
        message={`"${pendingDelete?.email || ''}" will be removed from the newsletter list.`}
        confirmLabel="Remove subscriber"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
      />
    </div>
  );
}
