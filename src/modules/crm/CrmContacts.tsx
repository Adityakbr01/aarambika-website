import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { PaginationMeta } from '../../lib/api';
import {
  CONTACT_TEMPLATE_URL,
  createContact,
  deleteContact,
  getActiveGroups,
  getContact,
  getContactsPage,
  importContacts,
  updateContact,
  updateContactStatus,
  type ContactRecord,
  type GroupRecord,
} from './crmMarketingApi';
import { useCrmAuth } from './crmAuth';
import { activeStatusTone, errorMessage, initials } from './crmUtils';
import {
  Badge,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  Modal,
  MultiSelectChips,
  Pagination,
  Spinner,
  tw,
  useDebouncedValue,
  useToast,
} from './crmUi';

const EMPTY_PAGE: PaginationMeta = { currentPage: 1, lastPage: 1, perPage: 10, total: 0, from: null, to: null };

export default function CrmContacts() {
  const { notify } = useToast();
  const { isAdmin, hasEmail, hasWhatsApp } = useCrmAuth();
  const [items, setItems] = useState<ContactRecord[]>([]);
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(EMPTY_PAGE);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 350);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [modal, setModal] = useState<{ mode: 'new' } | { mode: 'edit'; id: number; initial?: ContactRecord } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [viewing, setViewing] = useState<ContactRecord | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ContactRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void getActiveGroups().then(setGroups).catch(() => { /* non-fatal */ });
  }, []);

  useEffect(() => {
    let alive = true;
    getContactsPage({ page, search: debouncedSearch, status: statusFilter, perPage: 10 })
      .then(res => {
        if (!alive) return;
        setItems(res.items);
        setPagination(res.pagination);
        setError('');
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load contacts right now.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, debouncedSearch, statusFilter, refreshTick]);

  const reload = () => { setLoading(true); setRefreshTick(t => t + 1); };
  const groupMap = useMemo(() => new Map(groups.map(g => [g.id, g.group_name])), [groups]);

  const resolveGroupNames = (c: ContactRecord): string[] => {
    if (c.group_names.length) return c.group_names;
    return c.group_ids.map(id => groupMap.get(id) || `Group #${id}`);
  };

  const toggleStatus = async (item: ContactRecord) => {
    if (busyId !== null) return;
    const next = item.contact_status.toLowerCase() === 'active' ? 'Inactive' : 'Active';
    setBusyId(item.id);
    try {
      await updateContactStatus(item.id, next);
      setItems(prev => prev.map(row => row.id === item.id ? { ...row, contact_status: next } : row));
      notify(`"${item.contact_name}" marked ${next.toLowerCase()}.`, 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not update contact status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await deleteContact(pendingDelete.id);
      setPendingDelete(null);
      notify(res.message || 'Contact removed.', res.deactivated ? 'info' : 'success');
      reload();
    } catch (err) {
      notify(errorMessage(err, 'Could not remove contact.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Contacts</h1>
          <p className={tw.pageSubheading}>Manage marketing contacts, group memberships and bulk Excel imports.</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <button type="button" className={tw.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
          <button type="button" className={tw.btnGoldOutline} onClick={() => setImportOpen(true)}>
            <FileSpreadsheet size={15} aria-hidden="true" /> Import Excel
          </button>
          <button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
            <Plus size={15} aria-hidden="true" /> Add contact
          </button>
        </div>
      </header>

      <section className={tw.filterBar} aria-label="Filter contacts">
        <div className={tw.searchWrap}>
          <Search size={16} className={tw.searchIcon} aria-hidden="true" />
          <input
            className={tw.searchInput}
            type="search"
            value={searchInput}
            onChange={e => { setSearchInput(e.target.value); setPage(1); }}
            placeholder="Search name, mobile or email"
            aria-label="Search contacts"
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
          <LoadingState label="Loading contacts…" />
        ) : error && items.length === 0 ? (
          <EmptyState icon={<AlertTriangle size={24} />} title="Could not load contacts" message={error} action={<button type="button" className={tw.btnPrimary} onClick={reload}>Retry</button>} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Users size={24} />}
            title="No contacts found"
            message={debouncedSearch || statusFilter ? 'No contacts match your filter.' : 'Add contacts manually or bulk import from an Excel/CSV spreadsheet.'}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" className={tw.btnSoft} onClick={() => setImportOpen(true)}><FileSpreadsheet size={15} aria-hidden="true" /> Import Excel</button>
                <button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}><Plus size={15} aria-hidden="true" /> Add contact</button>
              </div>
            }
          />
        ) : (
          <div className={tw.tableWrap} tabIndex={0} role="region" aria-label="Contacts directory">
            <table className={clsx(tw.table, 'crm-stack-table')}>
              <thead>
                <tr>
                  <th className={tw.th}>Contact</th>
                  {hasWhatsApp && <th className={tw.th}>Mobile</th>}
                  {hasEmail && <th className={tw.th}>Email</th>}
                  <th className={tw.th}>Groups</th>
                  <th className={tw.th}>Status</th>
                  <th className={clsx(tw.th, tw.thRight)}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => {
                  const isActive = item.contact_status.toLowerCase() === 'active';
                  const gNames = resolveGroupNames(item);
                  return (
                    <tr key={item.id} className="last:[&>td]:border-b-0">
                      <td data-label="Contact" className={tw.td}>
                        <div className="flex items-center gap-2.5">
                          <span className={tw.avatarSm} aria-hidden="true">{initials(item.contact_name)}</span>
                          <div className="min-w-0">
                            <strong className="block truncate font-bold text-crm-forest-deep">{item.contact_name}</strong>
                            {item.contact_address && <small className={clsx(tw.mutedText, 'block max-w-[200px] truncate')}>{item.contact_address}</small>}
                          </div>
                        </div>
                      </td>
                      {hasWhatsApp && <td data-label="Mobile" className={tw.td}>{item.contact_mobile || '—'}</td>}
                      {hasEmail && <td data-label="Email" className={tw.td}>{item.contact_email || '—'}</td>}
                      <td data-label="Groups" className={tw.td}>
                        {gNames.length ? (
                          <div className={tw.hallChips}>
                            {gNames.slice(0, 3).map(name => <span key={name} className={tw.hallChip}>{name}</span>)}
                            {gNames.length > 3 && <span className={tw.softPill}>+{gNames.length - 3}</span>}
                          </div>
                        ) : <span className={tw.mutedText}>None</span>}
                      </td>
                      <td data-label="Status" className={tw.td}>
                        <button type="button" className="cursor-pointer border-0 bg-transparent p-0" onClick={() => void toggleStatus(item)} disabled={busyId === item.id} title="Click to toggle status">
                          <Badge tone={activeStatusTone(item.contact_status)}>{isActive ? 'Active' : 'Inactive'}</Badge>
                        </button>
                      </td>
                      <td className={clsx(tw.td, tw.thRight)}>
                        <div className={tw.rowActions}>
                          <button type="button" className={tw.squareBtn} onClick={() => setViewing(item)} aria-label="View contact"><Eye size={14} /></button>
                          <button type="button" className={tw.squareBtn} onClick={() => setModal({ mode: 'edit', id: item.id, initial: item })} aria-label="Edit contact"><Pencil size={14} /></button>
                          {isAdmin && (
                            <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger)} onClick={() => setPendingDelete(item)} aria-label="Delete contact"><Trash2 size={14} /></button>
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
        <ContactFormModal
          contactId={modal.mode === 'edit' ? modal.id : 'new'}
          initial={modal.mode === 'edit' ? modal.initial : undefined}
          groups={groups}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); reload(); }}
        />
      )}

      {importOpen && (
        <ContactImportModal onClose={() => setImportOpen(false)} onImported={() => { setImportOpen(false); reload(); }} />
      )}

      {viewing && (
        <Modal title={viewing.contact_name} eyebrow="Contact details" size="sm" onClose={() => setViewing(null)}>
          <div className={tw.modalBody}>
            <div className="flex flex-col gap-2 text-[13px] text-crm-ink-soft">
              {hasWhatsApp && (
                <p className="m-0 inline-flex items-center gap-2"><Phone size={14} className="text-crm-gold-ink" aria-hidden="true" /> {viewing.contact_mobile || '—'}</p>
              )}
              {hasEmail && (
                <p className="m-0 inline-flex items-center gap-2"><Mail size={14} className="text-crm-gold-ink" aria-hidden="true" /> {viewing.contact_email || '—'}</p>
              )}
              {viewing.contact_address && (
                <p className="m-0 inline-flex items-start gap-2"><MapPin size={14} className="mt-0.5 flex-none text-crm-gold-ink" aria-hidden="true" /> {viewing.contact_address}</p>
              )}
            </div>
            <div>
              <p className="mb-1.5 text-xs font-bold text-crm-muted">Assigned groups</p>
              <div className={tw.hallChips}>
                {resolveGroupNames(viewing).length
                  ? resolveGroupNames(viewing).map(name => <span key={name} className={tw.hallChip}>{name}</span>)
                  : <span className={tw.mutedText}>No groups assigned</span>}
              </div>
            </div>
          </div>
        </Modal>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Remove this contact?"
        message={`"${pendingDelete?.contact_name || ''}" will be removed (or deactivated if permanent delete is disabled on the server).`}
        confirmLabel="Remove contact"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
      />
    </div>
  );
}

function ContactFormModal({
  contactId,
  initial,
  groups,
  onClose,
  onSaved,
}: {
  contactId: number | 'new';
  initial?: ContactRecord;
  groups: GroupRecord[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = contactId !== 'new';
  const { notify } = useToast();
  const { hasEmail, hasWhatsApp } = useCrmAuth();
  const [name, setName] = useState(initial?.contact_name || '');
  const [email, setEmail] = useState(initial?.contact_email || '');
  const [mobile, setMobile] = useState(initial?.contact_mobile || '');
  const [address, setAddress] = useState(initial?.contact_address || '');
  const [groupIds, setGroupIds] = useState<string[]>(() => (initial?.group_ids || []).map(String));
  const [status, setStatus] = useState(initial?.contact_status || 'Active');
  const [loading, setLoading] = useState(isEdit && !initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    let alive = true;
    getContact(contactId)
      .then(c => {
        if (!alive) return;
        setName(c.contact_name);
        setEmail(c.contact_email);
        setMobile(c.contact_mobile);
        setAddress(c.contact_address);
        setGroupIds(c.group_ids.map(String));
        setStatus(c.contact_status);
      })
      .catch(err => { if (alive && !initial) setError(errorMessage(err, 'Could not load contact details.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [contactId, isEdit, initial]);

  const groupOptions = useMemo(() => groups.map(g => ({ value: String(g.id), label: g.group_name })), [groups]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    if (!name.trim()) { setError('Contact name is required.'); return; }
    if (hasWhatsApp && !mobile.trim()) { setError('Mobile number is required.'); return; }
    if (!hasWhatsApp && hasEmail && !email.trim()) { setError('Email address is required.'); return; }
    if (groupIds.length === 0) { setError('Select at least one group for this contact.'); return; }
    setError('');
    setSaving(true);
    try {
      const payload = {
        contact_name: name,
        contact_email: email,
        contact_mobile: mobile,
        contact_address: address,
        group_ids: groupIds.map(Number).filter(n => Number.isFinite(n) && n > 0),
        contact_status: status,
      };
      if (isEdit) await updateContact(contactId, payload);
      else await createContact(payload);
      notify(isEdit ? 'Contact updated.' : 'Contact added.', 'success');
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Could not save contact.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={isEdit ? 'Edit contact' : 'Add contact'} eyebrow="Marketing" size="md" onClose={() => { if (!saving) onClose(); }}>
      {loading ? (
        <div className={tw.modalBody}><LoadingState variant="form" label="Loading contact…" /></div>
      ) : (
        <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
          <div className={tw.modalBody}>
            {error && <div className={tw.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}
            <div className={tw.formGridTwo}>
              <label className={clsx(tw.field, tw.fieldFull)}>
                <span className={tw.fieldLabel}>Full name <em className="not-italic text-crm-terracotta">*</em></span>
                <input className={tw.input} value={name} onChange={e => setName(e.target.value)} placeholder="Contact full name" autoFocus />
              </label>
              {hasWhatsApp && (
                <label className={tw.field}>
                  <span className={tw.fieldLabel}>Mobile number <em className="not-italic text-crm-terracotta">*</em></span>
                  <input className={tw.input} value={mobile} onChange={e => setMobile(e.target.value)} placeholder="+91 98XXXXXXXX" />
                </label>
              )}
              {hasEmail && (
                <label className={tw.field}>
                  <span className={tw.fieldLabel}>Email address {!hasWhatsApp && <em className="not-italic text-crm-terracotta">*</em>}</span>
                  <input className={tw.input} type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" />
                </label>
              )}
              <label className={clsx(tw.field, tw.fieldFull)}>
                <span className={tw.fieldLabel}>Address <small className="font-medium text-crm-soft">Optional</small></span>
                <textarea className={tw.textarea} rows={2} value={address} onChange={e => setAddress(e.target.value)} placeholder="City or street address" />
              </label>
              <div className={clsx(tw.field, tw.fieldFull)}>
                <span className={tw.fieldLabelRow}>
                  <span className={tw.fieldLabel}>Groups <em className="not-italic text-crm-terracotta">*</em></span>
                  <small className={groupIds.length ? 'text-[11px] font-bold text-crm-booked' : 'text-[11px] font-bold text-crm-danger'}>
                    {groupIds.length ? `${groupIds.length} selected` : 'Select at least 1'}
                  </small>
                </span>
                <MultiSelectChips options={groupOptions} values={groupIds} onChange={setGroupIds} emptyMessage="Create an active group first under Marketing → Groups." />
              </div>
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
                {saving ? 'Saving…' : isEdit ? 'Update contact' : 'Save contact'}
              </button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}

function ContactImportModal({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const { notify } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const acceptFile = (chosen?: File | null) => {
    if (!chosen) return;
    const lower = chosen.name.toLowerCase();
    if (!['.xlsx', '.xls', '.csv'].some(ext => lower.endsWith(ext))) {
      setError('Select a valid Excel or CSV file (.xlsx, .xls, .csv).');
      return;
    }
    if (chosen.size > 20 * 1024 * 1024) {
      setError('File size exceeds the 20 MB limit.');
      return;
    }
    setError('');
    setFile(chosen);
  };

  const onDrag = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(event.type === 'dragenter' || event.type === 'dragover');
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    acceptFile(event.dataTransfer.files?.[0]);
  };

  const onFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    acceptFile(event.target.files?.[0]);
    event.target.value = '';
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file || uploading) {
      setError('Choose a spreadsheet file before importing.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      await importContacts(file);
      notify('Contacts imported successfully.', 'success');
      onImported();
    } catch (err) {
      setError(errorMessage(err, 'Could not import contacts. Verify the spreadsheet matches the template format.'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal title="Import contacts" eyebrow="Bulk upload" size="sm" onClose={() => { if (!uploading) onClose(); }}>
      <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
        <div className={tw.modalBody}>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-crm-line bg-crm-tint p-3">
            <div className="min-w-0">
              <strong className="block text-xs font-bold text-crm-forest-deep">Excel sample template</strong>
              <small className={tw.mutedText}>Use the official column format.</small>
            </div>
            <a href={CONTACT_TEMPLATE_URL} target="_blank" rel="noopener noreferrer" download className={tw.btnSoftSm}>
              <Download size={13} aria-hidden="true" /> Template
            </a>
          </div>

          <input ref={inputRef} type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={onFileInput} />

          {file ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#c8decb] bg-[#ebf4ec] p-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <FileText size={18} className="flex-none text-crm-booked" aria-hidden="true" />
                <div className="min-w-0">
                  <strong className="block truncate text-xs font-bold text-crm-forest-deep">{file.name}</strong>
                  <small className={tw.mutedText}>{(file.size / 1024).toFixed(1)} KB</small>
                </div>
              </div>
              <button type="button" className={tw.squareBtn} onClick={() => setFile(null)} aria-label="Remove file"><X size={14} /></button>
            </div>
          ) : (
            <div
              onDragEnter={onDrag}
              onDragOver={onDrag}
              onDragLeave={onDrag}
              onDrop={onDrop}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
              className={clsx(
                'flex cursor-pointer flex-col items-center gap-2 rounded-xl border-[1.5px] border-dashed p-7 text-center transition',
                dragActive ? 'border-crm-forest bg-crm-forest-soft' : 'border-crm-line-strong bg-crm-tint hover:border-crm-forest',
              )}
            >
              <Upload size={22} className="text-crm-gold-ink" aria-hidden="true" />
              <strong className="text-[13px] font-bold text-crm-forest-deep">Drop Excel/CSV file here or browse</strong>
              <small className={tw.mutedText}>Supported: .xlsx, .xls, .csv (max 20 MB)</small>
            </div>
          )}

          {error && <div className={tw.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}
        </div>
        <div className={tw.modalFooter}>
          <div className={tw.modalFootActions}>
            <button type="button" className={tw.btnGhost} onClick={onClose} disabled={uploading}>Cancel</button>
            <button type="submit" className={tw.btnPrimary} disabled={uploading || !file}>
              {uploading && <Spinner size={15} />}
              {uploading ? 'Importing…' : 'Upload & import'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
