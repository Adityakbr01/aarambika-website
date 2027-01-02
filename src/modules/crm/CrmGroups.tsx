import { useEffect, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  Boxes,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { PaginationMeta } from '../../lib/api';
import {
  createGroup,
  deleteGroup,
  getGroup,
  getGroupsPage,
  updateGroup,
  updateGroupStatus,
  type GroupRecord,
} from './crmMarketingApi';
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

export default function CrmGroups() {
  const { notify } = useToast();
  const { isAdmin } = useCrmAuth();
  const [items, setItems] = useState<GroupRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(EMPTY_PAGE);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 350);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [modal, setModal] = useState<{ mode: 'new' } | { mode: 'edit'; id: number; initial?: GroupRecord } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<GroupRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let alive = true;
    getGroupsPage({ page, search: debouncedSearch, status: statusFilter, perPage: 10 })
      .then(res => {
        if (!alive) return;
        setItems(res.items);
        setPagination(res.pagination);
        setError('');
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load groups right now.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, debouncedSearch, statusFilter, refreshTick]);

  const reload = () => { setLoading(true); setRefreshTick(t => t + 1); };

  const toggleStatus = async (group: GroupRecord) => {
    if (busyId !== null) return;
    const next = group.group_status.toLowerCase() === 'active' ? 'Inactive' : 'Active';
    setBusyId(group.id);
    try {
      await updateGroupStatus(group.id, next);
      setItems(prev => prev.map(row => row.id === group.id ? { ...row, group_status: next } : row));
      notify(`"${group.group_name}" marked ${next.toLowerCase()}.`, 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not update group status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await deleteGroup(pendingDelete.id);
      setPendingDelete(null);
      notify(res.message || 'Group removed.', res.deactivated ? 'info' : 'success');
      reload();
    } catch (err) {
      notify(errorMessage(err, 'Could not remove group.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Groups</h1>
          <p className={tw.pageSubheading}>Segment audience lists for Email and WhatsApp campaigns.</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <button type="button" className={tw.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
          <button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
            <Plus size={15} aria-hidden="true" /> New group
          </button>
        </div>
      </header>

      <section className={tw.filterBar} aria-label="Filter groups">
        <div className={tw.searchWrap}>
          <Search size={16} className={tw.searchIcon} aria-hidden="true" />
          <input
            className={tw.searchInput}
            type="search"
            value={searchInput}
            onChange={e => { setSearchInput(e.target.value); setPage(1); }}
            placeholder="Search groups"
            aria-label="Search groups"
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
          <LoadingState label="Loading groups…" />
        ) : error && items.length === 0 ? (
          <EmptyState icon={<AlertTriangle size={24} />} title="Could not load groups" message={error} action={<button type="button" className={tw.btnPrimary} onClick={reload}>Retry</button>} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Boxes size={24} />}
            title="No audience groups yet"
            message={debouncedSearch || statusFilter ? 'No groups match your filter.' : 'Create groups such as Wedding Leads, Past Guests or Corporate Clients.'}
            action={<button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}><Plus size={15} aria-hidden="true" /> Create group</button>}
          />
        ) : (
          <div className={tw.tableWrap} tabIndex={0} role="region" aria-label="Audience groups">
            <table className={clsx(tw.table, 'crm-stack-table')}>
              <thead>
                <tr>
                  <th className={tw.th}>Group name</th>
                  <th className={tw.th}>Status</th>
                  <th className={clsx(tw.th, tw.thRight)}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(group => {
                  const isActive = group.group_status.toLowerCase() === 'active';
                  return (
                    <tr key={group.id} className="last:[&>td]:border-b-0">
                      <td data-label="Group name" className={tw.td}>
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-crm-forest-soft text-crm-forest" aria-hidden="true">
                            <Boxes size={15} />
                          </span>
                          <strong className="font-bold text-crm-forest-deep">{group.group_name}</strong>
                        </div>
                      </td>
                      <td data-label="Status" className={tw.td}>
                        <button type="button" className="cursor-pointer border-0 bg-transparent p-0" onClick={() => void toggleStatus(group)} disabled={busyId === group.id} title="Click to toggle status">
                          <Badge tone={activeStatusTone(group.group_status)}>{isActive ? 'Active' : 'Inactive'}</Badge>
                        </button>
                      </td>
                      <td className={clsx(tw.td, tw.thRight)}>
                        <div className={tw.rowActions}>
                          <button type="button" className={tw.squareBtn} onClick={() => setModal({ mode: 'edit', id: group.id, initial: group })} aria-label={`Edit ${group.group_name}`}>
                            <Pencil size={14} />
                          </button>
                          {isAdmin && (
                            <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger)} onClick={() => setPendingDelete(group)} aria-label={`Delete ${group.group_name}`}>
                              <Trash2 size={14} />
                            </button>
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
        <GroupFormModal
          groupId={modal.mode === 'edit' ? modal.id : 'new'}
          initial={modal.mode === 'edit' ? modal.initial : undefined}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); reload(); }}
        />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Remove this group?"
        message={`"${pendingDelete?.group_name || ''}" will be removed (or deactivated if permanent delete is disabled on the server).`}
        confirmLabel="Remove group"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
      />
    </div>
  );
}

function GroupFormModal({
  groupId,
  initial,
  onClose,
  onSaved,
}: {
  groupId: number | 'new';
  initial?: GroupRecord;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = groupId !== 'new';
  const { notify } = useToast();
  const [name, setName] = useState(initial?.group_name || '');
  const [status, setStatus] = useState(initial?.group_status || 'Active');
  const [loading, setLoading] = useState(isEdit && !initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    let alive = true;
    getGroup(groupId)
      .then(g => {
        if (!alive) return;
        setName(g.group_name);
        setStatus(g.group_status);
      })
      .catch(err => { if (alive && !initial) setError(errorMessage(err, 'Could not load group details.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [groupId, isEdit, initial]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    if (!name.trim()) {
      setError('Enter a group name.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      if (isEdit) await updateGroup(groupId, { name, status });
      else await createGroup(name);
      notify(isEdit ? 'Group updated.' : 'Group created.', 'success');
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Could not save group.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={isEdit ? 'Edit group' : 'New group'} eyebrow="Marketing" size="sm" onClose={() => { if (!saving) onClose(); }}>
      {loading ? (
        <div className={tw.modalBody}><LoadingState variant="form" label="Loading group…" /></div>
      ) : (
        <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
          <div className={tw.modalBody}>
            {error && <div className={tw.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}
            <label className={tw.field}>
              <span className={tw.fieldLabel}>Group name <em className="not-italic text-crm-terracotta">*</em></span>
              <input className={tw.input} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Wedding Enquiries 2027" autoFocus />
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
          <div className={tw.modalFooter}>
            <div className={tw.modalFootActions}>
              <button type="button" className={tw.btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
              <button type="submit" className={tw.btnPrimary} disabled={saving}>
                {saving && <Spinner size={15} />}
                {saving ? 'Saving…' : isEdit ? 'Update group' : 'Create group'}
              </button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
