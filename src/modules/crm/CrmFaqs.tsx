import { useEffect, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  Eye,
  HelpCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { PaginationMeta } from '../../lib/api';
import {
  createFaq,
  deleteFaq,
  deleteFaqSub,
  getFaq,
  getFaqsPage,
  getPageTwoList,
  updateFaq,
  updateFaqStatus,
  type FaqGroupRecord,
  type FaqSubRecord,
  type PageOption,
} from './crmApi';
import { activeStatusTone, errorMessage } from './crmUtils';
import { Badge, ConfirmDialog, EmptyState, LoadingState, Modal, Pagination, Spinner, useToast } from './crmUi';
import styles from './Crm.module.css';

const EMPTY_PAGE: PaginationMeta = { currentPage: 1, lastPage: 1, perPage: 10, total: 0, from: null, to: null };

export default function CrmFaqs() {
  const { notify } = useToast();
  const [items, setItems] = useState<FaqGroupRecord[]>([]);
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
  const [viewing, setViewing] = useState<FaqGroupRecord | null>(null);
  const [pendingDelete, setPendingDelete] = useState<FaqGroupRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void getPageTwoList().then(setPages);
  }, []);

  useEffect(() => {
    let alive = true;
    getFaqsPage({ page, search: query, status: statusFilter, perPage: 10 })
      .then(res => {
        if (!alive) return;
        setItems(res.items);
        setPagination(res.pagination);
        setError('');
      })
      .catch(err => {
        if (alive) setError(errorMessage(err, 'Could not load FAQs right now.'));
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

  const toggleStatus = async (group: FaqGroupRecord) => {
    if (busyId !== null) return;
    const next = group.faq_status.toLowerCase() === 'active' ? 'Inactive' : 'Active';
    setBusyId(group.id);
    try {
      await updateFaqStatus(group.id, next);
      setItems(prev => prev.map(row => row.id === group.id ? { ...row, faq_status: next } : row));
      notify(`FAQ topic "${group.faq_for}" marked ${next.toLowerCase()}.`, 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not update FAQ status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteFaq(pendingDelete.id);
      setPendingDelete(null);
      notify('FAQ group removed.', 'success');
      reload();
    } catch (err) {
      notify(errorMessage(err, 'Could not delete FAQ group.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.pageHeaderRow}>
        <div>
          <h1 className={styles.pageHeading}>FAQs</h1>
          <p className={styles.pageSubheading}>Manage grouped questions &amp; answers assigned to website pages.</p>
        </div>
        <div className={styles.pageHeaderControls}>
          <button type="button" className={styles.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
          <button type="button" className={styles.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
            <Plus size={15} aria-hidden="true" /> New FAQ group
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
            placeholder="Search FAQ topics"
            aria-label="Search FAQ topics"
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
          <LoadingState label="Loading FAQs…" />
        ) : error && items.length === 0 ? (
          <EmptyState
            icon={<AlertTriangle size={24} />}
            title="Could not load FAQs"
            message={error}
            action={<button type="button" className={styles.btnPrimary} onClick={reload}>Retry</button>}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<HelpCircle size={24} />}
            title="No FAQ groups yet"
            message="Create a topic group tied to a page slug and add as many Q&As as needed."
            action={
              <button type="button" className={styles.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
                <Plus size={15} aria-hidden="true" /> Create FAQ group
              </button>
            }
          />
        ) : (
          <div className={styles.tableScroll} tabIndex={0} role="region" aria-label="FAQ topics">
            <table className={clsx(styles.table, styles.bookingTable)}>
              <thead>
                <tr>
                  <th>Target page</th>
                  <th>Questions</th>
                  <th>Preview</th>
                  <th>Status</th>
                  <th className={styles.thRight}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(group => {
                  const isActive = group.faq_status.toLowerCase() === 'active';
                  const firstQ = group.subs[0]?.faq_que || '—';
                  return (
                    <tr key={group.id}>
                      <td data-label="Target page"><strong>{group.faq_for || `FAQ #${group.id}`}</strong></td>
                      <td data-label="Questions"><span className={styles.softPill}>{group.subs.length} Q&amp;A</span></td>
                      <td data-label="Preview"><span className={styles.mutedText}>{firstQ}</span></td>
                      <td data-label="Status">
                        <button
                          type="button"
                          className={styles.statusToggleBtn}
                          onClick={() => void toggleStatus(group)}
                          disabled={busyId === group.id}
                          title="Click to toggle status"
                        >
                          <Badge tone={activeStatusTone(group.faq_status)}>{isActive ? 'Active' : 'Inactive'}</Badge>
                        </button>
                      </td>
                      <td className={styles.thRight}>
                        <div className={styles.eventRowActions}>
                          <button type="button" className={styles.eventSquareBtn} onClick={() => setViewing(group)} aria-label="View questions">
                            <Eye size={14} />
                          </button>
                          <button type="button" className={styles.eventSquareBtn} onClick={() => setModal({ mode: 'edit', id: group.id })} aria-label="Edit FAQ group">
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className={clsx(styles.eventSquareBtn, styles.btnDeactivate)}
                            onClick={() => setPendingDelete(group)}
                            aria-label="Delete FAQ group"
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
        <FaqFormModal
          faqId={modal.mode === 'edit' ? modal.id : 'new'}
          pages={pages}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); reload(); }}
        />
      )}

      {viewing && (
        <Modal title={viewing.faq_for || 'FAQ Group'} eyebrow={`${viewing.subs.length} questions`} size="md" onClose={() => setViewing(null)}>
          <div className={styles.modalBody}>
            {viewing.subs.map((sub, i) => (
              <details key={sub.id ?? i} className={styles.faqPreviewItem} open={i === 0}>
                <summary><strong>Q{i + 1}.</strong> {sub.faq_que}</summary>
                {sub.faq_heading && <small className={styles.faqHeadingTag}>{sub.faq_heading}</small>}
                <p>{sub.faq_ans}</p>
              </details>
            ))}
          </div>
        </Modal>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this FAQ group?"
        message={`All questions under "${pendingDelete?.faq_for || ''}" will be removed.`}
        confirmLabel="Delete FAQ group"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Grouped FAQ Form Modal (supports DELETE /faq-sub/{id})                      */
/* -------------------------------------------------------------------------- */

function emptySub(index: number, faqFor: string): FaqSubRecord & { key: string } {
  return {
    key: 'sub-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    faq_sort: index,
    faq_for: faqFor,
    faq_heading: '',
    faq_que: '',
    faq_ans: '',
    faq_status: 'Active',
  };
}

function FaqFormModal({
  faqId,
  pages,
  onClose,
  onSaved,
}: {
  faqId: number | 'new';
  pages: PageOption[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = faqId !== 'new';
  const { notify } = useToast();
  const [faqFor, setFaqFor] = useState('');
  const [status, setStatus] = useState('Active');
  const [subs, setSubs] = useState<Array<FaqSubRecord & { key: string }>>(() => [emptySub(1, '')]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pendingSubDelete, setPendingSubDelete] = useState<(FaqSubRecord & { key: string }) | null>(null);
  const [deletingSub, setDeletingSub] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    let alive = true;
    getFaq(faqId)
      .then(group => {
        if (!alive) return;
        setFaqFor(group.faq_for);
        setStatus(group.faq_status || 'Active');
        setSubs(group.subs.length
          ? group.subs.map((s, idx) => ({ ...s, key: 'existing-' + (s.id ?? idx) }))
          : [emptySub(1, group.faq_for)]);
      })
      .catch(err => {
        if (alive) setError(errorMessage(err, 'Could not load FAQ details.'));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, [faqId, isEdit]);

  const updateSub = (key: string, patch: Partial<FaqSubRecord>) => {
    setSubs(prev => prev.map(row => row.key === key ? { ...row, ...patch } : row));
  };

  const requestRemoveSub = (row: FaqSubRecord & { key: string }) => {
    if (subs.length <= 1) {
      notify('A FAQ group needs at least one question.', 'error');
      return;
    }
    if (row.id) setPendingSubDelete(row);
    else setSubs(prev => prev.filter(item => item.key !== row.key));
  };

  const confirmDeleteSub = async () => {
    if (!pendingSubDelete?.id) return;
    setDeletingSub(true);
    try {
      await deleteFaqSub(pendingSubDelete.id);
      setSubs(prev => prev.filter(item => item.key !== pendingSubDelete.key));
      setPendingSubDelete(null);
      notify('Question deleted.', 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not delete question.'), 'error');
    } finally {
      setDeletingSub(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    if (!faqFor.trim()) {
      setError('Select or enter a target page slug for this FAQ group.');
      return;
    }
    if (subs.some(s => !s.faq_que.trim() || !s.faq_ans.trim())) {
      setError('Fill in both Question and Answer for every row.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const payload = {
        faq_for: faqFor.trim(),
        faq_status: status,
        subs: subs.map((s, idx) => ({ ...s, faq_sort: Number(s.faq_sort) || idx + 1, faq_for: faqFor.trim() })),
      };
      if (isEdit) await updateFaq(faqId, payload);
      else await createFaq(payload);
      notify(isEdit ? 'FAQ group updated.' : 'FAQ group created.', 'success');
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Could not save FAQ group.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        title={isEdit ? 'Edit FAQ group' : 'New FAQ group'}
        eyebrow="FAQs"
        size="lg"
        onClose={() => { if (!saving && !deletingSub) onClose(); }}
      >
        {loading ? (
          <div className={styles.modalBody}><LoadingState variant="form" label="Loading FAQ group…" /></div>
        ) : (
          <form className={styles.catalogForm} onSubmit={handleSubmit} noValidate>
            <div className={styles.modalBody}>
              {error && <div className={styles.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}

              <div className={styles.formGridTwo}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Target page / slug <em>*</em></span>
                  {pages.length > 0 ? (
                    <select className={styles.select} value={faqFor} onChange={e => setFaqFor(e.target.value)}>
                      <option value="">Select target page…</option>
                      {faqFor && !pages.some(p => p.url === faqFor) && <option value={faqFor}>{faqFor}</option>}
                      {pages.map(p => <option key={p.url} value={p.url}>{p.name} ({p.url})</option>)}
                    </select>
                  ) : (
                    <input className={styles.input} value={faqFor} onChange={e => setFaqFor(e.target.value)} placeholder="e.g. home, about, spaces" />
                  )}
                </label>

                {isEdit && (
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Group status</span>
                    <select className={styles.select} value={status} onChange={e => setStatus(e.target.value)}>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </label>
                )}
              </div>

              <div className={styles.formSectionHeadRow}>
                <h3 className={styles.formSectionTitle}>Questions &amp; answers</h3>
                <button type="button" className={styles.btnSoftSm} onClick={() => setSubs(prev => [...prev, emptySub(prev.length + 1, faqFor)])}>
                  <Plus size={14} aria-hidden="true" /> Add question
                </button>
              </div>

              <div className={styles.faqSubList}>
                {subs.map((sub, idx) => (
                  <div key={sub.key} className={styles.faqSubCard}>
                    <div className={styles.faqSubHead}>
                      <span className={styles.softPill}>Q{idx + 1}</span>
                      <div className={styles.eventRowActions}>
                        <input
                          className={styles.inputSm}
                          type="number"
                          min={1}
                          style={{ width: 64 }}
                          value={sub.faq_sort}
                          onChange={e => updateSub(sub.key, { faq_sort: Number(e.target.value) || 1 })}
                          aria-label={`Sort order for question ${idx + 1}`}
                        />
                        {isEdit && (
                          <select
                            className={styles.selectSm}
                            style={{ width: 96 }}
                            value={sub.faq_status}
                            onChange={e => updateSub(sub.key, { faq_status: e.target.value === 'Inactive' ? 'Inactive' : 'Active' })}
                          >
                            <option value="Active">Active</option>
                            <option value="Inactive">Inactive</option>
                          </select>
                        )}
                        <button type="button" className={clsx(styles.eventSquareBtn, styles.btnDeactivate)} onClick={() => requestRemoveSub(sub)} aria-label="Remove question">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className={styles.formGridTwo}>
                      <label className={clsx(styles.field, styles.fieldFull)}>
                        <span className={styles.fieldLabel}>Heading <small>Optional</small></span>
                        <input className={styles.input} value={sub.faq_heading} onChange={e => updateSub(sub.key, { faq_heading: e.target.value })} placeholder="e.g. Booking & Capacity" />
                      </label>
                      <label className={clsx(styles.field, styles.fieldFull)}>
                        <span className={styles.fieldLabel}>Question <em>*</em></span>
                        <input className={styles.input} value={sub.faq_que} onChange={e => updateSub(sub.key, { faq_que: e.target.value })} placeholder="Enter question" />
                      </label>
                      <label className={clsx(styles.field, styles.fieldFull)}>
                        <span className={styles.fieldLabel}>Answer <em>*</em></span>
                        <textarea className={styles.textarea} rows={3} value={sub.faq_ans} onChange={e => updateSub(sub.key, { faq_ans: e.target.value })} placeholder="Enter answer" />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles.modalFooter}>
              <span className={styles.modalFootNote}>Removing a saved question deletes it immediately.</span>
              <div className={styles.modalFootActions}>
                <button type="button" className={styles.btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
                <button type="submit" className={styles.btnPrimary} disabled={saving}>
                  {saving && <Spinner size={15} />}
                  {saving ? 'Saving…' : isEdit ? 'Update FAQ group' : 'Save FAQ group'}
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={pendingSubDelete !== null}
        title="Delete this question?"
        message="This saved question will be permanently deleted from the server."
        confirmLabel="Delete question"
        busy={deletingSub}
        onConfirm={() => void confirmDeleteSub()}
        onClose={() => { if (!deletingSub) setPendingSubDelete(null); }}
      />
    </>
  );
}
