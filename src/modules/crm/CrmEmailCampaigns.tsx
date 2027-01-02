import { useEffect, useMemo, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Eye,
  MailCheck,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type { PaginationMeta } from '../../lib/api';
import {
  CAMPAIGN_STATUSES,
  createEmailCampaign,
  deleteEmailCampaign,
  deleteEmailCampaignSub,
  getActiveGroups,
  getActiveTemplates,
  getEmailCampaign,
  getEmailCampaignsPage,
  updateEmailCampaign,
  updateEmailCampaignStatus,
  type CampaignSubRecord,
  type EmailCampaignRecord,
  type GroupRecord,
  type TemplateRecord,
} from './crmMarketingApi';
import { useCrmAuth } from './crmAuth';
import type { CrmNavigate } from './crmNav';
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

export default function CrmEmailCampaigns({ navigate }: { navigate: CrmNavigate }) {
  const { notify } = useToast();
  const { isAdmin } = useCrmAuth();
  const [items, setItems] = useState<EmailCampaignRecord[]>([]);
  const [groups, setGroups] = useState<GroupRecord[]>([]);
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
  const [pendingDelete, setPendingDelete] = useState<EmailCampaignRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    Promise.allSettled([getActiveGroups(), getActiveTemplates('Email')]).then(([gRes, tRes]) => {
      if (gRes.status === 'fulfilled') setGroups(gRes.value);
      if (tRes.status === 'fulfilled') setTemplates(tRes.value);
    });
  }, []);

  useEffect(() => {
    let alive = true;
    getEmailCampaignsPage({ page, search: debouncedSearch, status: statusFilter, perPage: 10 })
      .then(res => {
        if (!alive) return;
        setItems(res.items);
        setPagination(res.pagination);
        setError('');
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load email campaigns right now.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, debouncedSearch, statusFilter, refreshTick]);

  const reload = () => { setLoading(true); setRefreshTick(t => t + 1); };
  const groupMap = useMemo(() => new Map(groups.map(g => [g.id, g.group_name])), [groups]);
  const templateMap = useMemo(() => new Map(templates.map(t => [String(t.id), t.template_name])), [templates]);

  const changeStatus = async (item: EmailCampaignRecord, next: string) => {
    if (busyId !== null) return;
    setBusyId(item.id);
    try {
      await updateEmailCampaignStatus(item.id, next);
      setItems(prev => prev.map(row => row.id === item.id ? { ...row, email_campaign_status: next } : row));
      notify(`Campaign status updated to ${next}.`, 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not update campaign status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await deleteEmailCampaign(pendingDelete.id);
      setPendingDelete(null);
      notify(res.message || 'Email campaign deleted.', res.deactivated ? 'info' : 'success');
      reload();
    } catch (err) {
      notify(errorMessage(err, 'Could not remove email campaign.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Email campaigns</h1>
          <p className={tw.pageSubheading}>Schedule targeted email broadcasts using active HTML templates and audience groups.</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <button type="button" className={tw.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
          <button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
            <Plus size={15} aria-hidden="true" /> New email campaign
          </button>
        </div>
      </header>

      <section className={tw.filterBar} aria-label="Filter email campaigns">
        <div className={tw.searchWrap}>
          <Search size={16} className={tw.searchIcon} aria-hidden="true" />
          <input
            className={tw.searchInput}
            type="search"
            value={searchInput}
            onChange={e => { setSearchInput(e.target.value); setPage(1); }}
            placeholder="Search campaigns or subject"
            aria-label="Search email campaigns"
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
          <LoadingState label="Loading email campaigns…" />
        ) : error && items.length === 0 ? (
          <EmptyState icon={<AlertTriangle size={24} />} title="Could not load email campaigns" message={error} action={<button type="button" className={tw.btnPrimary} onClick={reload}>Retry</button>} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<MailCheck size={24} />}
            title="No email campaigns yet"
            message={debouncedSearch || statusFilter ? 'No campaigns match your filter.' : 'Pair an active Email template with target groups and a send date.'}
            action={<button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}><Plus size={15} aria-hidden="true" /> Create email campaign</button>}
          />
        ) : (
          <div className={tw.tableWrap} tabIndex={0} role="region" aria-label="Email campaigns">
            <table className={clsx(tw.table, 'crm-stack-table')}>
              <thead>
                <tr>
                  <th className={tw.th}>Campaign</th>
                  <th className={tw.th}>Template</th>
                  <th className={tw.th}>Groups</th>
                  <th className={tw.th}>Date</th>
                  <th className={tw.th}>Holiday rule</th>
                  <th className={tw.th}>Status</th>
                  <th className={clsx(tw.th, tw.thRight)}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => {
                  const tmpl = item.template_name || templateMap.get(item.email_campaign_template_id) || '—';
                  return (
                    <tr key={item.id} className="last:[&>td]:border-b-0">
                      <td data-label="Campaign" className={tw.td}>
                        <button type="button" className="text-left hover:underline" onClick={() => navigate(`/crm/email-campaigns/${item.id}`)}>
                          <strong className="block font-bold text-crm-forest-deep">{item.email_campaign_name}</strong>
                          {item.email_campaign_subject && <small className={tw.mutedText}>{item.email_campaign_subject}</small>}
                        </button>
                      </td>
                      <td data-label="Template" className={tw.td}>{tmpl}</td>
                      <td data-label="Groups" className={tw.td}>
                        <div className={tw.hallChips}>
                          {item.email_campaign_group.slice(0, 2).map(id => (
                            <span key={id} className={tw.hallChip}>{groupMap.get(id) || `#${id}`}</span>
                          ))}
                          {item.email_campaign_group.length > 2 && <span className={tw.softPill}>+{item.email_campaign_group.length - 2}</span>}
                          {item.email_campaign_group.length === 0 && <span className={tw.mutedText}>—</span>}
                        </div>
                      </td>
                      <td data-label="Date" className={tw.td}>{formatDate(item.email_campaign_date)}</td>
                      <td data-label="Holiday rule" className={tw.td}>
                        <span className={tw.softPill}>{item.email_campaign_holiday === 'Yes' ? 'Skip holidays' : 'Send always'}</span>
                      </td>
                      <td data-label="Status" className={tw.td}>
                        <select
                          className={clsx(tw.selectSm, 'w-[108px] flex-none')}
                          value={item.email_campaign_status}
                          disabled={busyId === item.id}
                          onChange={e => void changeStatus(item, e.target.value)}
                          aria-label={`Status for ${item.email_campaign_name}`}
                        >
                          {CAMPAIGN_STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
                        </select>
                      </td>
                      <td className={clsx(tw.td, tw.thRight)}>
                        <div className={tw.rowActions}>
                          <button type="button" className={tw.squareBtn} onClick={() => navigate(`/crm/email-campaigns/${item.id}`)} aria-label="View recipients"><Eye size={14} /></button>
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
        <EmailCampaignFormModal
          campaignId={modal.mode === 'edit' ? modal.id : 'new'}
          groups={groups}
          templates={templates}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); reload(); }}
        />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Remove this email campaign?"
        message={`"${pendingDelete?.email_campaign_name || ''}" will be deleted (or placed on Hold if permanent delete is disabled on the server).`}
        confirmLabel="Remove campaign"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Detail page (/crm/email-campaigns/:id) with recipient subs[] management     */
/* -------------------------------------------------------------------------- */

export function CrmEmailCampaignDetail({ campaignId, navigate }: { campaignId: number; navigate: CrmNavigate }) {
  const { notify } = useToast();
  const { isAdmin } = useCrmAuth();
  const [campaign, setCampaign] = useState<EmailCampaignRecord | null>(null);
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingSub, setPendingSub] = useState<CampaignSubRecord | null>(null);
  const [deletingSub, setDeletingSub] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([getEmailCampaign(campaignId), getActiveGroups()]).then(([cRes, gRes]) => {
      if (!alive) return;
      if (cRes.status === 'fulfilled') setCampaign(cRes.value);
      else setError(errorMessage(cRes.reason, 'Could not load email campaign details.'));
      if (gRes.status === 'fulfilled') setGroups(gRes.value);
      setLoading(false);
    });
    return () => { alive = false; };
  }, [campaignId]);

  const groupMap = useMemo(() => new Map(groups.map(g => [g.id, g.group_name])), [groups]);

  const confirmDeleteSub = async () => {
    if (!pendingSub?.id) return;
    setDeletingSub(true);
    try {
      await deleteEmailCampaignSub(pendingSub.id);
      setCampaign(prev => prev ? { ...prev, subs: prev.subs.filter(s => s.id !== pendingSub.id) } : prev);
      setPendingSub(null);
      notify('Recipient removed from campaign.', 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not remove recipient.'), 'error');
    } finally {
      setDeletingSub(false);
    }
  };

  if (loading) {
    return <section className={tw.card}><LoadingState variant="detail" label="Loading campaign…" /></section>;
  }

  if (error || !campaign) {
    return (
      <section className={tw.card}>
        <EmptyState
          icon={<AlertTriangle size={24} />}
          title="Could not load email campaign"
          message={error || 'Campaign not found.'}
          action={<button type="button" className={tw.btnPrimary} onClick={() => navigate('/crm/email-campaigns')}>Back to campaigns</button>}
        />
      </section>
    );
  }

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <button type="button" className={clsx(tw.textLink, 'mb-1')} onClick={() => navigate('/crm/email-campaigns')}>
            <ArrowLeft size={14} aria-hidden="true" /> Back to email campaigns
          </button>
          <h1 className={tw.pageHeading}>{campaign.email_campaign_name}</h1>
          <p className={tw.pageSubheading}>{campaign.email_campaign_subject || 'No subject line set'}</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <Badge tone={campaignTone(campaign.email_campaign_status)}>{campaign.email_campaign_status}</Badge>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <article className={tw.card}>
          <small className="block text-xs font-semibold text-crm-muted">Schedule date</small>
          <p className="mt-1 mb-0 inline-flex items-center gap-1.5 text-sm font-bold text-crm-forest-deep"><CalendarDays size={15} className="flex-none" aria-hidden="true" /> {formatDate(campaign.email_campaign_date)}</p>
        </article>
        <article className={tw.card}>
          <small className="block text-xs font-semibold text-crm-muted">Template</small>
          <p className="mt-1 mb-0 text-sm font-bold text-crm-forest-deep">{campaign.template_name || `Template #${campaign.email_campaign_template_id}`}</p>
        </article>
        <article className={tw.card}>
          <small className="block text-xs font-semibold text-crm-muted">Holiday blackout</small>
          <p className="mt-1 mb-0 inline-flex items-center gap-1.5 text-sm font-bold text-crm-forest-deep"><ShieldAlert size={15} className="flex-none" aria-hidden="true" /> {campaign.email_campaign_holiday === 'Yes' ? 'Pause on holidays' : 'Send on holidays'}</p>
        </article>
        <article className={tw.card}>
          <small className="block text-xs font-semibold text-crm-muted">Target groups</small>
          <div className={clsx(tw.hallChips, 'mt-1.5')}>
            {campaign.email_campaign_group.length
              ? campaign.email_campaign_group.map(id => <span key={id} className={tw.hallChip}>{groupMap.get(id) || `Group #${id}`}</span>)
              : <span className={tw.mutedText}>None</span>}
          </div>
        </article>
      </section>

      <section className={tw.tableCard}>
        <header className="flex items-center justify-between border-b border-crm-line px-5 py-3.5">
          <div>
            <h2 className={tw.cardHeading}>Recipients &amp; delivery log</h2>
            <p className={tw.cardSub}>{campaign.subs.length} queued or executed recipients</p>
          </div>
        </header>
        {campaign.subs.length === 0 ? (
          <EmptyState icon={<MailCheck size={24} />} title="No recipient entries yet" message="Recipient execution rows generated by the backend scheduler will appear here." />
        ) : (
          <div className={tw.tableWrap} tabIndex={0} role="region" aria-label="Campaign recipients">
            <table className={clsx(tw.table, 'crm-stack-table')}>
              <thead>
                <tr>
                  <th className={tw.th}>Recipient</th>
                  <th className={tw.th}>Email</th>
                  <th className={tw.th}>Status</th>
                  <th className={clsx(tw.th, tw.thRight)}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {campaign.subs.map(sub => (
                  <tr key={sub.id} className="last:[&>td]:border-b-0">
                    <td data-label="Recipient" className={tw.td}><strong className="text-crm-forest-deep">{sub.name}</strong></td>
                    <td data-label="Email" className={tw.td}>{sub.contact}</td>
                    <td data-label="Status" className={tw.td}><Badge tone={campaignTone(sub.status)}>{sub.status}</Badge></td>
                    <td className={clsx(tw.td, tw.thRight)}>
                      {isAdmin && sub.id > 0 && (
                        <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger, 'ml-auto')} onClick={() => setPendingSub(sub)} aria-label={`Remove ${sub.name}`}>
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={pendingSub !== null}
        title="Remove recipient?"
        message={`Remove ${pendingSub?.name || 'this contact'} from this email campaign broadcast?`}
        confirmLabel="Remove recipient"
        busy={deletingSub}
        onConfirm={() => void confirmDeleteSub()}
        onClose={() => { if (!deletingSub) setPendingSub(null); }}
      />
    </div>
  );
}

function EmailCampaignFormModal({
  campaignId,
  groups,
  templates,
  onClose,
  onSaved,
}: {
  campaignId: number | 'new';
  groups: GroupRecord[];
  templates: TemplateRecord[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = campaignId !== 'new';
  const { notify } = useToast();
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [templateId, setTemplateId] = useState('');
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
    getEmailCampaign(campaignId)
      .then(c => {
        if (!alive) return;
        setName(c.email_campaign_name);
        setSubject(c.email_campaign_subject);
        setTemplateId(c.email_campaign_template_id);
        setDate(c.email_campaign_date || todayISO());
        setGroupIds(c.email_campaign_group.map(String));
        setHoliday(c.email_campaign_holiday);
        setStatus(c.email_campaign_status || 'Pending');
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load email campaign.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [campaignId, isEdit]);

  const templateOptions = useMemo(() => templates.map(t => ({ value: String(t.id), label: t.template_name })), [templates]);
  const groupOptions = useMemo(() => groups.map(g => ({ value: String(g.id), label: g.group_name })), [groups]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    if (!name.trim() || !subject.trim() || !templateId || !date || groupIds.length === 0) {
      setError('Campaign name, subject, Email template, date and at least one group are required.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const payload = {
        email_campaign_name: name,
        email_campaign_subject: subject,
        email_campaign_template_id: templateId,
        email_campaign_date: date,
        email_campaign_group: groupIds.map(Number).filter(n => Number.isFinite(n) && n > 0),
        email_campaign_holiday: holiday,
        email_campaign_status: status,
      };
      if (isEdit) await updateEmailCampaign(campaignId, payload);
      else await createEmailCampaign(payload);
      notify(isEdit ? 'Email campaign updated.' : 'Email campaign created.', 'success');
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Could not save email campaign.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={isEdit ? 'Edit email campaign' : 'New email campaign'} eyebrow="Marketing" size="md" onClose={() => { if (!saving) onClose(); }}>
      {loading ? (
        <div className={tw.modalBody}><LoadingState variant="form" label="Loading campaign…" /></div>
      ) : (
        <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
          <div className={tw.modalBody}>
            {error && <div className={tw.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}
            <div className={tw.formGridTwo}>
              <label className={clsx(tw.field, tw.fieldFull)}>
                <span className={tw.fieldLabel}>Campaign name <em className="not-italic text-crm-terracotta">*</em></span>
                <input className={tw.input} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Festive Season Showcase" autoFocus />
              </label>
              <label className={clsx(tw.field, tw.fieldFull)}>
                <span className={tw.fieldLabel}>Email subject <em className="not-italic text-crm-terracotta">*</em></span>
                <input className={tw.input} value={subject} onChange={e => setSubject(e.target.value)} placeholder="Subject line visible to recipients" />
              </label>
              <div className={clsx(tw.field, tw.fieldFull)}>
                <span className={tw.fieldLabel}>Email template <em className="not-italic text-crm-terracotta">*</em></span>
                <SearchableSelect options={templateOptions} value={templateId} onChange={setTemplateId} placeholder="Select active Email template…" searchPlaceholder="Search Email templates…" />
              </div>
              <label className={tw.field}>
                <span className={tw.fieldLabel}>Start / send date <em className="not-italic text-crm-terracotta">*</em></span>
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
