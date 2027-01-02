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
import { activeStatusTone, errorMessage, formatDate } from './crmUtils';
import { Badge, ConfirmDialog, EmptyState, LoadingState, Modal, Pagination, Spinner, useToast } from './crmUi';
import styles from './Crm.module.css';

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
    <span className={styles.starRow} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map(n => (
        <Star key={n} size={13} className={n <= value ? styles.starFilled : styles.starEmpty} aria-hidden="true" />
      ))}
    </span>
  );
}

export default function CrmTestimonials() {
  const { notify } = useToast();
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
      .catch(err => {
        if (alive) setError(errorMessage(err, 'Could not load testimonials right now.'));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, [page, query, statusFilter, refreshTick]);

  const reload = () => {
    setLoading(true);
    setRefreshTick(t => t + 1);
  };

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
    <div className={styles.page}>
      <header className={styles.pageHeaderRow}>
        <div>
          <h1 className={styles.pageHeading}>Testimonials</h1>
          <p className={styles.pageSubheading}>Curate verified guest reviews, ratings and target pages.</p>
        </div>
        <div className={styles.pageHeaderControls}>
          <button type="button" className={styles.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
          <button type="button" className={styles.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
            <Plus size={15} aria-hidden="true" /> Add testimonial
          </button>
        </div>
      </header>

      <section className={styles.bookingFilterBar}>
        <form
          className={styles.filterSearch}
          onSubmit={e => { e.preventDefault(); setLoading(true); setPage(1); setQuery(searchInput.trim()); }}
        >
          <Search size={16} className={styles.searchIcon} aria-hidden="true" />
          <input
            className={styles.searchInput}
            type="search"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            placeholder="Search reviews or guests"
            aria-label="Search testimonials"
          />
          {searchInput && (
            <button
              type="button"
              className={styles.searchClear}
              onClick={() => { setSearchInput(''); setLoading(true); setPage(1); setQuery(''); }}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </form>
        <div className={styles.enquiryTabs} role="group" aria-label="Filter by status">
          {[
            { value: '', label: 'All' },
            { value: 'Active', label: 'Active' },
            { value: 'Inactive', label: 'Inactive' },
          ].map(opt => (
            <button
              key={opt.label}
              type="button"
              className={clsx(styles.enquiryTab, statusFilter === opt.value && styles.enquiryTabActive)}
              onClick={() => { setLoading(true); setPage(1); setStatusFilter(opt.value); }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      <section className={clsx(styles.card, styles.tableCard)}>
        {loading ? (
          <LoadingState label="Loading testimonials…" />
        ) : error && items.length === 0 ? (
          <EmptyState
            icon={<AlertTriangle size={24} />}
            title="Could not load testimonials"
            message={error}
            action={<button type="button" className={styles.btnPrimary} onClick={reload}>Retry</button>}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Quote size={24} />}
            title="No testimonials yet"
            message="Record guest reviews and assign them to pages like Home."
            action={
              <button type="button" className={styles.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
                <Plus size={15} aria-hidden="true" /> Add testimonial
              </button>
            }
          />
        ) : (
          <div className={styles.tableScroll} tabIndex={0} role="region" aria-label="Testimonials">
            <table className={clsx(styles.table, styles.bookingTable)}>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Page</th>
                  <th>Rating</th>
                  <th>Review</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th className={styles.thRight}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => {
                  const isActive = item.testimonial_status.toLowerCase() === 'active';
                  return (
                    <tr key={item.id}>
                      <td data-label="Client"><strong>{item.testimonial_client_name}</strong></td>
                      <td data-label="Page"><span className={styles.softPill}>{item.testimonial_for || '—'}</span></td>
                      <td data-label="Rating"><Stars value={item.testimonial_rating} /></td>
                      <td data-label="Review"><span className={styles.cmsSnippet}>{item.testimonial_description}</span></td>
                      <td data-label="Date">{formatDate(item.created_at)}</td>
                      <td data-label="Status">
                        <button
                          type="button"
                          className={styles.statusToggleBtn}
                          onClick={() => void toggleStatus(item)}
                          disabled={busyId === item.id}
                          title="Click to toggle status"
                        >
                          <Badge tone={activeStatusTone(item.testimonial_status)}>{isActive ? 'Active' : 'Inactive'}</Badge>
                        </button>
                      </td>
                      <td className={styles.thRight}>
                        <div className={styles.eventRowActions}>
                          <button type="button" className={styles.eventSquareBtn} onClick={() => setViewing(item)} aria-label="View review">
                            <Eye size={14} />
                          </button>
                          <button type="button" className={styles.eventSquareBtn} onClick={() => setModal({ mode: 'edit', id: item.id })} aria-label="Edit review">
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className={clsx(styles.eventSquareBtn, styles.btnDeactivate)}
                            onClick={() => setPendingDelete(item)}
                            aria-label="Delete review"
                          >
                            <Trash2 size={14} />
                          </button>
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
        <Pagination
          page={pagination.currentPage}
          lastPage={pagination.lastPage}
          total={pagination.total}
          from={pagination.from}
          to={pagination.to}
          onChange={p => { setLoading(true); setPage(p); }}
        />
      )}

      {modal && (
        <TestimonialFormModal
          testimonialId={modal.mode === 'edit' ? modal.id : 'new'}
          pages={pages}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); reload(); }}
        />
      )}

      {viewing && (
        <Modal title={viewing.testimonial_client_name} eyebrow={viewing.testimonial_for || 'Review'} size="sm" onClose={() => setViewing(null)}>
          <div className={styles.modalBody}>
            <Stars value={viewing.testimonial_rating} />
            <p className={styles.cmsExcerpt}>“{viewing.testimonial_description}”</p>
            <small className={styles.mutedText}>Added {formatDate(viewing.created_at)}</small>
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

/* -------------------------------------------------------------------------- */
/* Testimonial Form Modal (with interactive 5-star selector)                   */
/* -------------------------------------------------------------------------- */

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
      .catch(err => {
        if (alive) setError(errorMessage(err, 'Could not load testimonial details.'));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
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
    <Modal
      title={isEdit ? 'Edit testimonial' : 'Add testimonial'}
      eyebrow="Reviews"
      size="md"
      onClose={() => { if (!saving) onClose(); }}
    >
      {loading ? (
        <div className={styles.modalBody}><LoadingState variant="form" label="Loading testimonial…" /></div>
      ) : (
        <form className={styles.catalogForm} onSubmit={handleSubmit} noValidate>
          <div className={styles.modalBody}>
            {error && <div className={styles.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}

            <div className={styles.formGridTwo}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Client name <em>*</em></span>
                <input className={styles.input} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Ananya & Kiran" />
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Target page <em>*</em></span>
                {pages.length > 0 ? (
                  <select className={styles.select} value={pageFor} onChange={e => setPageFor(e.target.value)}>
                    <option value="">Select target page…</option>
                    {pageFor && !pages.some(p => p.url === pageFor) && <option value={pageFor}>{pageFor}</option>}
                    {pages.map(p => <option key={p.url} value={p.url}>{p.name} ({p.url})</option>)}
                  </select>
                ) : (
                  <input className={styles.input} value={pageFor} onChange={e => setPageFor(e.target.value)} placeholder="e.g. home" />
                )}
              </label>
            </div>

            <div className={styles.starPickerCard}>
              <div className={styles.fieldLabelRow}>
                <span className={styles.fieldLabel}>Star rating <em>*</em></span>
                <span className={styles.softPill}>{RATING_LABELS[hover || rating]}</span>
              </div>
              <div className={styles.starPickerRow} role="radiogroup" aria-label="Rating">
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={rating === star}
                    aria-label={`${star} star${star > 1 ? 's' : ''}`}
                    className={styles.starPickerBtn}
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHover(star)}
                    onMouseLeave={() => setHover(0)}
                  >
                    <Star size={26} className={star <= (hover || rating) ? styles.starFilled : styles.starEmpty} />
                  </button>
                ))}
              </div>
            </div>

            <label className={styles.field}>
              <span className={styles.fieldLabelRow}>
                <span className={styles.fieldLabel}>Review description <em>*</em></span>
                <small>{description.length} chars</small>
              </span>
              <textarea className={styles.textarea} rows={4} value={description} onChange={e => setDescription(e.target.value)} placeholder="Write the guest's review…" />
            </label>

            {isEdit && (
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Publication status</span>
                <select className={styles.select} value={status} onChange={e => setStatus(e.target.value)}>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </label>
            )}
          </div>

          <div className={styles.modalFooter}>
            <span className={styles.modalFootNote}>Active reviews appear on their assigned website page.</span>
            <div className={styles.modalFootActions}>
              <button type="button" className={styles.btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
              <button type="submit" className={styles.btnPrimary} disabled={saving}>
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
