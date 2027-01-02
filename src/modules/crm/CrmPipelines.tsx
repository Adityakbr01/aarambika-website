import { useEffect, useMemo, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Clock3,
  Eye,
  GripVertical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Workflow,
  X,
} from 'lucide-react';
import type { PaginationMeta } from '../../lib/api';
import {
  createPipeline,
  deletePipeline,
  deletePipelineSub,
  getActiveTemplates,
  getPipeline,
  getPipelinesPage,
  getTemplatesPage,
  updatePipeline,
  updatePipelineStatus,
  type PipelineRecord,
  type PipelineSubRecord,
  type TemplateRecord,
} from './crmMarketingApi';
import { useCrmAuth } from './crmAuth';
import { activeStatusTone, errorMessage, moveItem } from './crmUtils';
import {
  Badge,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  Modal,
  Pagination,
  SearchableSelect,
  Spinner,
  tw,
  useDebouncedValue,
  useToast,
} from './crmUi';

const EMPTY_PAGE: PaginationMeta = { currentPage: 1, lastPage: 1, perPage: 10, total: 0, from: null, to: null };

function delayLabel(value: number): string {
  if (!value || value <= 0) return 'Immediate';
  return `${value} ${value === 1 ? 'day' : 'days'} later`;
}

export default function CrmPipelines() {
  const { notify } = useToast();
  const { isAdmin } = useCrmAuth();
  const [items, setItems] = useState<PipelineRecord[]>([]);
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(EMPTY_PAGE);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 350);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [modal, setModal] = useState<{ mode: 'new' } | { mode: 'edit'; id: number } | null>(null);
  const [viewing, setViewing] = useState<PipelineRecord | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PipelineRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void getTemplatesPage({ type: 'WhatsApp', status: 'Active', perPage: 100 })
      .then(res => {
        if (res.items.length > 0) setTemplates(res.items);
        else return getActiveTemplates('WhatsApp').then(setTemplates);
      })
      .catch(() => getActiveTemplates('WhatsApp').then(setTemplates).catch(() => { /* non-fatal */ }));
  }, []);

  useEffect(() => {
    let alive = true;
    getPipelinesPage({ page, search: debouncedSearch, status: statusFilter, perPage: 10 })
      .then(res => {
        if (!alive) return;
        setItems(res.items);
        setPagination(res.pagination);
        setError('');
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load pipelines right now.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, debouncedSearch, statusFilter, refreshTick]);

  const reload = () => { setLoading(true); setRefreshTick(t => t + 1); };
  const templateMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of templates) {
      if (t.template_id) map.set(t.template_id, t.template_name);
      map.set(t.template_name, t.template_name);
      map.set(String(t.id), t.template_name);
    }
    return map;
  }, [templates]);

  const toggleStatus = async (item: PipelineRecord) => {
    if (busyId !== null) return;
    const next = item.pipeline_status.toLowerCase() === 'active' ? 'Inactive' : 'Active';
    setBusyId(item.id);
    try {
      await updatePipelineStatus(item.id, next);
      setItems(prev => prev.map(row => row.id === item.id ? { ...row, pipeline_status: next } : row));
      notify(`"${item.pipeline_name}" marked ${next.toLowerCase()}.`, 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not update pipeline status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await deletePipeline(pendingDelete.id);
      setPendingDelete(null);
      notify(res.message || 'Pipeline removed.', res.deactivated ? 'info' : 'success');
      reload();
    } catch (err) {
      notify(errorMessage(err, 'Could not remove pipeline.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const openView = async (item: PipelineRecord) => {
    setViewing(item);
    try {
      const fresh = await getPipeline(item.id);
      setViewing(fresh);
    } catch { /* keep list snapshot */ }
  };

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Pipelines</h1>
          <p className={tw.pageSubheading}>Build multi-step WhatsApp message sequences and timed follow-up stages.</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <button type="button" className={tw.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
          <button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
            <Plus size={15} aria-hidden="true" /> New pipeline
          </button>
        </div>
      </header>

      <section className={tw.filterBar} aria-label="Filter pipelines">
        <div className={tw.searchWrap}>
          <Search size={16} className={tw.searchIcon} aria-hidden="true" />
          <input
            className={tw.searchInput}
            type="search"
            value={searchInput}
            onChange={e => { setSearchInput(e.target.value); setPage(1); }}
            placeholder="Search pipelines"
            aria-label="Search pipelines"
          />
          {searchInput && (
            <button type="button" className={tw.searchClear} onClick={() => { setSearchInput(''); setPage(1); }} aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </div>
        <div className={tw.tabRow} role="group" aria-label="Filter by status">
          {[
            { value: '', label: 'All' },
            { value: 'Active', label: 'Active' },
            { value: 'Inactive', label: 'Inactive' },
          ].map(opt => (
            <button
              key={opt.label}
              type="button"
              className={clsx(tw.tabBtn, statusFilter === opt.value ? tw.tabBtnActive : tw.tabBtnInactive)}
              onClick={() => { setLoading(true); setPage(1); setStatusFilter(opt.value); }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      <section className={tw.tableCard}>
        {loading ? (
          <LoadingState label="Loading pipelines…" />
        ) : error && items.length === 0 ? (
          <EmptyState icon={<AlertTriangle size={24} />} title="Could not load pipelines" message={error} action={<button type="button" className={tw.btnPrimary} onClick={reload}>Retry</button>} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Workflow size={24} />}
            title="No pipelines yet"
            message={debouncedSearch || statusFilter ? 'No pipelines match your filter.' : 'Create a WhatsApp sequence combining approved templates and delays.'}
            action={<button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}><Plus size={15} aria-hidden="true" /> Create pipeline</button>}
          />
        ) : (
          <div className={tw.tableWrap} tabIndex={0} role="region" aria-label="WhatsApp pipelines">
            <table className={clsx(tw.table, 'crm-stack-table')}>
              <thead>
                <tr>
                  <th className={tw.th}>Pipeline</th>
                  <th className={tw.th}>Steps</th>
                  <th className={tw.th}>Status</th>
                  <th className={clsx(tw.th, tw.thRight)}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => {
                  const isActive = item.pipeline_status.toLowerCase() === 'active';
                  const stageCount = item.subs.length || item.subsCount || 0;
                  return (
                    <tr key={item.id} className="last:[&>td]:border-b-0">
                      <td data-label="Pipeline" className={tw.td}>
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-[#ebf4ec] text-crm-booked" aria-hidden="true">
                            <Workflow size={15} />
                          </span>
                          <strong className="font-bold text-crm-forest-deep">{item.pipeline_name}</strong>
                        </div>
                      </td>
                      <td data-label="Steps" className={tw.td}>
                        <span className={tw.softPill}>{stageCount} {stageCount === 1 ? 'stage' : 'stages'}</span>
                      </td>
                      <td data-label="Status" className={tw.td}>
                        <button type="button" className="cursor-pointer border-0 bg-transparent p-0" onClick={() => void toggleStatus(item)} disabled={busyId === item.id} title="Click to toggle status">
                          <Badge tone={activeStatusTone(item.pipeline_status)}>{isActive ? 'Active' : 'Inactive'}</Badge>
                        </button>
                      </td>
                      <td className={clsx(tw.td, tw.thRight)}>
                        <div className={tw.rowActions}>
                          <button type="button" className={tw.squareBtn} onClick={() => void openView(item)} aria-label="View pipeline"><Eye size={14} /></button>
                          <button type="button" className={tw.squareBtn} onClick={() => setModal({ mode: 'edit', id: item.id })} aria-label="Edit pipeline"><Pencil size={14} /></button>
                          {isAdmin && (
                            <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger)} onClick={() => setPendingDelete(item)} aria-label="Delete pipeline"><Trash2 size={14} /></button>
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
        <PipelineFormModal
          pipelineId={modal.mode === 'edit' ? modal.id : 'new'}
          templates={templates}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); reload(); }}
        />
      )}

      {viewing && (
        <Modal title={viewing.pipeline_name} eyebrow={`${viewing.subs.length} stages`} size="md" onClose={() => setViewing(null)}>
          <div className={tw.modalBody}>
            {viewing.subs.length === 0 ? (
              <p className={tw.mutedText}>No stages configured on this pipeline yet.</p>
            ) : (
              <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
                {viewing.subs.map((step, idx) => (
                  <li key={step.id ?? idx} className="flex items-start gap-3 rounded-xl border border-crm-line bg-crm-tint p-3.5">
                    <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-crm-forest text-xs font-bold text-white">{idx + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-[13px] font-bold text-crm-forest-deep">{step.pipeline_sub_name}</strong>
                        <Badge tone={activeStatusTone(step.pipeline_sub_status)} dot={false}>{step.pipeline_sub_status}</Badge>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-crm-ink-soft">
                        <span className="inline-flex items-center gap-1"><Clock3 size={12} aria-hidden="true" /> {delayLabel(step.pipeline_sub_time)}</span>
                        <span>Template: <strong>{templateMap.get(step.pipeline_sub_template_id) || step.pipeline_sub_template_id || 'Unset'}</strong></span>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </Modal>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Remove this pipeline?"
        message={`"${pendingDelete?.pipeline_name || ''}" will be removed (or deactivated if permanent delete is disabled on the server).`}
        confirmLabel="Remove pipeline"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
      />
    </div>
  );
}

type EditableStep = PipelineSubRecord & { key: string };

function emptyStep(index: number): EditableStep {
  return {
    key: 'step-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    pipeline_sub_name: `Step ${index} - Automated Message`,
    pipeline_sub_template_id: '',
    pipeline_sub_time: index === 1 ? 0 : (index - 1) * 2,
    pipeline_sub_status: 'Active',
  };
}

function PipelineFormModal({
  pipelineId,
  templates,
  onClose,
  onSaved,
}: {
  pipelineId: number | 'new';
  templates: TemplateRecord[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = pipelineId !== 'new';
  const { notify } = useToast();
  const { isAdmin } = useCrmAuth();
  const [name, setName] = useState('');
  const [status, setStatus] = useState('Active');
  const [steps, setSteps] = useState<EditableStep[]>(() => [emptyStep(1)]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pendingSubDelete, setPendingSubDelete] = useState<EditableStep | null>(null);
  const [deletingSub, setDeletingSub] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!isEdit) return;
    let alive = true;
    getPipeline(pipelineId)
      .then(p => {
        if (!alive) return;
        setName(p.pipeline_name);
        setStatus(p.pipeline_status || 'Active');
        setSteps(p.subs.length
          ? p.subs.map((s, idx) => ({ ...s, key: 'existing-' + (s.id ?? idx) }))
          : [emptyStep(1)]);
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load pipeline details.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [pipelineId, isEdit]);

  const templateOptions = useMemo(() => templates.map(t => ({
    value: t.template_id || t.template_name || String(t.id),
    label: t.template_name,
    sub: t.template_id ? `Template ID: ${t.template_id}` : `#${t.id}`,
  })), [templates]);

  const updateStep = (key: string, patch: Partial<PipelineSubRecord>) => {
    setSteps(prev => prev.map(row => row.key === key ? { ...row, ...patch } : row));
  };

  const requestRemoveStep = (step: EditableStep) => {
    if (steps.length <= 1) {
      notify('A pipeline must have at least one step.', 'error');
      return;
    }
    if (step.id) setPendingSubDelete(step);
    else setSteps(prev => prev.filter(item => item.key !== step.key));
  };

  const confirmDeleteStep = async () => {
    if (!pendingSubDelete?.id) return;
    setDeletingSub(true);
    try {
      await deletePipelineSub(pendingSubDelete.id);
      setSteps(prev => prev.filter(item => item.key !== pendingSubDelete.key));
      setPendingSubDelete(null);
      notify('Pipeline step removed.', 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not delete pipeline step.'), 'error');
    } finally {
      setDeletingSub(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    if (!name.trim()) { setError('Pipeline name is required.'); return; }
    if (steps.some(s => !s.pipeline_sub_name.trim())) { setError('Give every stage a title.'); return; }
    setError('');
    setSaving(true);
    try {
      const payload = { pipeline_name: name, pipeline_status: status, subs: steps };
      if (isEdit) await updatePipeline(pipelineId, payload);
      else await createPipeline(payload);
      notify(isEdit ? 'Pipeline updated.' : 'Pipeline created.', 'success');
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Could not save pipeline.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal title={isEdit ? 'Edit pipeline' : 'New pipeline'} eyebrow="WhatsApp automation" size="lg" onClose={() => { if (!saving && !deletingSub) onClose(); }}>
        {loading ? (
          <div className={tw.modalBody}><LoadingState variant="form" label="Loading pipeline…" /></div>
        ) : (
          <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
            <div className={tw.modalBody}>
              {error && <div className={tw.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}

              <div className={tw.formGridTwo}>
                <label className={tw.field}>
                  <span className={tw.fieldLabel}>Pipeline name <em className="not-italic text-crm-terracotta">*</em></span>
                  <input className={tw.input} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Wedding Lead Follow-Up" autoFocus />
                </label>
                {isEdit && (
                  <label className={tw.field}>
                    <span className={tw.fieldLabel}>Status</span>
                    <select className={tw.select} value={status} onChange={e => setStatus(e.target.value)}>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </label>
                )}
              </div>

              <div className="flex items-center justify-between gap-3">
                <h3 className="m-0 text-[14.5px] font-bold text-crm-forest-deep">Sequence stages</h3>
                <button type="button" className={tw.btnSoftSm} onClick={() => setSteps(prev => [...prev, emptyStep(prev.length + 1)])}>
                  <Plus size={14} aria-hidden="true" /> Add stage
                </button>
              </div>

              <div className="flex flex-col gap-3">
                {steps.map((step, idx) => (
                  <div
                    key={step.key}
                    draggable={!saving}
                    onDragStart={event => {
                      if ((event.target as HTMLElement).closest('input, select, button')) { event.preventDefault(); return; }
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
                      if (Number.isInteger(from)) setSteps(prev => moveItem(prev, from, idx));
                      setDragIndex(null);
                      setDropIndex(null);
                    }}
                    onDragEnd={() => { setDragIndex(null); setDropIndex(null); }}
                    className={clsx(
                      'flex flex-col gap-2.5 rounded-xl border bg-crm-tint p-3.5 transition',
                      dragIndex === idx && 'opacity-50',
                      dropIndex === idx && dragIndex !== idx ? 'border-crm-forest ring-2 ring-crm-forest/40' : 'border-crm-line',
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex cursor-grab items-center gap-1.5 text-crm-muted active:cursor-grabbing" title="Drag to reorder stage">
                        <GripVertical size={15} aria-hidden="true" />
                        <span className={tw.softPill}>Stage {idx + 1}</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button type="button" className={tw.squareBtn} onClick={() => setSteps(prev => moveItem(prev, idx, idx - 1))} disabled={saving || idx === 0} aria-label="Move stage up"><ArrowUp size={13} /></button>
                        <button type="button" className={tw.squareBtn} onClick={() => setSteps(prev => moveItem(prev, idx, idx + 1))} disabled={saving || idx === steps.length - 1} aria-label="Move stage down"><ArrowDown size={13} /></button>
                        {isEdit && (
                          <select className={clsx(tw.selectSm, 'w-[96px] flex-none')} value={step.pipeline_sub_status} onChange={e => updateStep(step.key, { pipeline_sub_status: e.target.value === 'Inactive' ? 'Inactive' : 'Active' })}>
                            <option value="Active">Active</option>
                            <option value="Inactive">Inactive</option>
                          </select>
                        )}
                        {isAdmin && (
                          <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger)} onClick={() => requestRemoveStep(step)} aria-label="Remove stage"><Trash2 size={14} /></button>
                        )}
                      </div>
                    </div>

                    <div className={tw.formGridTwo}>
                      <label className={tw.field}>
                        <span className={tw.fieldLabel}>Stage title <em className="not-italic text-crm-terracotta">*</em></span>
                        <input className={tw.input} value={step.pipeline_sub_name} onChange={e => updateStep(step.key, { pipeline_sub_name: e.target.value })} placeholder="Step title" />
                      </label>
                      <label className={tw.field}>
                        <span className={tw.fieldLabel}>Delay in days (0 = Immediate)</span>
                        <input className={tw.input} type="number" min={0} value={step.pipeline_sub_time} onChange={e => updateStep(step.key, { pipeline_sub_time: Math.max(0, Number(e.target.value) || 0) })} />
                      </label>
                      <div className={clsx(tw.field, tw.fieldFull)}>
                        <span className={tw.fieldLabel}>WhatsApp template</span>
                        <SearchableSelect
                          options={templateOptions}
                          value={step.pipeline_sub_template_id}
                          onChange={val => updateStep(step.key, { pipeline_sub_template_id: val })}
                          placeholder="Select active WhatsApp template…"
                          searchPlaceholder="Search templates…"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className={tw.modalFooter}>
              <span className={tw.modalFootNote}>Removing a saved stage deletes it immediately on the server.</span>
              <div className={tw.modalFootActions}>
                <button type="button" className={tw.btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
                <button type="submit" className={tw.btnPrimary} disabled={saving}>
                  {saving && <Spinner size={15} />}
                  {saving ? 'Saving…' : isEdit ? 'Update pipeline' : 'Create pipeline'}
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={pendingSubDelete !== null}
        title="Delete this pipeline stage?"
        message="This saved stage will be removed from the backend immediately."
        confirmLabel="Delete stage"
        busy={deletingSub}
        onConfirm={() => void confirmDeleteStep()}
        onClose={() => { if (!deletingSub) setPendingSubDelete(null); }}
      />
    </>
  );
}
