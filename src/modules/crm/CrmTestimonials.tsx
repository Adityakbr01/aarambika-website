import { useEffect, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  Eye,
  Pencil,
  Plus,
  Quote,
  RefreshCw,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { PaginationMeta } from '../../lib/api';
import {
  createTestimonial,
  deleteTestimonial,
  getPageOneList,
  getTestimonial,
  getTestimonialsPage,
  updateTestimonial,
  updateTestimonialStatus,
  type PageOption,
  type TestimonialRecord,
} from './crmApi';
import { useCrmAuth } from './crmAuth';
import { activeStatusTone, errorMessage, formatDate } from './crmUtils';
import { Badge, ConfirmDialog, EmptyState, LoadingState, Modal, Pagination, Spinner, tw, useToast } from './crmUi';

const RATING_LABELS: Record<number, string> = {
  1: '1 · Poor',
  2: '2 · Fair',
  3: '3 · Good',
  4: '4 · Very Good',
  5: '5 · Excellent',
};

const EMPTY_PAGE: PaginationMeta = { currentPage: 1, lastPage: 1, perPage: 10, total: 0, from: null, to: null };

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map(n => (
        <Star key={n} size={13} className={n <= value ? 'fill-[#d19b2e] text-[#d19b2e]' : 'text-[#d8d1c2]'} aria-hidden="true" />
      ))}
    </span>
  );
}

export default function CrmTestimonials() {
  const { notify } = useToast();
  const { isAdmin } = useCrmAuth();
  const [items, setItems] = useState<TestimonialRecord[]>([]);
  const [pages, setPages] = useState<PageOption[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(EMPTY_PAGE);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [modal, setModal] = useState<{ mode: 'new' } | { mode: 'edit'; id: number } | null>(null);
  const [viewing, setViewing] = useState<TestimonialRecord | null>(null);
  const [pendingDelete, setPendingDelete] = useState<TestimonialRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void getPageOneList().then(setPages);
  }, []);

  useEffect(() => {
    let alive = true;
    getTestimonialsPage({ page, search: query, status: statusFilter, perPage: 10 })
      .then(res => {
        if (!alive) return;
        setItems(res.items);
        setPagination(res.pagination);
        setError('');
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load testimonials right now.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, query, statusFilter, refreshTick]);

  const reload = () => { setLoading(true); setRefreshTick(t => t + 1); };

  const toggleStatus = async (item: TestimonialRecord) => {
    if (busyId !== null) return;
    const next = item.testimonial_status.toLowerCase() === 'active' ? 'Inactive' : 'Active';
    setBusyId(item.id);
    try {
      await updateTestimonialStatus(item.id, next);
      setItems(prev => prev.map(row => row.id === item.id ? { ...row, testimonial_status: next } : row));
      notify(`Review by ${item.testimonial_client_name} marked ${next.toLowerCase()}.`, 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not update testimonial status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteTestimonial(pendingDelete.id);
      setPendingDelete(null);
      notify('Testimonial removed.', 'success');
      reload();
    } catch (err) {
      notify(errorMessage(err, 'Could not delete testimonial.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Testimonials</h1>
          <p className={tw.pageSubheading}>Curate verified guest reviews, ratings and target pages.</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <button type="button" className={tw.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
          <button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
            <Plus size={15} aria-hidden="true" /> Add testimonial
          </button>
        </div>
      </header>

      <section className={tw.filterBar}>
        <form className={tw.searchWrap} onSubmit={e => { e.preventDefault(); setLoading(true); setPage(1); setQuery(searchInput.trim()); }}>
          <Search size={16} className={tw.searchIcon} aria-hidden="true" />
          <input className={tw.searchInput} type="search" value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="Search reviews or guests" aria-label="Search testimonials" />
          {searchInput && (
            <button type="button" className={tw.searchClear} onClick={() => { setSearchInput(''); setLoading(true); setPage(1); setQuery(''); }} aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </form>
        <div className={tw.tabRow} role="group" aria-label="Filter by status">
          {[
            { value: '', label: 'All' },
            { value: 'Active', label: 'Active' },
            { value: 'Inactive', label: 'Inactive' },
          ].map(opt => (
            <button key={opt.label} type="button" className={clsx(tw.tabBtn, statusFilter === opt.value ? tw.tabBtnActive : tw.tabBtnInactive)} onClick={() => { setLoading(true); setPage(1); setStatusFilter(opt.value); }}>
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      <section className={tw.tableCard}>
        {loading ? (
          <LoadingState label="Loading testimonials…" />
        ) : error && items.length === 0 ? (
          <EmptyState icon={<AlertTriangle size={24} />} title="Could not load testimonials" message={error} action={<button type="button" className={tw.btnPrimary} onClick={reload}>Retry</button>} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Quote size={24} />}
            title="No testimonials yet"
            message="Record guest reviews and assign them to pages like Home."
            action={<button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}><Plus size={15} aria-hidden="true" /> Add testimonial</button>}
          />
        ) : (
          <div className={tw.tableWrap} tabIndex={0} role="region" aria-label="Testimonials">
            <table className={clsx(tw.table, 'crm-stack-table')}>
              <thead>
                <tr>
                  <th className={tw.th}>Client</th>
                  <th className={tw.th}>Page</th>
                  <th className={tw.th}>Rating</th>
                  <th className={tw.th}>Review</th>
                  <th className={tw.th}>Date</th>
                  <th className={tw.th}>Status</th>
                  <th className={clsx(tw.th, tw.thRight)}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => {
                  const isActive = item.testimonial_status.toLowerCase() === 'active';
                  return (
                    <tr key={item.id} className="last:[&>td]:border-b-0">
                      <td data-label="Client" className={tw.td}><strong className="text-crm-forest-deep">{item.testimonial_client_name}</strong></td>
                      <td data-label="Page" className={tw.td}><span className={tw.softPill}>{item.testimonial_for || '—'}</span></td>
                      <td data-label="Rating" className={tw.td}><Stars value={item.testimonial_rating} /></td>
                      <td data-label="Review" className={tw.td}><span className="line-clamp-2 max-w-[280px] text-[12.5px] text-crm-ink-soft">{item.testimonial_description}</span></td>
                      <td data-label="Date" className={tw.td}>{formatDate(item.created_at)}</td>
                      <td data-label="Status" className={tw.td}>
                        <button type="button" className="cursor-pointer border-0 bg-transparent p-0" onClick={() => void toggleStatus(item)} disabled={busyId === item.id} title="Click to toggle status">
                          <Badge tone={activeStatusTone(item.testimonial_status)}>{isActive ? 'Active' : 'Inactive'}</Badge>
                        </button>
                      </td>
                      <td className={clsx(tw.td, tw.thRight)}>
                        <div className={tw.rowActions}>
                          <button type="button" className={tw.squareBtn} onClick={() => setViewing(item)} aria-label="View review"><Eye size={14} /></button>
                          <button type="button" className={tw.squareBtn} onClick={() => setModal({ mode: 'edit', id: item.id })} aria-label="Edit review"><Pencil size={14} /></button>
                          {isAdmin && (
                            <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger)} onClick={() => setPendingDelete(item)} aria-label="Delete review"><Trash2 size={14} /></button>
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
        <TestimonialFormModal testimonialId={modal.mode === 'edit' ? modal.id : 'new'} pages={pages} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />
      )}

      {viewing && (
        <Modal title={viewing.testimonial_client_name} eyebrow={viewing.testimonial_for || 'Review'} size="sm" onClose={() => setViewing(null)}>
          <div className={tw.modalBody}>
            <Stars value={viewing.testimonial_rating} />
            <p className="m-0 text-sm font-medium leading-relaxed text-crm-ink-soft">“{viewing.testimonial_description}”</p>
            <small className={tw.mutedText}>Added {formatDate(viewing.created_at)}</small>
          </div>
        </Modal>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this testimonial?"
        message={`The review by ${pendingDelete?.testimonial_client_name || 'this guest'} will be removed.`}
        confirmLabel="Delete review"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
      />
    </div>
  );
}

function TestimonialFormModal({
  testimonialId,
  pages,
  onClose,
  onSaved,
}: {
  testimonialId: number | 'new';
  pages: PageOption[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = testimonialId !== 'new';
  const { notify } = useToast();
  const [name, setName] = useState('');
  const [pageFor, setPageFor] = useState('');
  const [description, setDescription] = useState('');
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const [status, setStatus] = useState('Active');
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    let alive = true;
    getTestimonial(testimonialId)
      .then(item => {
        if (!alive) return;
        setName(item.testimonial_client_name);
        setPageFor(item.testimonial_for);
        setDescription(item.testimonial_description);
        setRating(item.testimonial_rating);
        setStatus(item.testimonial_status || 'Active');
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load testimonial details.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [testimonialId, isEdit]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    if (!name.trim() || !pageFor.trim() || !description.trim()) {
      setError('Client name, target page and review description are required.');
      return;
    }
    setError('');
    setSaving(true);
    const payload = {
      testimonial_for: pageFor.trim(),
      testimonial_client_name: name.trim(),
      testimonial_description: description.trim(),
      testimonial_rating: String(rating),
      testimonial_status: status,
    };
    try {
      if (isEdit) await updateTestimonial(testimonialId, payload);
      else await createTestimonial(payload);
      notify(isEdit ? 'Testimonial updated.' : 'Testimonial added.', 'success');
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Could not save testimonial.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={isEdit ? 'Edit testimonial' : 'Add testimonial'} eyebrow="Reviews" size="md" onClose={() => { if (!saving) onClose(); }}>
      {loading ? (
        <div className={tw.modalBody}><LoadingState variant="form" label="Loading testimonial…" /></div>
      ) : (
        <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
          <div className={tw.modalBody}>
            {error && <div className={tw.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}

            <div className={tw.formGridTwo}>
              <label className={tw.field}>
                <span className={tw.fieldLabel}>Client name <em className="not-italic text-crm-terracotta">*</em></span>
                <input className={tw.input} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Ananya & Kiran" />
              </label>

              <label className={tw.field}>
                <span className={tw.fieldLabel}>Target page <em className="not-italic text-crm-terracotta">*</em></span>
                {pages.length > 0 ? (
                  <select className={tw.select} value={pageFor} onChange={e => setPageFor(e.target.value)}>
                    <option value="">Select target page…</option>
                    {pageFor && !pages.some(p => p.url === pageFor) && <option value={pageFor}>{pageFor}</option>}
                    {pages.map(p => <option key={p.url} value={p.url}>{p.name} ({p.url})</option>)}
                  </select>
                ) : (
                  <input className={tw.input} value={pageFor} onChange={e => setPageFor(e.target.value)} placeholder="e.g. home" />
                )}
              </label>
            </div>

            <div className="flex flex-col gap-2.5 rounded-xl border border-crm-line bg-crm-tint p-3.5">
              <div className={tw.fieldLabelRow}>
                <span className={tw.fieldLabel}>Star rating <em className="not-italic text-crm-terracotta">*</em></span>
                <span className={tw.softPill}>{RATING_LABELS[hover || rating]}</span>
              </div>
              <div className="flex gap-1.5" role="radiogroup" aria-label="Rating">
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={rating === star}
                    aria-label={`${star} star${star > 1 ? 's' : ''}`}
                    className="cursor-pointer border-0 bg-transparent p-1 transition hover:scale-110"
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHover(star)}
                    onMouseLeave={() => setHover(0)}
                  >
                    <Star size={26} className={star <= (hover || rating) ? 'fill-[#d19b2e] text-[#d19b2e]' : 'text-[#d8d1c2]'} />
                  </button>
                ))}
              </div>
            </div>

            <label className={tw.field}>
              <span className={tw.fieldLabelRow}>
                <span className={tw.fieldLabel}>Review description <em className="not-italic text-crm-terracotta">*</em></span>
                <small className="font-medium text-crm-soft">{description.length} chars</small>
              </span>
              <textarea className={tw.textarea} rows={4} value={description} onChange={e => setDescription(e.target.value)} placeholder="Write the guest's review…" />
            </label>

            {isEdit && (
              <label className={tw.field}>
                <span className={tw.fieldLabel}>Publication status</span>
                <select className={tw.select} value={status} onChange={e => setStatus(e.target.value)}>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </label>
            )}
          </div>

          <div className={tw.modalFooter}>
            <span className={tw.modalFootNote}>Active reviews appear on their assigned website page.</span>
            <div className={tw.modalFootActions}>
              <button type="button" className={tw.btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
              <button type="submit" className={tw.btnPrimary} disabled={saving}>
                {saving && <Spinner size={15} />}
                {saving ? 'Saving…' : isEdit ? 'Update review' : 'Save testimonial'}
              </button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
