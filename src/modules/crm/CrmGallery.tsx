import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  Eye,
  Images,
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
  createGalleryItem,
  deleteGalleryItem,
  getGalleriesPage,
  updateGalleryItem,
  updateGalleryStatus,
  type GalleryRecord,
} from './crmContentApi';
import { useCrmAuth } from './crmAuth';
import { activeStatusTone, errorMessage, formatDate } from './crmUtils';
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

const EMPTY_PAGE: PaginationMeta = { currentPage: 1, lastPage: 1, perPage: 12, total: 0, from: null, to: null };

export default function CrmGallery() {
  const { notify } = useToast();
  const { isAdmin } = useCrmAuth();
  const [items, setItems] = useState<GalleryRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(EMPTY_PAGE);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 350);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editing, setEditing] = useState<GalleryRecord | null>(null);
  const [viewing, setViewing] = useState<GalleryRecord | null>(null);
  const [pendingDelete, setPendingDelete] = useState<GalleryRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let alive = true;
    getGalleriesPage({ page, search: debouncedSearch, status: statusFilter, perPage: 12 })
      .then(res => {
        if (!alive) return;
        setItems(res.items);
        setPagination(res.pagination);
        setError('');
      })
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load gallery photos right now.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, debouncedSearch, statusFilter, refreshTick]);

  const reload = () => { setLoading(true); setRefreshTick(t => t + 1); };

  const toggleStatus = async (item: GalleryRecord) => {
    if (busyId !== null) return;
    const next = item.gallery_status.toLowerCase() === 'active' ? 'Inactive' : 'Active';
    setBusyId(item.id);
    try {
      await updateGalleryStatus(item.id, next);
      setItems(prev => prev.map(row => row.id === item.id ? { ...row, gallery_status: next } : row));
      notify(`Photo #${item.id} marked ${next.toLowerCase()}.`, 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not update photo status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await deleteGalleryItem(pendingDelete.id);
      setPendingDelete(null);
      notify(res.message || 'Gallery photo removed.', res.deactivated ? 'info' : 'success');
      reload();
    } catch (err) {
      notify(errorMessage(err, 'Could not delete gallery photo.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const resolvePhoto = (item: GalleryRecord) =>
    resolveImageUrl(item.gallery_image, 'Gallery', noImageUrl());

  return (
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Blogs gallery</h1>
          <p className={tw.pageSubheading}>Upload and curate editorial photos, showcase assets and blog visuals.</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <button type="button" className={tw.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
          <button type="button" className={tw.btnPrimary} onClick={() => setUploadOpen(true)}>
            <Plus size={15} aria-hidden="true" /> Upload photos
          </button>
        </div>
      </header>

      <section className={tw.filterBar} aria-label="Filter gallery photos">
        <div className={tw.searchWrap}>
          <Search size={16} className={tw.searchIcon} aria-hidden="true" />
          <input
            className={tw.searchInput}
            type="search"
            value={searchInput}
            onChange={e => { setSearchInput(e.target.value); setPage(1); }}
            placeholder="Search gallery"
            aria-label="Search gallery"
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

      {loading ? (
        <section className={tw.card}><LoadingState variant="cards" label="Loading gallery photos…" /></section>
      ) : error && items.length === 0 ? (
        <section className={tw.card}>
          <EmptyState icon={<AlertTriangle size={24} />} title="Could not load gallery" message={error} action={<button type="button" className={tw.btnPrimary} onClick={reload}>Retry</button>} />
        </section>
      ) : items.length === 0 ? (
        <section className={tw.card}>
          <EmptyState
            icon={<Images size={24} />}
            title="No gallery photos yet"
            message={debouncedSearch || statusFilter ? 'No photos match your filter.' : 'Upload one or multiple showcase photos to populate your editorial gallery.'}
            action={<button type="button" className={tw.btnPrimary} onClick={() => setUploadOpen(true)}><Upload size={15} aria-hidden="true" /> Upload photos</button>}
          />
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-label="Gallery grid">
          {items.map(item => {
            const src = resolvePhoto(item);
            const isActive = item.gallery_status.toLowerCase() === 'active';
            return (
              <article key={item.id} className="flex flex-col overflow-hidden rounded-2xl border border-crm-line bg-crm-surface shadow-crm">
                <button
                  type="button"
                  onClick={() => setViewing(item)}
                  className="group relative aspect-[4/3] w-full overflow-hidden bg-crm-bg text-left"
                  aria-label={`Preview photo ${item.id}`}
                >
                  <img
                    src={src}
                    alt={`Gallery item #${item.id}`}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    onError={e => { e.currentTarget.src = noImageUrl(); }}
                  />
                </button>
                <div className="flex items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <button type="button" className="cursor-pointer border-0 bg-transparent p-0" onClick={() => void toggleStatus(item)} disabled={busyId === item.id} title="Click to toggle status">
                      <Badge tone={activeStatusTone(item.gallery_status)}>{isActive ? 'Active' : 'Inactive'}</Badge>
                    </button>
                    {item.created_at && <small className="mt-1 block text-[11px] text-crm-muted">{formatDate(item.created_at)}</small>}
                  </div>
                  <div className={tw.rowActions}>
                    <button type="button" className={tw.squareBtn} onClick={() => setViewing(item)} aria-label="Preview photo"><Eye size={14} /></button>
                    <button type="button" className={tw.squareBtn} onClick={() => setEditing(item)} aria-label="Edit photo"><Pencil size={14} /></button>
                    {isAdmin && (
                      <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger)} onClick={() => setPendingDelete(item)} aria-label="Delete photo"><Trash2 size={14} /></button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {pagination.total > 0 && (
        <Pagination page={pagination.currentPage} lastPage={pagination.lastPage} total={pagination.total} from={pagination.from} to={pagination.to} onChange={p => { setLoading(true); setPage(p); }} />
      )}

      {uploadOpen && (
        <GalleryUploadModal
          onClose={() => setUploadOpen(false)}
          onSaved={() => { setUploadOpen(false); reload(); }}
        />
      )}

      {editing && (
        <GalleryEditModal
          item={editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); reload(); }}
        />
      )}

      {viewing && (
        <Modal title={`Gallery photo #${viewing.id}`} eyebrow={viewing.gallery_status} size="lg" onClose={() => setViewing(null)}>
          <div className={tw.modalBody}>
            <img
              src={resolvePhoto(viewing)}
              alt={`Gallery item #${viewing.id}`}
              className="max-h-[62vh] w-full rounded-xl border border-crm-line bg-crm-bg object-contain"
              onError={e => { e.currentTarget.src = noImageUrl(); }}
            />
            {viewing.gallery_image && (
              <p className="m-0 break-all font-mono text-xs text-crm-muted">{viewing.gallery_image}</p>
            )}
          </div>
        </Modal>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this photo?"
        message={`Gallery photo #${pendingDelete?.id || ''} will be removed (or deactivated if permanent delete is disabled on the server).`}
        confirmLabel="Remove photo"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
      />
    </div>
  );
}

function GalleryUploadModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { notify } = useToast();
  const [files, setFiles] = useState<Array<{ file: File; preview: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');

  useEffect(() => () => {
    files.forEach(f => URL.revokeObjectURL(f.preview));
  }, [files]);

  const onPickFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files || []).filter(f => f.type.startsWith('image/'));
    event.target.value = '';
    if (!chosen.length) return;
    setError('');
    setFiles(prev => [...prev, ...chosen.map(file => ({ file, preview: URL.createObjectURL(file) }))]);
  };

  const removeAt = (index: number) => {
    setFiles(prev => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!files.length || saving) {
      setError('Select at least one image to upload.');
      return;
    }
    setSaving(true);
    setError('');
    let ok = 0;
    let failed = 0;
    for (let i = 0; i < files.length; i++) {
      setProgress(`Uploading ${i + 1} of ${files.length}…`);
      try {
        await createGalleryItem(files[i].file);
        ok += 1;
      } catch {
        failed += 1;
      }
    }
    setSaving(false);
    setProgress('');
    if (ok > 0) {
      notify(`Uploaded ${ok} ${ok === 1 ? 'photo' : 'photos'}${failed ? ` (${failed} failed)` : ''}.`, failed ? 'info' : 'success');
      onSaved();
    } else {
      setError('None of the selected photos could be uploaded. Please try again.');
    }
  };

  return (
    <Modal title="Upload gallery photos" eyebrow="Blogs gallery" size="md" onClose={() => { if (!saving) onClose(); }}>
      <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
        <div className={tw.modalBody}>
          {error && <div className={tw.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}

          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-[1.5px] border-dashed border-crm-line-strong bg-crm-tint p-6 text-center transition hover:border-crm-forest">
            <input type="file" accept="image/*" multiple className="sr-only" onChange={onPickFiles} disabled={saving} />
            <Upload size={22} className="text-crm-gold-ink" aria-hidden="true" />
            <strong className="text-[13px] font-bold text-crm-forest-deep">Click to select one or more images</strong>
            <small className={tw.mutedText}>Batch upload supported · PNG, JPG, WebP</small>
          </label>

          {files.length > 0 && (
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {files.map((item, idx) => (
                <div key={item.preview} className="relative overflow-hidden rounded-lg border border-crm-line bg-crm-bg">
                  <img src={item.preview} alt={item.file.name} className="aspect-square w-full object-cover" />
                  {!saving && (
                    <button
                      type="button"
                      onClick={() => removeAt(idx)}
                      aria-label={`Remove ${item.file.name}`}
                      className="absolute top-1 right-1 grid h-6 w-6 place-items-center rounded-full bg-[#0b2619]/75 text-white hover:bg-crm-danger"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={tw.modalFooter}>
          <span className={tw.modalFootNote}>{progress || `${files.length} selected`}</span>
          <div className={tw.modalFootActions}>
            <button type="button" className={tw.btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className={tw.btnPrimary} disabled={saving || files.length === 0}>
              {saving && <Spinner size={15} />}
              {saving ? 'Uploading…' : `Upload ${files.length || ''} ${files.length === 1 ? 'photo' : 'photos'}`.trim()}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function GalleryEditModal({
  item,
  onClose,
  onSaved,
}: {
  item: GalleryRecord;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { notify } = useToast();
  const [status, setStatus] = useState(item.gallery_status || 'Active');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState(() => resolveImageUrl(item.gallery_image, 'Gallery', noImageUrl()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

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
    setSaving(true);
    setError('');
    try {
      await updateGalleryItem(item.id, { file, status });
      notify('Gallery photo updated.', 'success');
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Could not update gallery photo.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Edit photo #${item.id}`} eyebrow="Blogs gallery" size="sm" onClose={() => { if (!saving) onClose(); }}>
      <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
        <div className={tw.modalBody}>
          {error && <div className={tw.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}
          <img src={preview} alt={`Gallery item #${item.id}`} className="max-h-52 w-full rounded-xl border border-crm-line bg-crm-bg object-contain" onError={e => { e.currentTarget.src = noImageUrl(); }} />
          <label className={clsx(tw.btnSoftSm, 'w-fit cursor-pointer')}>
            <Upload size={14} aria-hidden="true" /> Replace image
            <input type="file" accept="image/*" className="sr-only" onChange={handleFile} />
          </label>
          <label className={tw.field}>
            <span className={tw.fieldLabel}>Status</span>
            <select className={tw.select} value={status} onChange={e => setStatus(e.target.value)}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </label>
        </div>
        <div className={tw.modalFooter}>
          <div className={tw.modalFootActions}>
            <button type="button" className={tw.btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className={tw.btnPrimary} disabled={saving}>
              {saving && <Spinner size={15} />}
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
