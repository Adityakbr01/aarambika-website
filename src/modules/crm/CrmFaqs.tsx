import { useEffect, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Eye,
  GripVertical,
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
import { useCrmAuth } from './crmAuth';
import { activeStatusTone, errorMessage, moveItem } from './crmUtils';
import { Badge, ConfirmDialog, EmptyState, LoadingState, Modal, Pagination, Spinner, tw, useToast } from './crmUi';

const EMPTY_PAGE: PaginationMeta = { currentPage: 1, lastPage: 1, perPage: 10, total: 0, from: null, to: null };

export default function CrmFaqs() {
  const { notify } = useToast();
  const { isAdmin } = useCrmAuth();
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
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load FAQs right now.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, query, statusFilter, refreshTick]);

  const reload = () => { setLoading(true); setRefreshTick(t => t + 1); };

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
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>FAQs</h1>
          <p className={tw.pageSubheading}>Manage grouped questions &amp; answers assigned to website pages.</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <button type="button" className={tw.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
          <button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
            <Plus size={15} aria-hidden="true" /> New FAQ group
          </button>
        </div>
      </header>

      <section className={tw.filterBar}>
        <form className={tw.searchWrap} onSubmit={e => { e.preventDefault(); setLoading(true); setPage(1); setQuery(searchInput.trim()); }}>
          <Search size={16} className={tw.searchIcon} aria-hidden="true" />
          <input className={tw.searchInput} type="search" value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="Search FAQ topics" aria-label="Search FAQ topics" />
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
          <LoadingState label="Loading FAQs…" />
        ) : error && items.length === 0 ? (
          <EmptyState icon={<AlertTriangle size={24} />} title="Could not load FAQs" message={error} action={<button type="button" className={tw.btnPrimary} onClick={reload}>Retry</button>} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<HelpCircle size={24} />}
            title="No FAQ groups yet"
            message="Create a topic group tied to a page slug and add as many Q&As as needed."
            action={<button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}><Plus size={15} aria-hidden="true" /> Create FAQ group</button>}
          />
        ) : (
          <div className={tw.tableWrap} tabIndex={0} role="region" aria-label="FAQ topics">
            <table className={clsx(tw.table, 'crm-stack-table')}>
              <thead>
                <tr>
                  <th className={tw.th}>Target page</th>
                  <th className={tw.th}>Questions</th>
                  <th className={tw.th}>Preview</th>
                  <th className={tw.th}>Status</th>
                  <th className={clsx(tw.th, tw.thRight)}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(group => {
                  const isActive = group.faq_status.toLowerCase() === 'active';
                  const firstQ = group.subs[0]?.faq_que || '—';
                  return (
                    <tr key={group.id} className="last:[&>td]:border-b-0">
                      <td data-label="Target page" className={tw.td}><strong className="text-crm-forest-deep">{group.faq_for || `FAQ #${group.id}`}</strong></td>
                      <td data-label="Questions" className={tw.td}><span className={tw.softPill}>{group.subs.length} Q&amp;A</span></td>
                      <td data-label="Preview" className={tw.td}><span className={tw.mutedText}>{firstQ}</span></td>
                      <td data-label="Status" className={tw.td}>
                        <button type="button" className="cursor-pointer border-0 bg-transparent p-0" onClick={() => void toggleStatus(group)} disabled={busyId === group.id} title="Click to toggle status">
                          <Badge tone={activeStatusTone(group.faq_status)}>{isActive ? 'Active' : 'Inactive'}</Badge>
                        </button>
                      </td>
                      <td className={clsx(tw.td, tw.thRight)}>
                        <div className={tw.rowActions}>
                          <button type="button" className={tw.squareBtn} onClick={() => setViewing(group)} aria-label="View questions"><Eye size={14} /></button>
                          <button type="button" className={tw.squareBtn} onClick={() => setModal({ mode: 'edit', id: group.id })} aria-label="Edit FAQ group"><Pencil size={14} /></button>
                          {isAdmin && (
                            <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger)} onClick={() => setPendingDelete(group)} aria-label="Delete FAQ group"><Trash2 size={14} /></button>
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
        <FaqFormModal faqId={modal.mode === 'edit' ? modal.id : 'new'} pages={pages} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />
      )}

      {viewing && (
        <Modal title={viewing.faq_for || 'FAQ Group'} eyebrow={`${viewing.subs.length} questions`} size="md" onClose={() => setViewing(null)}>
          <div className={tw.modalBody}>
            {viewing.subs.map((sub, i) => (
              <details key={sub.id ?? i} className="rounded-[10px] border border-crm-line bg-crm-tint px-3.5 py-3" open={i === 0}>
                <summary className="cursor-pointer text-[13.5px] font-semibold text-crm-forest-deep"><strong>Q{i + 1}.</strong> {sub.faq_que}</summary>
                {sub.faq_heading && <small className="mt-1.5 inline-block text-[11px] font-bold text-crm-gold-ink">{sub.faq_heading}</small>}
                <p className="mt-2 mb-0 text-[13px] text-crm-ink-soft">{sub.faq_ans}</p>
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
  const { isAdmin } = useCrmAuth();
  const [faqFor, setFaqFor] = useState('');
  const [status, setStatus] = useState('Active');
  const [subs, setSubs] = useState<Array<FaqSubRecord & { key: string }>>(() => [emptySub(1, '')]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pendingSubDelete, setPendingSubDelete] = useState<(FaqSubRecord & { key: string }) | null>(null);
  const [deletingSub, setDeletingSub] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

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
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load FAQ details.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [faqId, isEdit]);

  const updateSub = (key: string, patch: Partial<FaqSubRecord>) => {
    setSubs(prev => prev.map(row => row.key === key ? { ...row, ...patch } : row));
  };

  const reorderSubs = (from: number, to: number) => {
    setSubs(prev => moveItem(prev, from, to).map((row, idx) => ({ ...row, faq_sort: idx + 1 })));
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
      <Modal title={isEdit ? 'Edit FAQ group' : 'New FAQ group'} eyebrow="FAQs" size="lg" onClose={() => { if (!saving && !deletingSub) onClose(); }}>
        {loading ? (
          <div className={tw.modalBody}><LoadingState variant="form" label="Loading FAQ group…" /></div>
        ) : (
          <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
            <div className={tw.modalBody}>
              {error && <div className={tw.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}

              <div className={tw.formGridTwo}>
                <label className={tw.field}>
                  <span className={tw.fieldLabel}>Target page / slug <em className="not-italic text-crm-terracotta">*</em></span>
                  {pages.length > 0 ? (
                    <select className={tw.select} value={faqFor} onChange={e => setFaqFor(e.target.value)}>
                      <option value="">Select target page…</option>
                      {faqFor && !pages.some(p => p.url === faqFor) && <option value={faqFor}>{faqFor}</option>}
                      {pages.map(p => <option key={p.url} value={p.url}>{p.name} ({p.url})</option>)}
                    </select>
                  ) : (
                    <input className={tw.input} value={faqFor} onChange={e => setFaqFor(e.target.value)} placeholder="e.g. home, about, spaces" />
                  )}
                </label>

                {isEdit && (
                  <label className={tw.field}>
                    <span className={tw.fieldLabel}>Group status</span>
                    <select className={tw.select} value={status} onChange={e => setStatus(e.target.value)}>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </label>
                )}
              </div>

              <div className="flex items-center justify-between gap-3">
                <h3 className="m-0 text-[14.5px] font-bold text-crm-forest-deep">Questions &amp; answers</h3>
                <button type="button" className={tw.btnSoftSm} onClick={() => setSubs(prev => [...prev, emptySub(prev.length + 1, faqFor)])}>
                  <Plus size={14} aria-hidden="true" /> Add question
                </button>
              </div>

              <div className="flex flex-col gap-3">
                {subs.map((sub, idx) => (
                  <div
                    key={sub.key}
                    draggable={!saving}
                    onDragStart={event => {
                      if ((event.target as HTMLElement).closest('input, textarea, select, button')) {
                        event.preventDefault();
                        return;
                      }
                      setDragIndex(idx);
                      event.dataTransfer.effectAllowed = 'move';
                      event.dataTransfer.setData('text/plain', String(idx));
                    }}
                    onDragOver={event => {
                      event.preventDefault();
                      if (dragIndex !== null && dropIndex !== idx) setDropIndex(idx);
                    }}
                    onDrop={event => {
                      event.preventDefault();
                      const from = dragIndex ?? Number(event.dataTransfer.getData('text/plain'));
                      if (Number.isInteger(from)) reorderSubs(from, idx);
                      setDragIndex(null);
                      setDropIndex(null);
                    }}
                    onDragEnd={() => { setDragIndex(null); setDropIndex(null); }}
                    className={clsx(
                      'flex flex-col gap-2.5 rounded-xl border bg-crm-tint p-3.5 transition',
                      dragIndex === idx && 'opacity-50',
                      dropIndex === idx && dragIndex !== idx
                        ? 'border-crm-forest ring-2 ring-crm-forest/40'
                        : 'border-crm-line',
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <span
                        className="inline-flex cursor-grab items-center gap-1.5 text-crm-muted active:cursor-grabbing"
                        title="Drag to reorder question"
                      >
                        <GripVertical size={15} aria-hidden="true" />
                        <span className={tw.softPill}>Q{idx + 1}</span>
                      </span>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-crm-line-strong bg-white text-crm-ink-soft hover:bg-crm-bg disabled:opacity-35"
                          onClick={() => reorderSubs(idx, idx - 1)}
                          disabled={saving || idx === 0}
                          aria-label={`Move question ${idx + 1} up`}
                          title="Move up"
                        >
                          <ArrowUp size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-crm-line-strong bg-white text-crm-ink-soft hover:bg-crm-bg disabled:opacity-35"
                          onClick={() => reorderSubs(idx, idx + 1)}
                          disabled={saving || idx === subs.length - 1}
                          aria-label={`Move question ${idx + 1} down`}
                          title="Move down"
                        >
                          <ArrowDown size={13} aria-hidden="true" />
                        </button>
                        <input
                          className={clsx(tw.inputSm, 'w-16 flex-none')}
                          type="number"
                          min={1}
                          value={sub.faq_sort}
                          onChange={e => updateSub(sub.key, { faq_sort: Number(e.target.value) || 1 })}
                          aria-label={`Sort order for question ${idx + 1}`}
                        />
                        {isEdit && (
                          <select
                            className={clsx(tw.selectSm, 'w-[96px] flex-none')}
                            value={sub.faq_status}
                            onChange={e => updateSub(sub.key, { faq_status: e.target.value === 'Inactive' ? 'Inactive' : 'Active' })}
                          >
                            <option value="Active">Active</option>
                            <option value="Inactive">Inactive</option>
                          </select>
                        )}
                        {isAdmin && (
                          <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger)} onClick={() => requestRemoveSub(sub)} aria-label="Remove question">
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className={tw.formGridTwo}>
                      <label className={clsx(tw.field, tw.fieldFull)}>
                        <span className={tw.fieldLabel}>Heading <small className="font-medium text-crm-soft">Optional</small></span>
                        <input className={tw.input} value={sub.faq_heading} onChange={e => updateSub(sub.key, { faq_heading: e.target.value })} placeholder="e.g. Booking & Capacity" />
                      </label>
                      <label className={clsx(tw.field, tw.fieldFull)}>
                        <span className={tw.fieldLabel}>Question <em className="not-italic text-crm-terracotta">*</em></span>
                        <input className={tw.input} value={sub.faq_que} onChange={e => updateSub(sub.key, { faq_que: e.target.value })} placeholder="Enter question" />
                      </label>
                      <label className={clsx(tw.field, tw.fieldFull)}>
                        <span className={tw.fieldLabel}>Answer <em className="not-italic text-crm-terracotta">*</em></span>
                        <textarea className={tw.textarea} rows={3} value={sub.faq_ans} onChange={e => updateSub(sub.key, { faq_ans: e.target.value })} placeholder="Enter answer" />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className={tw.modalFooter}>
              <span className={tw.modalFootNote}>Removing a saved question deletes it immediately.</span>
              <div className={tw.modalFootActions}>
                <button type="button" className={tw.btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
                <button type="submit" className={tw.btnPrimary} disabled={saving}>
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
