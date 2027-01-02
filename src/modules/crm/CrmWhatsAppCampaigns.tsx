import { useEffect, useMemo, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Workflow,
  X,
} from 'lucide-react';
import type { PaginationMeta } from '../../lib/api';
import {
  CAMPAIGN_STATUSES,
  createWhatsAppCampaign,
  deleteWhatsAppCampaign,
  deleteWhatsAppCampaignSub,
  getActiveGroups,
  getActivePipelines,
  getWhatsAppCampaign,
  getWhatsAppCampaignsPage,
  updateWhatsAppCampaign,
  updateWhatsAppCampaignStatus,
  type CampaignSubRecord,
  type GroupRecord,
  type PipelineRecord,
  type WhatsAppCampaignRecord,
} from './crmMarketingApi';
import { useCrmAuth } from './crmAuth';
import { errorMessage, formatDate, todayISO } from './crmUtils';
import {
  Badge,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  Modal,
  MultiSelectChips,
  Pagination,
  SearchableSelect,
  Spinner,
  tw,
  useDebouncedValue,
  useToast,
  type Tone,
} from './crmUi';

const EMPTY_PAGE: PaginationMeta = { currentPage: 1, lastPage: 1, perPage: 10, total: 0, from: null, to: null };

function campaignTone(status: string): Tone {
  const s = status.toLowerCase();
  if (s === 'sent') return 'success';
  if (s === 'hold') return 'neutral';
  return 'warning';
}

export default function CrmWhatsAppCampaigns() {
  const { notify } = useToast();
  const { isAdmin } = useCrmAuth();
  const [items, setItems] = useState<WhatsAppCampaignRecord[]>([]);
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [pipelines, setPipelines] = useState<PipelineRecord[]>([]);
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
  const [viewing, setViewing] = useState<WhatsAppCampaignRecord | null>(null);
  const [pendingDelete, setPendingDelete] = useState<WhatsAppCampaignRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    Promise.allSettled([getActiveGroups(), getActivePipelines()]).then(([gRes, pRes]) => {
      if (gRes.status === 'fulfilled') setGroups(gRes.value);
      if (pRes.status === 'fulfilled') setPipelines(pRes.value);
    });
  }, []);

  useEffect(() => {
    let alive = true;
    getWhatsAppCampaignsPage({ page, search: debouncedSearch, status: statusFilter, perPage: 10 })
      .then(res => {
        if (!alive) return;
        setItems(res.items);
        setPagination(res.pagination);
        setError('');
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load WhatsApp campaigns right now.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, debouncedSearch, statusFilter, refreshTick]);

  const reload = () => { setLoading(true); setRefreshTick(t => t + 1); };
  const groupMap = useMemo(() => new Map(groups.map(g => [g.id, g.group_name])), [groups]);
  const pipelineMap = useMemo(() => new Map(pipelines.map(p => [String(p.id), p.pipeline_name])), [pipelines]);

  const changeStatus = async (item: WhatsAppCampaignRecord, next: string) => {
    if (busyId !== null) return;
    setBusyId(item.id);
    try {
      await updateWhatsAppCampaignStatus(item.id, next);
      setItems(prev => prev.map(row => row.id === item.id ? { ...row, whats_app_campaign_status: next } : row));
      notify(`Campaign status updated to ${next}.`, 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not update campaign status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openView = async (item: WhatsAppCampaignRecord) => {
    setViewing(item);
    try {
      const fresh = await getWhatsAppCampaign(item.id);
      setViewing({
        ...fresh,
        whats_app_campaign_name: /^Campaign #\d+$/.test(fresh.whats_app_campaign_name) && item.whats_app_campaign_name
          ? item.whats_app_campaign_name
          : fresh.whats_app_campaign_name,
        pipeline_name: fresh.pipeline_name || item.pipeline_name,
      });
    } catch { /* keep snapshot */ }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await deleteWhatsAppCampaign(pendingDelete.id);
      setPendingDelete(null);
      notify(res.message || 'WhatsApp campaign deleted.', res.deactivated ? 'info' : 'success');
      reload();
    } catch (err) {
      notify(errorMessage(err, 'Could not remove WhatsApp campaign.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>WhatsApp campaigns</h1>
          <p className={tw.pageSubheading}>Launch automated WhatsApp pipeline broadcasts to segmented contact groups.</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <button type="button" className={tw.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
          <button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
            <Plus size={15} aria-hidden="true" /> New WhatsApp campaign
          </button>
        </div>
      </header>

      <section className={tw.filterBar} aria-label="Filter WhatsApp campaigns">
        <div className={tw.searchWrap}>
          <Search size={16} className={tw.searchIcon} aria-hidden="true" />
          <input
            className={tw.searchInput}
            type="search"
            value={searchInput}
            onChange={e => { setSearchInput(e.target.value); setPage(1); }}
            placeholder="Search WhatsApp campaigns"
            aria-label="Search WhatsApp campaigns"
          />
          {searchInput && (
            <button type="button" className={tw.searchClear} onClick={() => { setSearchInput(''); setPage(1); }} aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </div>
        <div className={tw.tabRow} role="group" aria-label="Filter by status">
          {[{ value: '', label: 'All' }, ...CAMPAIGN_STATUSES.map(s => ({ value: s, label: s }))].map(opt => (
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
          <LoadingState label="Loading WhatsApp campaigns…" />
        ) : error && items.length === 0 ? (
          <EmptyState icon={<AlertTriangle size={24} />} title="Could not load WhatsApp campaigns" message={error} action={<button type="button" className={tw.btnPrimary} onClick={reload}>Retry</button>} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Send size={24} />}
            title="No WhatsApp campaigns yet"
            message={debouncedSearch || statusFilter ? 'No campaigns match your filter.' : 'Connect an active pipeline with target groups and a start date.'}
            action={<button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}><Plus size={15} aria-hidden="true" /> Create campaign</button>}
          />
        ) : (
          <div className={tw.tableWrap} tabIndex={0} role="region" aria-label="WhatsApp campaigns">
            <table className={clsx(tw.table, 'crm-stack-table')}>
              <thead>
                <tr>
                  <th className={tw.th}>Campaign</th>
                  <th className={tw.th}>Pipeline</th>
                  <th className={tw.th}>Groups</th>
                  <th className={tw.th}>Date</th>
                  <th className={tw.th}>Holiday rule</th>
                  <th className={tw.th}>Status</th>
                  <th className={clsx(tw.th, tw.thRight)}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => {
                  const pName = item.pipeline_name || pipelineMap.get(item.whats_app_campaign_pipeline_id) || '—';
                  return (
                    <tr key={item.id} className="last:[&>td]:border-b-0">
                      <td data-label="Campaign" className={tw.td}>
                        <strong className="font-bold text-crm-forest-deep">{item.whats_app_campaign_name}</strong>
                      </td>
                      <td data-label="Pipeline" className={tw.td}>
                        <span className="inline-flex items-center gap-1.5 text-crm-ink-soft"><Workflow size={13} aria-hidden="true" /> {pName}</span>
                      </td>
                      <td data-label="Groups" className={tw.td}>
                        <div className={tw.hallChips}>
                          {item.whats_app_campaign_group.slice(0, 2).map(id => (
                            <span key={id} className={tw.hallChip}>{groupMap.get(id) || `#${id}`}</span>
                          ))}
                          {item.whats_app_campaign_group.length > 2 && <span className={tw.softPill}>+{item.whats_app_campaign_group.length - 2}</span>}
                          {item.whats_app_campaign_group.length === 0 && <span className={tw.mutedText}>—</span>}
                        </div>
                      </td>
                      <td data-label="Date" className={tw.td}>{formatDate(item.whats_app_campaign_date)}</td>
                      <td data-label="Holiday rule" className={tw.td}>
                        <span className={tw.softPill}>{item.whats_app_campaign_holiday === 'Yes' ? 'Skip holidays' : 'Send always'}</span>
                      </td>
                      <td data-label="Status" className={tw.td}>
                        <select
                          className={clsx(tw.selectSm, 'w-[108px] flex-none')}
                          value={item.whats_app_campaign_status}
                          disabled={busyId === item.id}
                          onChange={e => void changeStatus(item, e.target.value)}
                          aria-label={`Status for ${item.whats_app_campaign_name}`}
                        >
                          {CAMPAIGN_STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
                        </select>
                      </td>
                      <td className={clsx(tw.td, tw.thRight)}>
                        <div className={tw.rowActions}>
                          <button type="button" className={tw.squareBtn} onClick={() => void openView(item)} aria-label="View campaign"><Eye size={14} /></button>
                          <button type="button" className={tw.squareBtn} onClick={() => setModal({ mode: 'edit', id: item.id })} aria-label="Edit campaign"><Pencil size={14} /></button>
                          {isAdmin && (
                            <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger)} onClick={() => setPendingDelete(item)} aria-label="Delete campaign"><Trash2 size={14} /></button>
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
        <WhatsAppCampaignFormModal
          campaignId={modal.mode === 'edit' ? modal.id : 'new'}
          groups={groups}
          pipelines={pipelines}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); reload(); }}
        />
      )}

      {viewing && (
        <WhatsAppCampaignViewModal
          campaign={viewing}
          groupMap={groupMap}
          pipelineMap={pipelineMap}
          onClose={() => setViewing(null)}
          onSubDeleted={subId => setViewing(prev => prev ? { ...prev, subs: prev.subs.filter(s => s.id !== subId) } : prev)}
        />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Remove this WhatsApp campaign?"
        message={`"${pendingDelete?.whats_app_campaign_name || ''}" will be deleted (or placed on Hold if permanent delete is disabled on the server).`}
        confirmLabel="Remove campaign"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
      />
    </div>
  );
}

function WhatsAppCampaignViewModal({
  campaign,
  groupMap,
  pipelineMap,
  onClose,
  onSubDeleted,
}: {
  campaign: WhatsAppCampaignRecord;
  groupMap: Map<number, string>;
  pipelineMap: Map<string, string>;
  onClose: () => void;
  onSubDeleted: (subId: number) => void;
}) {
  const { notify } = useToast();
  const { isAdmin } = useCrmAuth();
  const [pendingSub, setPendingSub] = useState<CampaignSubRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const confirmSubDelete = async () => {
    if (!pendingSub?.id) return;
    setBusy(true);
    try {
      await deleteWhatsAppCampaignSub(pendingSub.id);
      onSubDeleted(pendingSub.id);
      setPendingSub(null);
      notify('Recipient removed from campaign.', 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not remove recipient.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Modal title={campaign.whats_app_campaign_name} eyebrow="WhatsApp campaign" size="md" onClose={onClose}>
        <div className={tw.modalBody}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge tone={campaignTone(campaign.whats_app_campaign_status)}>{campaign.whats_app_campaign_status}</Badge>
            <span className={tw.mutedText}>Start date: {formatDate(campaign.whats_app_campaign_date)}</span>
          </div>
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-crm-line bg-crm-tint p-3.5 text-xs sm:grid-cols-2">
            <div>
              <small className="block font-semibold text-crm-muted">Connected pipeline</small>
              <strong className="text-crm-forest-deep">{campaign.pipeline_name || pipelineMap.get(campaign.whats_app_campaign_pipeline_id) || `Pipeline #${campaign.whats_app_campaign_pipeline_id}`}</strong>
            </div>
            <div>
              <small className="block font-semibold text-crm-muted">Holiday blackout</small>
              <strong className="inline-flex items-center gap-1 text-crm-forest-deep"><ShieldAlert size={13} aria-hidden="true" /> {campaign.whats_app_campaign_holiday === 'Yes' ? 'Pause on holidays' : 'Send every day'}</strong>
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-bold text-crm-muted">Target groups</p>
            <div className={tw.hallChips}>
              {campaign.whats_app_campaign_group.length
                ? campaign.whats_app_campaign_group.map(id => <span key={id} className={tw.hallChip}>{groupMap.get(id) || `Group #${id}`}</span>)
                : <span className={tw.mutedText}>None assigned</span>}
            </div>
          </div>

          {campaign.subs.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-crm-line">
              <div className="border-b border-crm-line bg-crm-tint px-3.5 py-2 text-xs font-bold text-crm-forest-deep">
                Recipient execution log ({campaign.subs.length})
              </div>
              <ul className="m-0 max-h-52 list-none divide-y divide-[#f0ebe2] overflow-y-auto p-0">
                {campaign.subs.map(sub => (
                  <li key={sub.id} className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs">
                    <div className="min-w-0">
                      <strong className="block truncate text-crm-forest-deep">{sub.name}</strong>
                      <small className={tw.mutedText}>{sub.contact}</small>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={campaignTone(sub.status)} dot={false}>{sub.status}</Badge>
                      {isAdmin && sub.id > 0 && (
                        <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger, 'h-7 w-7')} onClick={() => setPendingSub(sub)} aria-label={`Remove ${sub.name}`}>
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={pendingSub !== null}
        title="Remove recipient?"
        message={`Remove ${pendingSub?.name || 'this recipient'} from this WhatsApp campaign?`}
        confirmLabel="Remove recipient"
        busy={busy}
        onConfirm={() => void confirmSubDelete()}
        onClose={() => { if (!busy) setPendingSub(null); }}
      />
    </>
  );
}

function WhatsAppCampaignFormModal({
  campaignId,
  groups,
  pipelines,
  onClose,
  onSaved,
}: {
  campaignId: number | 'new';
  groups: GroupRecord[];
  pipelines: PipelineRecord[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = campaignId !== 'new';
  const { notify } = useToast();
  const [name, setName] = useState('');
  const [pipelineId, setPipelineId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [groupIds, setGroupIds] = useState<string[]>([]);
  const [holiday, setHoliday] = useState<'Yes' | 'No'>('Yes');
  const [status, setStatus] = useState('Pending');
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    let alive = true;
    getWhatsAppCampaign(campaignId)
      .then(c => {
        if (!alive) return;
        setName(c.whats_app_campaign_name);
        setPipelineId(c.whats_app_campaign_pipeline_id);
        setDate(c.whats_app_campaign_date || todayISO());
        setGroupIds(c.whats_app_campaign_group.map(String));
        setHoliday(c.whats_app_campaign_holiday);
        setStatus(c.whats_app_campaign_status || 'Pending');
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load WhatsApp campaign.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [campaignId, isEdit]);

  const pipelineOptions = useMemo(() => pipelines.map(p => ({ value: String(p.id), label: p.pipeline_name })), [pipelines]);
  const groupOptions = useMemo(() => groups.map(g => ({ value: String(g.id), label: g.group_name })), [groups]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    if (!name.trim() || !pipelineId || !date || groupIds.length === 0) {
      setError('Campaign name, pipeline, date and at least one group are required.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const payload = {
        whats_app_campaign_name: name,
        whats_app_campaign_pipeline_id: pipelineId,
        whats_app_campaign_date: date,
        whats_app_campaign_group: groupIds.map(Number).filter(n => Number.isFinite(n) && n > 0),
        whats_app_campaign_holiday: holiday,
        whats_app_campaign_status: status,
      };
      if (isEdit) await updateWhatsAppCampaign(campaignId, payload);
      else await createWhatsAppCampaign(payload);
      notify(isEdit ? 'WhatsApp campaign updated.' : 'WhatsApp campaign created.', 'success');
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Could not save WhatsApp campaign.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={isEdit ? 'Edit WhatsApp campaign' : 'New WhatsApp campaign'} eyebrow="Marketing" size="md" onClose={() => { if (!saving) onClose(); }}>
      {loading ? (
        <div className={tw.modalBody}><LoadingState variant="form" label="Loading campaign…" /></div>
      ) : (
        <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
          <div className={tw.modalBody}>
            {error && <div className={tw.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}
            <div className={tw.formGridTwo}>
              <label className={clsx(tw.field, tw.fieldFull)}>
                <span className={tw.fieldLabel}>Campaign name <em className="not-italic text-crm-terracotta">*</em></span>
                <input className={tw.input} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Wedding Season Drip" autoFocus />
              </label>
              <div className={clsx(tw.field, tw.fieldFull)}>
                <span className={tw.fieldLabel}>Pipeline <em className="not-italic text-crm-terracotta">*</em></span>
                <SearchableSelect options={pipelineOptions} value={pipelineId} onChange={setPipelineId} placeholder="Select active pipeline…" searchPlaceholder="Search pipelines…" />
              </div>
              <label className={tw.field}>
                <span className={tw.fieldLabel}>Start date <em className="not-italic text-crm-terracotta">*</em></span>
                <input className={tw.input} type="date" value={date} onChange={e => setDate(e.target.value)} />
              </label>
              <label className={tw.field}>
                <span className={tw.fieldLabel}>Pause on official holidays</span>
                <select className={tw.select} value={holiday} onChange={e => setHoliday(e.target.value === 'No' ? 'No' : 'Yes')}>
                  <option value="Yes">Yes — Skip holidays</option>
                  <option value="No">No — Send every day</option>
                </select>
              </label>
              <div className={clsx(tw.field, tw.fieldFull)}>
                <span className={tw.fieldLabelRow}>
                  <span className={tw.fieldLabel}>Target groups <em className="not-italic text-crm-terracotta">*</em></span>
                  <small className={groupIds.length ? 'text-[11px] font-bold text-crm-booked' : 'text-[11px] font-bold text-crm-danger'}>{groupIds.length ? `${groupIds.length} selected` : 'Required'}</small>
                </span>
                <MultiSelectChips options={groupOptions} values={groupIds} onChange={setGroupIds} emptyMessage="Create an active group first under Marketing → Groups." />
              </div>
              <label className={tw.field}>
                <span className={tw.fieldLabel}>Status</span>
                <select className={tw.select} value={status} onChange={e => setStatus(e.target.value)}>
                  {CAMPAIGN_STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
                </select>
              </label>
            </div>
          </div>
          <div className={tw.modalFooter}>
            <span className={tw.modalFootNote}>Dispatch is executed by the backend scheduler.</span>
            <div className={tw.modalFootActions}>
              <button type="button" className={tw.btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
              <button type="submit" className={tw.btnPrimary} disabled={saving}>
                {saving && <Spinner size={15} />}
                {saving ? 'Saving…' : isEdit ? 'Update campaign' : 'Create campaign'}
              </button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
