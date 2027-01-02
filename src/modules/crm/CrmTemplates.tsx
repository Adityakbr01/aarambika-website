import { useEffect, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  ExternalLink,
  Eye,
  LayoutTemplate,
  Mail,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { PaginationMeta } from '../../lib/api';
import {
  createTemplate,
  deleteTemplate,
  getTemplate,
  getTemplatesPage,
  updateTemplate,
  updateTemplateStatus,
  type TemplateRecord,
  type TemplateType,
} from './crmMarketingApi';
import { useCrmAuth } from './crmAuth';
import CrmRichEditor, { HtmlTemplatePreview } from './CrmRichEditor';
import { activeStatusTone, errorMessage } from './crmUtils';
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

const EMPTY_PAGE: PaginationMeta = { currentPage: 1, lastPage: 1, perPage: 10, total: 0, from: null, to: null };

export default function CrmTemplates() {
  const { notify } = useToast();
  const { isAdmin, hasEmail, hasWhatsApp } = useCrmAuth();
  const defaultType = hasEmail && !hasWhatsApp ? 'Email' : !hasEmail && hasWhatsApp ? 'WhatsApp' : '';
  const [items, setItems] = useState<TemplateRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(EMPTY_PAGE);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 350);
  const [typeFilter, setTypeFilter] = useState<string>(defaultType);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [modal, setModal] = useState<{ mode: 'new' } | { mode: 'edit'; id: number } | null>(null);
  const [viewing, setViewing] = useState<TemplateRecord | null>(null);
  const [pendingDelete, setPendingDelete] = useState<TemplateRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let alive = true;
    getTemplatesPage({ page, search: debouncedSearch, status: statusFilter, type: typeFilter, perPage: 10 })
      .then(res => {
        if (!alive) return;
        setItems(res.items);
        setPagination(res.pagination);
        setError('');
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load templates right now.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, debouncedSearch, statusFilter, typeFilter, refreshTick]);

  const reload = () => { setLoading(true); setRefreshTick(t => t + 1); };

  const toggleStatus = async (item: TemplateRecord) => {
    if (busyId !== null) return;
    const next = item.template_status.toLowerCase() === 'active' ? 'Inactive' : 'Active';
    setBusyId(item.id);
    try {
      await updateTemplateStatus(item.id, next);
      setItems(prev => prev.map(row => row.id === item.id ? { ...row, template_status: next } : row));
      notify(`"${item.template_name}" marked ${next.toLowerCase()}.`, 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not update template status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await deleteTemplate(pendingDelete.id);
      setPendingDelete(null);
      notify(res.message || 'Template removed.', res.deactivated ? 'info' : 'success');
      reload();
    } catch (err) {
      notify(errorMessage(err, 'Could not remove template.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Templates</h1>
          <p className={tw.pageSubheading}>
            {hasEmail && hasWhatsApp
              ? 'Design Email HTML layouts and register approved WhatsApp template IDs.'
              : hasEmail
                ? 'Design responsive Email HTML templates.'
                : 'Register approved WhatsApp template IDs.'}
          </p>
        </div>
        <div className={tw.pageHeaderControls}>
          <button type="button" className={tw.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
          <button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
            <Plus size={15} aria-hidden="true" /> New template
          </button>
        </div>
      </header>

      <section className={tw.filterBar} aria-label="Filter templates">
        <div className={tw.searchWrap}>
          <Search size={16} className={tw.searchIcon} aria-hidden="true" />
          <input
            className={tw.searchInput}
            type="search"
            value={searchInput}
            onChange={e => { setSearchInput(e.target.value); setPage(1); }}
            placeholder="Search template name or ID"
            aria-label="Search templates"
          />
          {searchInput && (
            <button type="button" className={tw.searchClear} onClick={() => { setSearchInput(''); setPage(1); }} aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </div>

        {hasEmail && hasWhatsApp && (
          <div className={tw.tabRow} role="group" aria-label="Filter by channel">
            {[
              { value: '', label: 'All types' },
              { value: 'Email', label: 'Email' },
              { value: 'WhatsApp', label: 'WhatsApp' },
            ].map(opt => (
              <button
                key={opt.label}
                type="button"
                className={clsx(tw.tabBtn, typeFilter === opt.value ? tw.tabBtnActive : tw.tabBtnInactive)}
                onClick={() => { setLoading(true); setPage(1); setTypeFilter(opt.value); }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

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
          <LoadingState label="Loading templates…" />
        ) : error && items.length === 0 ? (
          <EmptyState icon={<AlertTriangle size={24} />} title="Could not load templates" message={error} action={<button type="button" className={tw.btnPrimary} onClick={reload}>Retry</button>} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<LayoutTemplate size={24} />}
            title="No templates found"
            message={debouncedSearch || statusFilter || typeFilter ? 'Try adjusting your filters.' : 'Create Email HTML or WhatsApp templates to use in pipelines and campaigns.'}
            action={<button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}><Plus size={15} aria-hidden="true" /> Create template</button>}
          />
        ) : (
          <div className={tw.tableWrap} tabIndex={0} role="region" aria-label="Message templates">
            <table className={clsx(tw.table, 'crm-stack-table')}>
              <thead>
                <tr>
                  <th className={tw.th}>Template</th>
                  <th className={tw.th}>Channel</th>
                  <th className={tw.th}>Identifier</th>
                  <th className={tw.th}>Status</th>
                  <th className={clsx(tw.th, tw.thRight)}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => {
                  const isActive = item.template_status.toLowerCase() === 'active';
                  const isEmail = item.template_type === 'Email';
                  return (
                    <tr key={item.id} className="last:[&>td]:border-b-0">
                      <td data-label="Template" className={tw.td}>
                        <strong className="text-crm-forest-deep">{item.template_name}</strong>
                      </td>
                      <td data-label="Channel" className={tw.td}>
                        <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold', isEmail ? 'bg-[#faf3e4] text-crm-gold-ink' : 'bg-[#ebf4ec] text-crm-booked')}>
                          {isEmail ? <Mail size={12} aria-hidden="true" /> : <MessageSquare size={12} aria-hidden="true" />}
                          {item.template_type}
                        </span>
                      </td>
                      <td data-label="Identifier" className={tw.td}>
                        <span className="font-mono text-xs text-crm-ink-soft">{item.template_id || '—'}</span>
                      </td>
                      <td data-label="Status" className={tw.td}>
                        <button type="button" className="cursor-pointer border-0 bg-transparent p-0" onClick={() => void toggleStatus(item)} disabled={busyId === item.id} title="Click to toggle status">
                          <Badge tone={activeStatusTone(item.template_status)}>{isActive ? 'Active' : 'Inactive'}</Badge>
                        </button>
                      </td>
                      <td className={clsx(tw.td, tw.thRight)}>
                        <div className={tw.rowActions}>
                          <button type="button" className={tw.squareBtn} onClick={() => setViewing(item)} aria-label="Preview template"><Eye size={14} /></button>
                          <button type="button" className={tw.squareBtn} onClick={() => setModal({ mode: 'edit', id: item.id })} aria-label="Edit template"><Pencil size={14} /></button>
                          {isAdmin && (
                            <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger)} onClick={() => setPendingDelete(item)} aria-label="Delete template"><Trash2 size={14} /></button>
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
        <TemplateFormModal
          templateId={modal.mode === 'edit' ? modal.id : 'new'}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); reload(); }}
        />
      )}

      {viewing && (
        <TemplatePreviewModal
          template={viewing}
          onClose={() => setViewing(null)}
          onEdit={() => { const id = viewing.id; setViewing(null); setModal({ mode: 'edit', id }); }}
        />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Remove this template?"
        message={`"${pendingDelete?.template_name || ''}" will be removed (or deactivated if permanent delete is disabled on the server).`}
        confirmLabel="Remove template"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
      />
    </div>
  );
}

function TemplatePreviewModal({
  template,
  onClose,
  onEdit,
}: {
  template: TemplateRecord;
  onClose: () => void;
  onEdit: () => void;
}) {
  const [detail, setDetail] = useState<TemplateRecord>(template);
  const [loading, setLoading] = useState(template.template_type === 'Email' && !template.template_design);
  const [error, setError] = useState('');

  useEffect(() => {
    if (template.template_type !== 'Email') return;
    let alive = true;
    getTemplate(template.id)
      .then(full => {
        if (!alive) return;
        setDetail(full);
        setError('');
      })
      .catch(err => {
        if (alive && !template.template_design) {
          setError(errorMessage(err, 'Could not load template preview.'));
        }
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [template.id, template.template_type, template.template_design]);

  return (
    <Modal title={detail.template_name} eyebrow={`${detail.template_type} template`} size="lg" onClose={onClose}>
      <div className={tw.modalBody}>
        {detail.template_type === 'Email' ? (
          loading ? (
            <LoadingState variant="form" label="Loading template preview…" />
          ) : error ? (
            <div className={tw.formError} role="alert">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : (
            <>
              {detail.template_url && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-crm-line bg-crm-tint px-3.5 py-2.5 text-xs">
                  <span className="truncate font-mono text-crm-ink-soft">{detail.template_url}</span>
                  {/^https?:\/\//i.test(detail.template_url) && (
                    <a href={detail.template_url} target="_blank" rel="noopener noreferrer" className={tw.textLink}>
                      Open webview <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
              {detail.template_design ? (
                <HtmlTemplatePreview html={detail.template_design} title={detail.template_name} />
              ) : (
                <p className={tw.mutedText}>No HTML markup stored for this email template.</p>
              )}
            </>
          )
        ) : (
          <div className="flex flex-col gap-3 rounded-xl border border-[#c8decb] bg-[#ebf4ec] p-4">
            <span className="text-xs font-bold uppercase tracking-[0.1em] text-crm-booked">Approved WhatsApp template ID</span>
            <code className="font-mono text-base font-bold text-crm-forest-deep">{detail.template_id || detail.template_name}</code>
            <p className="m-0 text-xs text-crm-ink-soft">Template copy is managed directly inside your WhatsApp Business provider using this identifier.</p>
          </div>
        )}
      </div>
      <div className={tw.modalFooter}>
        <div className={tw.modalFootActions}>
          <button type="button" className={tw.btnGhost} onClick={onClose}>Close</button>
          <button type="button" className={tw.btnPrimary} onClick={onEdit}>
            <Pencil size={14} aria-hidden="true" /> Edit template
          </button>
        </div>
      </div>
    </Modal>
  );
}

function TemplateFormModal({
  templateId,
  onClose,
  onSaved,
}: {
  templateId: number | 'new';
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = templateId !== 'new';
  const { notify } = useToast();
  const { hasEmail, hasWhatsApp } = useCrmAuth();
  const initialType: TemplateType = !hasEmail && hasWhatsApp ? 'WhatsApp' : 'Email';

  const [name, setName] = useState('');
  const [type, setType] = useState<TemplateType>(initialType);
  const [externalId, setExternalId] = useState('');
  const [url, setUrl] = useState('');
  const [design, setDesign] = useState('');
  const [status, setStatus] = useState('Active');
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    let alive = true;
    getTemplate(templateId)
      .then(t => {
        if (!alive) return;
        setName(t.template_name);
        setType(t.template_type);
        setExternalId(t.template_id);
        setUrl(t.template_url);
        setDesign(t.template_design);
        setStatus(t.template_status);
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load template details.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [templateId, isEdit]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    if (!name.trim()) { setError('Template name is required.'); return; }
    if (type === 'Email') {
      if (!url.trim()) { setError('Preview / webview URL is required for Email templates.'); return; }
      if (!design.replace(/<[^>]*>/g, '').trim() && !design.trim()) { setError('Email HTML design is required.'); return; }
    } else if (!externalId.trim()) {
      setError('WhatsApp provider template ID is required.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const payload = {
        template_name: name,
        template_type: type,
        template_id: type === 'Email' ? name : externalId,
        template_url: type === 'Email' ? url : '',
        template_design: type === 'Email' ? design : '',
        template_status: status,
      };
      if (isEdit) await updateTemplate(templateId, payload);
      else await createTemplate(payload);
      notify(isEdit ? 'Template updated.' : 'Template created.', 'success');
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Could not save template.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={isEdit ? 'Edit template' : 'New template'} eyebrow="Marketing" size="lg" onClose={() => { if (!saving) onClose(); }}>
      {loading ? (
        <div className={tw.modalBody}><LoadingState variant="form" label="Loading template…" /></div>
      ) : (
        <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
          <div className={tw.modalBody}>
            {error && <div className={tw.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}
            <div className={tw.formGridTwo}>
              <label className={tw.field}>
                <span className={tw.fieldLabel}>Template name <em className="not-italic text-crm-terracotta">*</em></span>
                <input className={tw.input} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Wedding Follow-Up" autoFocus />
              </label>

              {hasEmail && hasWhatsApp && (
                <label className={tw.field}>
                  <span className={tw.fieldLabel}>Channel <em className="not-italic text-crm-terracotta">*</em></span>
                  <select className={tw.select} value={type} onChange={e => setType(e.target.value === 'WhatsApp' ? 'WhatsApp' : 'Email')}>
                    <option value="Email">Email</option>
                    <option value="WhatsApp">WhatsApp</option>
                  </select>
                </label>
              )}

              {type === 'Email' ? (
                <>
                  <label className={clsx(tw.field, tw.fieldFull)}>
                    <span className={tw.fieldLabel}>Preview / webview URL <em className="not-italic text-crm-terracotta">*</em></span>
                    <input className={tw.input} type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://example.com/templates/preview.html" />
                  </label>
                  <div className={clsx(tw.field, tw.fieldFull)}>
                    <span className={tw.fieldLabel}>Email HTML design <em className="not-italic text-crm-terracotta">*</em></span>
                    <CrmRichEditor value={design} onChange={setDesign} placeholder="Compose email content or toggle HTML mode…" minHeight={240} disabled={saving} />
                  </div>
                </>
              ) : (
                <label className={clsx(tw.field, tw.fieldFull)}>
                  <span className={tw.fieldLabel}>WhatsApp Template ID <em className="not-italic text-crm-terracotta">*</em></span>
                  <input className={tw.input} value={externalId} onChange={e => setExternalId(e.target.value)} placeholder="Provider-approved template identifier" />
                  <small className={tw.fieldHint}>Email preview URL and HTML markup are automatically cleared for WhatsApp templates.</small>
                </label>
              )}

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
          </div>
          <div className={tw.modalFooter}>
            <div className={tw.modalFootActions}>
              <button type="button" className={tw.btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
              <button type="submit" className={tw.btnPrimary} disabled={saving}>
                {saving && <Spinner size={15} />}
                {saving ? 'Saving…' : isEdit ? 'Update template' : 'Create template'}
              </button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
