import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  Building2,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { noImageUrl, resolveImageUrl, type PaginationMeta } from '../../lib/api';
import {
  createClient,
  deleteClient,
  getClient,
  getClientsPage,
  updateClient,
  updateClientStatus,
  type ClientRecord,
} from './crmContentApi';
import { useCrmAuth } from './crmAuth';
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

export default function CrmClients() {
  const { notify } = useToast();
  const { isAdmin } = useCrmAuth();
  const [items, setItems] = useState<ClientRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(EMPTY_PAGE);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 350);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [modal, setModal] = useState<{ mode: 'new' } | { mode: 'edit'; id: number; initial?: ClientRecord } | null>(null);
  const [viewing, setViewing] = useState<ClientRecord | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ClientRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let alive = true;
    getClientsPage({ page, search: debouncedSearch, status: statusFilter, perPage: 10 })
      .then(res => {
        if (!alive) return;
        setItems(res.items);
        setPagination(res.pagination);
        setError('');
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load clients right now.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, debouncedSearch, statusFilter, refreshTick]);

  const reload = () => { setLoading(true); setRefreshTick(t => t + 1); };

  const toggleStatus = async (item: ClientRecord) => {
    if (busyId !== null) return;
    const next = item.clients_status.toLowerCase() === 'active' ? 'Inactive' : 'Active';
    setBusyId(item.id);
    try {
      await updateClientStatus(item.id, next);
      setItems(prev => prev.map(row => row.id === item.id ? { ...row, clients_status: next } : row));
      notify(`"${item.clients_name}" marked ${next.toLowerCase()}.`, 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not update client status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await deleteClient(pendingDelete.id);
      setPendingDelete(null);
      notify(res.message || 'Client removed.', res.deactivated ? 'info' : 'success');
      reload();
    } catch (err) {
      notify(errorMessage(err, 'Could not delete client.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const logoSrc = (item: ClientRecord) =>
    resolveImageUrl(item.clients_image, 'Client', noImageUrl());

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Clients</h1>
          <p className={tw.pageSubheading}>Manage client brands and partner logos displayed on the website.</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <button type="button" className={tw.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
          <button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
            <Plus size={15} aria-hidden="true" /> Add client
          </button>
        </div>
      </header>

      <section className={tw.filterBar} aria-label="Filter clients">
        <div className={tw.searchWrap}>
          <Search size={16} className={tw.searchIcon} aria-hidden="true" />
          <input
            className={tw.searchInput}
            type="search"
            value={searchInput}
            onChange={e => { setSearchInput(e.target.value); setPage(1); }}
            placeholder="Search clients"
            aria-label="Search clients"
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
          <LoadingState label="Loading clients…" />
        ) : error && items.length === 0 ? (
          <EmptyState icon={<AlertTriangle size={24} />} title="Could not load clients" message={error} action={<button type="button" className={tw.btnPrimary} onClick={reload}>Retry</button>} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Building2 size={24} />}
            title="No clients added yet"
            message={debouncedSearch || statusFilter ? 'No clients match your filter.' : 'Add client logos and organization names to showcase trust.'}
            action={<button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}><Plus size={15} aria-hidden="true" /> Add client</button>}
          />
        ) : (
          <div className={tw.tableWrap} tabIndex={0} role="region" aria-label="Clients list">
            <table className={clsx(tw.table, 'crm-stack-table')}>
              <thead>
                <tr>
                  <th className={tw.th}>Client</th>
                  <th className={tw.th}>Status</th>
                  <th className={clsx(tw.th, tw.thRight)}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => {
                  const isActive = item.clients_status.toLowerCase() === 'active';
                  return (
                    <tr key={item.id} className="last:[&>td]:border-b-0">
                      <td data-label="Client" className={tw.td}>
                        <div className="flex items-center gap-3">
                          <img
                            src={logoSrc(item)}
                            alt={item.clients_name}
                            className="h-10 w-14 flex-none rounded-lg border border-crm-line bg-crm-bg object-contain p-1"
                            onError={e => { e.currentTarget.src = noImageUrl(); }}
                          />
                          <strong className="font-bold text-crm-forest-deep">{item.clients_name}</strong>
                        </div>
                      </td>
                      <td data-label="Status" className={tw.td}>
                        <button type="button" className="cursor-pointer border-0 bg-transparent p-0" onClick={() => void toggleStatus(item)} disabled={busyId === item.id} title="Click to toggle status">
                          <Badge tone={activeStatusTone(item.clients_status)}>{isActive ? 'Active' : 'Inactive'}</Badge>
                        </button>
                      </td>
                      <td className={clsx(tw.td, tw.thRight)}>
                        <div className={tw.rowActions}>
                          <button type="button" className={tw.squareBtn} onClick={() => setViewing(item)} aria-label="View client"><Eye size={14} /></button>
                          <button type="button" className={tw.squareBtn} onClick={() => setModal({ mode: 'edit', id: item.id, initial: item })} aria-label="Edit client"><Pencil size={14} /></button>
                          {isAdmin && (
                            <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger)} onClick={() => setPendingDelete(item)} aria-label="Delete client"><Trash2 size={14} /></button>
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
        <ClientFormModal
          clientId={modal.mode === 'edit' ? modal.id : 'new'}
          initial={modal.mode === 'edit' ? modal.initial : undefined}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); reload(); }}
        />
      )}

      {viewing && (
        <Modal title={viewing.clients_name} eyebrow="Client logo" size="sm" onClose={() => setViewing(null)}>
          <div className={tw.modalBody}>
            <div className="flex items-center justify-center rounded-xl border border-crm-line bg-crm-tint p-6">
              <img
                src={logoSrc(viewing)}
                alt={viewing.clients_name}
                className="max-h-40 w-auto object-contain"
                onError={e => { e.currentTarget.src = noImageUrl(); }}
              />
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className={tw.mutedText}>Status</span>
              <Badge tone={activeStatusTone(viewing.clients_status)}>{viewing.clients_status}</Badge>
            </div>
          </div>
        </Modal>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this client?"
        message={`"${pendingDelete?.clients_name || ''}" will be removed (or deactivated if permanent delete is disabled on the server).`}
        confirmLabel="Remove client"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
      />
    </div>
  );
}

function ClientFormModal({
  clientId,
  initial,
  onClose,
  onSaved,
}: {
  clientId: number | 'new';
  initial?: ClientRecord;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = clientId !== 'new';
  const { notify } = useToast();
  const [name, setName] = useState(initial?.clients_name || '');
  const [status, setStatus] = useState(initial?.clients_status || 'Active');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState(() => initial?.clients_image ? resolveImageUrl(initial.clients_image, 'Client', '') : '');
  const [loading, setLoading] = useState(isEdit && !initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    let alive = true;
    getClient(clientId)
      .then(client => {
        if (!alive) return;
        setName(client.clients_name);
        setStatus(client.clients_status);
        if (client.clients_image) setPreview(resolveImageUrl(client.clients_image, 'Client', ''));
      })
      .catch(err => { if (alive && !initial) setError(errorMessage(err, 'Could not load client details.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [clientId, isEdit, initial]);

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    if (!chosen || !chosen.type.startsWith('image/')) return;
    setFile(chosen);
    setPreview(URL.createObjectURL(chosen));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    if (!name.trim()) {
      setError('Enter the client name.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      if (isEdit) await updateClient(clientId, { name, file, status });
      else await createClient({ name, file });
      notify(isEdit ? 'Client updated.' : 'Client added.', 'success');
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Could not save client.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={isEdit ? 'Edit client' : 'Add client'} eyebrow="Content" size="sm" onClose={() => { if (!saving) onClose(); }}>
      {loading ? (
        <div className={tw.modalBody}><LoadingState variant="form" label="Loading client…" /></div>
      ) : (
        <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
          <div className={tw.modalBody}>
            {error && <div className={tw.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}
            <label className={tw.field}>
              <span className={tw.fieldLabel}>Client name <em className="not-italic text-crm-terracotta">*</em></span>
              <input className={tw.input} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Mysore Heritage Events" autoFocus />
            </label>
            <div className="flex items-center gap-3.5 rounded-xl border border-crm-line bg-crm-tint p-3">
              <div className="grid h-14 w-16 flex-none place-items-center overflow-hidden rounded-lg border border-crm-line bg-white p-1 text-crm-muted">
                {preview ? <img src={preview} alt="Logo preview" className="h-full w-full object-contain" /> : <Building2 size={20} />}
              </div>
              <label className={clsx(tw.btnSoftSm, 'cursor-pointer')}>
                <Upload size={14} aria-hidden="true" /> {preview ? 'Replace logo' : 'Upload logo'}
                <input type="file" accept="image/*" className="sr-only" onChange={handleFile} />
              </label>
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
          <div className={tw.modalFooter}>
            <div className={tw.modalFootActions}>
              <button type="button" className={tw.btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
              <button type="submit" className={tw.btnPrimary} disabled={saving}>
                {saving && <Spinner size={15} />}
                {saving ? 'Saving…' : isEdit ? 'Update client' : 'Save client'}
              </button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
