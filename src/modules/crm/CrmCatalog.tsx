import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Ban,
  Briefcase,
  Cake,
  CalendarDays,
  CheckCircle2,
  GripVertical,
  Heart,
  ImagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  Wine,
} from 'lucide-react';
import {
  hallCover,
  noImageUrl,
  resolveImageUrl,
  type FunctionImage,
  type FunctionItem,
  type Hall,
  type HallImage,
} from '../../lib/api';
import {
  createFunctionItem,
  createHall,
  deleteFunctionImage,
  deleteHallImage,
  getAllBookings,
  getFunctionItem,
  getFunctionsPage,
  getHall,
  getHallsPage,
  setFunctionStatus,
  setHallStatus,
  updateFunctionItem,
  updateHall,
  type Booking,
  type CatalogImagePayload,
  type CatalogKind,
  type CatalogPayload,
} from './crmApi';
import {
  bookingCoversDate,
  canonicalBookingStatus,
  crmHallThumb,
  errorMessage,
  formatDate,
  moveItem,
  todayISO,
} from './crmUtils';
import type { EventsAreasFocus } from './crmNav';
import {
  ConfirmDialog,
  EmptyState,
  LoadingState,
  Modal,
  Spinner,
  tw,
  useToast,
} from './crmUi';

const CATALOG_CONFIG = {
  hall: {
    singular: 'Area',
    plural: 'Venue areas',
    eyebrow: 'Venue spaces',
    nameLabel: 'Area / hall name',
    namePlaceholder: 'e.g. Grand Hall',
    modalCreateTitle: 'Add venue area',
    modalEditTitle: 'Edit venue area',
    modalSubtitle: 'Name the space, set its availability and curate the photo gallery.',
    imageLabel: 'Area photos',
    imageEmpty: 'No photos yet. Add images so guests can see this space.',
    imageKind: 'Hall',
  },
  function: {
    singular: 'Event',
    plural: 'Event types',
    eyebrow: 'Celebrations',
    nameLabel: 'Event type name',
    namePlaceholder: 'e.g. Wedding Reception',
    modalCreateTitle: 'Add event type',
    modalEditTitle: 'Edit event type',
    modalSubtitle: 'Name the occasion, set its availability and curate the photo gallery.',
    imageLabel: 'Event photos',
    imageEmpty: 'No photos yet. Add images so guests can see this occasion.',
    imageKind: 'Function',
  },
} as const;

type CatalogItem = Hall | FunctionItem;
type CatalogImage = HallImage | FunctionImage;

function itemName(kind: CatalogKind, item: CatalogItem): string {
  return kind === 'hall' ? (item as Hall).hall : (item as FunctionItem).functions;
}

function itemStatus(kind: CatalogKind, item: CatalogItem): string {
  return kind === 'hall' ? (item as Hall).hall_status : (item as FunctionItem).functions_status;
}

function itemImages(item: CatalogItem): CatalogImage[] {
  return (item.images ?? []) as CatalogImage[];
}

function imageName(kind: CatalogKind, image: CatalogImage): string {
  return kind === 'hall' ? (image as HallImage).hall_images : (image as FunctionImage).functions_images;
}

function imageSort(kind: CatalogKind, image: CatalogImage): number {
  return Number(
    kind === 'hall'
      ? (image as HallImage).hall_images_sort_order
      : (image as FunctionImage).functions_images_sort_order,
  ) || 0;
}

function imageStatusOf(kind: CatalogKind, image: CatalogImage): string {
  return String(
    (kind === 'hall'
      ? (image as HallImage).hall_images_status
      : (image as FunctionImage).functions_images_status) || 'Active',
  );
}

function eventTypeIcon(name: string) {
  if (/birthday|cake|milestone/i.test(name)) return <Cake size={22} strokeWidth={1.45} aria-hidden="true" />;
  if (/corporate|conference|seminar|launch|office/i.test(name)) return <Briefcase size={22} strokeWidth={1.45} aria-hidden="true" />;
  if (/reception|cocktail|sangeet|party/i.test(name)) return <Wine size={22} strokeWidth={1.45} aria-hidden="true" />;
  if (/engagement|anniversary|haldi|mehendi|wedding/i.test(name)) return <Heart size={22} strokeWidth={1.45} aria-hidden="true" />;
  return <Sparkles size={22} strokeWidth={1.45} aria-hidden="true" />;
}

type ModalState = { kind: CatalogKind; itemId: number | 'new' } | null;

export default function CrmCatalog({ focus = 'both' }: { focus?: EventsAreasFocus }) {
  const { notify } = useToast();
  const [selectedDate, setSelectedDate] = useState(() => todayISO());
  const [functions, setFunctions] = useState<FunctionItem[]>([]);
  const [halls, setHalls] = useState<Hall[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<ModalState>(null);
  const [statusBusyKey, setStatusBusyKey] = useState<string | null>(null);

  const load = async (initial = false) => {
    if (initial) setLoading(true);
    else setRefreshing(true);
    setError('');
    const [fnRes, hallRes, bRes] = await Promise.allSettled([
      getFunctionsPage({ page: 1, perPage: 100 }),
      getHallsPage({ page: 1, perPage: 100 }),
      getAllBookings(false),
    ]);
    if (fnRes.status === 'fulfilled') setFunctions(fnRes.value.items);
    if (hallRes.status === 'fulfilled') setHalls(hallRes.value.items);
    if (bRes.status === 'fulfilled') setBookings(bRes.value);
    if (fnRes.status === 'rejected' && hallRes.status === 'rejected') {
      setError('Could not load event types or venue areas right now.');
    }
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    void load(true);
  }, []);

  const bookedHallIds = useMemo(() => {
    const ids = new Set<string>();
    for (const b of bookings) {
      if (canonicalBookingStatus(b.booking_status) === 'Cancel') continue;
      if (!bookingCoversDate(b, selectedDate)) continue;
      b.booking_hall_ids.forEach(id => ids.add(String(id)));
    }
    return ids;
  }, [bookings, selectedDate]);

  const toggleStatus = async (kind: CatalogKind, item: CatalogItem) => {
    const busyKey = kind + '-' + item.id;
    if (statusBusyKey !== null) return;
    const current = itemStatus(kind, item);
    const next = current.toLowerCase() === 'active' ? 'Inactive' : 'Active';
    setStatusBusyKey(busyKey);
    try {
      if (kind === 'hall') {
        await setHallStatus(item.id, next);
        setHalls(prev => prev.map(row => row.id === item.id ? { ...row, hall_status: next } : row));
      } else {
        await setFunctionStatus(item.id, next);
        setFunctions(prev => prev.map(row => row.id === item.id ? { ...row, functions_status: next } : row));
      }
      notify(itemName(kind, item) + ' is now ' + next.toLowerCase() + '.', 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not update the status. Please try again.'), 'error');
    } finally {
      setStatusBusyKey(null);
    }
  };

  const showFunctions = focus !== 'halls';
  const showHalls = focus !== 'functions';

  return (
    <div className={tw.page}>
      <header className="grid grid-cols-1 items-center gap-5 overflow-hidden rounded-2xl border border-crm-line bg-crm-surface p-5 shadow-crm md:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-2">
          <h1 className={tw.pageHeading}>Events &amp; areas</h1>
          <p className={tw.pageSubheading}>
            Curate event types, venue spaces, photo galleries and live availability.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label className="relative inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-[9px] border border-crm-line-strong bg-crm-bg px-3 text-[12.5px] font-semibold text-crm-forest-deep">
              <CalendarDays size={14} aria-hidden="true" />
              <span>Availability: {formatDate(selectedDate)}</span>
              <input
                type="date"
                className="absolute inset-0 cursor-pointer opacity-0"
                value={selectedDate}
                onChange={e => e.target.value && setSelectedDate(e.target.value)}
                aria-label="Check venue area availability on date"
              />
            </label>
            <button
              type="button"
              className={tw.btnSoftSm}
              onClick={() => void load(false)}
              disabled={refreshing || loading}
            >
              {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />}
              Refresh
            </button>
          </div>
        </div>
        <div className="flex h-[136px] items-center justify-center bg-transparent md:h-[164px]" aria-hidden="true">
          <img src="/images/crm/events-areas-banner.webp" alt="" className="h-full w-full object-contain" />
        </div>
      </header>

      {loading ? (
        <section className={tw.card}><LoadingState variant="cards" label="Loading events & areas…" /></section>
      ) : error ? (
        <section className={tw.card}>
          <EmptyState
            icon={<AlertTriangle size={24} />}
            title="Could not load catalog"
            message={error}
            action={
              <button type="button" className={tw.btnPrimary} onClick={() => void load(true)}>
                <RefreshCw size={15} aria-hidden="true" /> Retry
              </button>
            }
          />
        </section>
      ) : (
        <div className={clsx('grid grid-cols-1 gap-4', showFunctions && showHalls && 'xl:grid-cols-2')}>
          {showFunctions && (
            <section className={clsx(tw.card, 'flex flex-col gap-3')} aria-label="Event types">
              <header className="flex items-center justify-between gap-3 border-b border-crm-line pb-3">
                <h2 className={tw.cardSerifTitleLg}>Event types</h2>
                <button
                  type="button"
                  className={tw.btnGoldOutline}
                  onClick={() => setModal({ kind: 'function', itemId: 'new' })}
                >
                  <Plus size={14} aria-hidden="true" /> Add event
                </button>
              </header>

              {functions.length === 0 ? (
                <p className="py-8 text-center text-[13px] text-crm-muted">No event types added yet.</p>
              ) : (
                <ul className="m-0 flex list-none flex-col divide-y divide-[#f0ebe2] p-0">
                  {functions.map(fn => {
                    const isActive = String(fn.functions_status).toLowerCase() === 'active';
                    const busy = statusBusyKey === 'function-' + fn.id;
                    const count = itemImages(fn).length;
                    return (
                      <li key={fn.id} className="flex items-center gap-3 py-3 first:pt-1 last:pb-0">
                        <span className="grid h-11 w-11 flex-none place-items-center rounded-xl border border-crm-line bg-crm-tint text-crm-gold-ink">
                          {eventTypeIcon(fn.functions)}
                        </span>
                        <span className="min-w-0 flex-1 text-[14px] font-bold text-crm-forest-deep">{fn.functions}</span>
                        <span className="hidden flex-col text-right sm:flex">
                          <small className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-crm-soft">Status</small>
                          <strong className="text-xs font-semibold text-crm-ink-soft">{isActive ? 'Active' : 'Inactive'} · {count} {count === 1 ? 'photo' : 'photos'}</strong>
                        </span>
                        <div className={tw.rowActions}>
                          <button
                            type="button"
                            className={tw.squareBtn}
                            onClick={() => void toggleStatus('function', fn)}
                            disabled={busy || statusBusyKey !== null}
                            title={isActive ? 'Deactivate event type' : 'Activate event type'}
                            aria-label={isActive ? `Deactivate ${fn.functions}` : `Activate ${fn.functions}`}
                          >
                            {busy ? <Spinner size={14} /> : isActive ? <Ban size={14} /> : <CheckCircle2 size={14} />}
                          </button>
                          <button
                            type="button"
                            className={tw.squareBtn}
                            onClick={() => setModal({ kind: 'function', itemId: fn.id })}
                            title={'Edit ' + fn.functions}
                            aria-label={'Edit ' + fn.functions}
                          >
                            <Pencil size={14} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {showHalls && (
            <section className={clsx(tw.card, 'flex flex-col gap-3')} aria-label="Venue areas">
              <header className="flex items-center justify-between gap-3 border-b border-crm-line pb-3">
                <h2 className={tw.cardSerifTitleLg}>Venue areas</h2>
                <button
                  type="button"
                  className={tw.btnGoldOutline}
                  onClick={() => setModal({ kind: 'hall', itemId: 'new' })}
                >
                  <Plus size={14} aria-hidden="true" /> Add area
                </button>
              </header>

              {halls.length === 0 ? (
                <p className="py-8 text-center text-[13px] text-crm-muted">No venue areas added yet.</p>
              ) : (
                <ul className="m-0 flex list-none flex-col divide-y divide-[#f0ebe2] p-0">
                  {halls.map(hall => {
                    const isActive = String(hall.hall_status).toLowerCase() === 'active';
                    const isBooked = bookedHallIds.has(String(hall.id));
                    const busy = statusBusyKey === 'hall-' + hall.id;
                    const thumb = crmHallThumb(hall.hall, hallCover(hall, ''));
                    return (
                      <li key={hall.id} className="flex items-center gap-3 py-3 first:pt-1 last:pb-0">
                        <span className="grid h-11 w-[66px] flex-none place-items-center overflow-hidden rounded-xl bg-crm-bg sm:h-12 sm:w-[76px]">
                          <img src={thumb} alt="" className="h-full w-full object-contain" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <strong className="truncate text-[14px] font-bold text-crm-forest-deep">{hall.hall}</strong>
                          <small className="text-[11.5px] text-crm-muted">{isActive ? 'Active on site' : 'Hidden from site'}</small>
                        </span>
                        <span
                          className={clsx(
                            'rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                            isBooked ? 'bg-[#f8e3dc] text-[#9c402c]' : 'bg-[#e5f1e7] text-[#225a37]',
                          )}
                        >
                          {isBooked ? 'Booked' : 'Free'}
                        </span>
                        <span className="hidden items-center gap-1 whitespace-nowrap text-xs text-crm-muted sm:inline-flex">
                          <CalendarDays size={14} aria-hidden="true" />
                          <span>{formatDate(selectedDate)}</span>
                        </span>
                        <div className={tw.rowActions}>
                          <button
                            type="button"
                            className={tw.squareBtn}
                            onClick={() => void toggleStatus('hall', hall)}
                            disabled={busy || statusBusyKey !== null}
                            title={isActive ? 'Deactivate area' : 'Activate area'}
                            aria-label={isActive ? `Deactivate ${hall.hall}` : `Activate ${hall.hall}`}
                          >
                            {busy ? <Spinner size={14} /> : isActive ? <Ban size={14} /> : <CheckCircle2 size={14} />}
                          </button>
                          <button
                            type="button"
                            className={tw.squareBtn}
                            onClick={() => setModal({ kind: 'hall', itemId: hall.id })}
                            title={'Edit ' + hall.hall}
                            aria-label={'Edit ' + hall.hall}
                          >
                            <Pencil size={14} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
        </div>
      )}

      {modal && (
        <CatalogFormModal
          kind={modal.kind}
          itemId={modal.itemId}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            void load(false);
          }}
        />
      )}
    </div>
  );
}

type EditableImage = {
  key: string;
  id?: number;
  existingName?: string;
  preview: string;
  file?: File | null;
  sortOrder: number;
  status: string;
};

function CatalogFormModal({
  kind,
  itemId,
  onClose,
  onSaved,
}: {
  kind: CatalogKind;
  itemId: number | 'new';
  onClose: () => void;
  onSaved: () => void;
}) {
  const config = CATALOG_CONFIG[kind];
  const isEdit = itemId !== 'new';
  const { notify } = useToast();

  const [name, setName] = useState('');
  const [status, setStatus] = useState('Active');
  const [images, setImages] = useState<EditableImage[]>([]);
  const [initialLoading, setInitialLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [nameError, setNameError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<EditableImage | null>(null);
  const [deletingImage, setDeletingImage] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const blobUrls = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urls = blobUrls.current;
    return () => {
      urls.forEach(url => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    setInitialLoading(true);
    setLoadError('');
    const request = kind === 'hall' ? getHall(itemId) : getFunctionItem(itemId);
    request
      .then(detail => {
        if (!active) return;
        setName(itemName(kind, detail));
        setStatus(itemStatus(kind, detail) || 'Active');
        const sorted = [...itemImages(detail)].sort((a, b) => imageSort(kind, a) - imageSort(kind, b));
        setImages(sorted.map((image, index) => {
          const label = String(imageName(kind, image) || '');
          return {
            key: 'existing-' + (image.id ?? index),
            id: image.id !== undefined ? Number(image.id) : undefined,
            existingName: label,
            preview: resolveImageUrl(label, config.imageKind, noImageUrl()),
            file: null,
            sortOrder: imageSort(kind, image) || index + 1,
            status: imageStatusOf(kind, image),
          };
        }));
      })
      .catch(err => {
        if (active) setLoadError(errorMessage(err, 'We could not load these details.'));
      })
      .finally(() => {
        if (active) setInitialLoading(false);
      });
    return () => { active = false; };
  }, [kind, itemId, isEdit, config.imageKind]);

  const imageCount = images.length;

  const reorderImages = (from: number, to: number) => {
    setImages(prev => moveItem(prev, from, to).map((img, i) => ({ ...img, sortOrder: i + 1 })));
  };

  const releaseBlob = (url: string) => {
    if (url.startsWith('blob:') && blobUrls.current.delete(url)) URL.revokeObjectURL(url);
  };

  const handleAddFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).filter(file => file.type.startsWith('image/'));
    event.target.value = '';
    if (!files.length) {
      setFormError('Please choose image files (JPG, PNG or WebP).');
      return;
    }
    setFormError('');
    let nextOrder = images.reduce((max, image) => Math.max(max, image.sortOrder), 0);
    const stamp = Date.now();
    const additions: EditableImage[] = files.map((file, index) => {
      nextOrder += 1;
      const url = URL.createObjectURL(file);
      blobUrls.current.add(url);
      return {
        key: 'new-' + stamp + '-' + index + '-' + Math.random().toString(36).slice(2, 7),
        preview: url,
        file,
        sortOrder: nextOrder,
        status: 'Active',
      };
    });
    setImages(prev => [...prev, ...additions]);
  };

  const handleReplaceFile = (key: string, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Please choose an image file (JPG, PNG or WebP).');
      return;
    }
    const current = images.find(image => image.key === key);
    if (!current) return;
    const url = URL.createObjectURL(file);
    blobUrls.current.add(url);
    releaseBlob(current.preview);
    setImages(prev => prev.map(image => image.key === key ? { ...image, file, preview: url } : image));
    setFormError('');
  };

  const removeLocalImage = (image: EditableImage) => {
    releaseBlob(image.preview);
    setImages(prev => prev.filter(row => row.key !== image.key));
  };

  const handleRemove = (image: EditableImage) => {
    if (image.id !== undefined) setPendingDelete(image);
    else removeLocalImage(image);
  };

  const confirmDeleteExisting = async () => {
    const target = pendingDelete;
    if (!target || target.id === undefined) return;
    setDeletingImage(true);
    try {
      if (kind === 'hall') await deleteHallImage(target.id);
      else await deleteFunctionImage(target.id);
      removeLocalImage(target);
      setPendingDelete(null);
      notify('Photo removed from the gallery.', 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not remove that photo. Please try again.'), 'error');
    } finally {
      setDeletingImage(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setFormError('');
    setNameError('');
    if (!name.trim()) {
      setNameError('Please enter a ' + config.nameLabel.toLowerCase() + '.');
      return;
    }
    const payloadImages: CatalogImagePayload[] = [];
    for (const image of images) {
      if (image.id !== undefined) {
        payloadImages.push({
          kind: 'existing',
          id: image.id,
          file: image.file ?? null,
          sortOrder: image.sortOrder,
          status: image.status,
          existingName: image.existingName,
        });
      } else if (image.file) {
        payloadImages.push({
          kind: 'new',
          file: image.file,
          sortOrder: image.sortOrder,
          status: image.status,
        });
      }
    }
    const payload: CatalogPayload = { name: name.trim(), status, images: payloadImages };
    setSaving(true);
    try {
      if (kind === 'hall') {
        if (isEdit) await updateHall(itemId, payload);
        else await createHall(payload);
      } else if (isEdit) {
        await updateFunctionItem(itemId, payload);
      } else {
        await createFunctionItem(payload);
      }
      notify(config.singular + (isEdit ? ' updated' : ' added') + ' successfully.', 'success');
      onSaved();
    } catch (err) {
      setFormError(errorMessage(err, 'We could not save the ' + config.singular.toLowerCase() + '. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => { if (!saving && !deletingImage) onClose(); };

  return (
    <>
      <Modal
        title={isEdit ? config.modalEditTitle : config.modalCreateTitle}
        eyebrow={config.eyebrow}
        subtitle={config.modalSubtitle}
        size="lg"
        onClose={handleClose}
      >
        {initialLoading ? (
          <div className={tw.modalBody}>
            <LoadingState variant="form" label="Loading details…" />
          </div>
        ) : loadError ? (
          <div className={tw.modalBody}>
            <EmptyState
              icon={<AlertTriangle size={24} />}
              title="Details unavailable"
              message={loadError}
              action={<button type="button" className={tw.btnSoft} onClick={onClose}>Close</button>}
            />
          </div>
        ) : (
          <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
            <div className={tw.modalBody}>
              {formError && (
                <div className={tw.formError} role="alert">
                  <AlertTriangle size={17} aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <div className={tw.formGridTwo}>
                <label className={tw.field}>
                  <span className={tw.fieldLabel}>{config.nameLabel} <em className="not-italic text-crm-terracotta">*</em></span>
                  <input
                    className={clsx(tw.input, nameError && tw.inputError)}
                    type="text"
                    value={name}
                    onChange={event => {
                      setName(event.target.value);
                      if (nameError) setNameError('');
                    }}
                    placeholder={config.namePlaceholder}
                    maxLength={140}
                    disabled={saving}
                    aria-invalid={nameError ? true : undefined}
                    autoFocus={!isEdit}
                  />
                  {nameError && <span className={tw.fieldError} role="alert">{nameError}</span>}
                </label>

                <label className={tw.field}>
                  <span className={tw.fieldLabel}>Visibility</span>
                  <select className={tw.select} value={status} onChange={event => setStatus(event.target.value)} disabled={saving}>
                    <option value="Active">Active — visible on the website</option>
                    <option value="Inactive">Inactive — hidden from the website</option>
                  </select>
                  <span className={tw.fieldHint}>Active {config.plural.toLowerCase()} appear on the public website and booking form.</span>
                </label>
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="m-0 text-[15px] font-bold text-crm-forest-deep">{config.imageLabel}</h3>
                    <p className="m-0 text-xs text-crm-muted">
                      {imageCount
                        ? imageCount + ' ' + (imageCount === 1 ? 'photo' : 'photos') + ' · drag cards or use arrows to reorder'
                        : 'No photos added yet'}
                    </p>
                  </div>
                  <label className={clsx(tw.btnSoft, 'cursor-pointer')}>
                    <Upload size={16} aria-hidden="true" /> Add photos
                    <input className="sr-only" type="file" accept="image/*" multiple onChange={handleAddFiles} disabled={saving} />
                  </label>
                </div>

                {imageCount === 0 ? (
                  <div className="flex flex-col items-center gap-2 rounded-[11px] border-[1.5px] border-dashed border-crm-line-strong px-4 py-6 text-center text-crm-muted">
                    <ImagePlus size={24} aria-hidden="true" />
                    <p className="m-0 text-[12.5px]">{config.imageEmpty}</p>
                    <label className={clsx(tw.btnSoftSm, 'cursor-pointer')}>
                      <Upload size={14} aria-hidden="true" /> Choose photos
                      <input className="sr-only" type="file" accept="image/*" multiple onChange={handleAddFiles} disabled={saving} />
                    </label>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {images.map((image, index) => (
                      <article
                        key={image.key}
                        draggable={!saving}
                        onDragStart={event => {
                          if ((event.target as HTMLElement).closest('input, select, button, label')) {
                            event.preventDefault();
                            return;
                          }
                          setDragIndex(index);
                          event.dataTransfer.effectAllowed = 'move';
                          event.dataTransfer.setData('text/plain', String(index));
                        }}
                        onDragOver={event => {
                          event.preventDefault();
                          if (dragIndex !== null && dropIndex !== index) setDropIndex(index);
                        }}
                        onDrop={event => {
                          event.preventDefault();
                          const from = dragIndex ?? Number(event.dataTransfer.getData('text/plain'));
                          if (Number.isInteger(from)) reorderImages(from, index);
                          setDragIndex(null);
                          setDropIndex(null);
                        }}
                        onDragEnd={() => { setDragIndex(null); setDropIndex(null); }}
                        className={clsx(
                          'flex flex-col gap-2 rounded-[11px] border bg-crm-tint p-2.5 transition',
                          dragIndex === index && 'opacity-50',
                          dropIndex === index && dragIndex !== index
                            ? 'border-crm-forest ring-2 ring-crm-forest/40'
                            : 'border-crm-line',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="inline-flex cursor-grab items-center gap-1 text-[11px] font-bold text-crm-muted active:cursor-grabbing"
                            title="Drag to reorder"
                          >
                            <GripVertical size={14} aria-hidden="true" />
                            <span>#{index + 1}</span>
                            {index === 0 && (
                              <span className="ml-1 rounded-full bg-[#e5f1e7] px-2 py-0.5 text-[10px] font-bold text-[#225a37]">Cover</span>
                            )}
                          </span>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              className="grid h-6 w-6 place-items-center rounded border border-crm-line-strong bg-white text-crm-ink-soft hover:bg-crm-bg disabled:opacity-35"
                              onClick={() => reorderImages(index, index - 1)}
                              disabled={saving || index === 0}
                              aria-label={`Move photo ${index + 1} earlier`}
                              title="Move earlier"
                            >
                              <ArrowUp size={12} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="grid h-6 w-6 place-items-center rounded border border-crm-line-strong bg-white text-crm-ink-soft hover:bg-crm-bg disabled:opacity-35"
                              onClick={() => reorderImages(index, index + 1)}
                              disabled={saving || index === imageCount - 1}
                              aria-label={`Move photo ${index + 1} later`}
                              title="Move later"
                            >
                              <ArrowDown size={12} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                        <div className="relative aspect-[16/10] overflow-hidden rounded-lg bg-crm-bg">
                          <img
                            src={image.preview}
                            alt={'Photo ' + (index + 1) + ' preview'}
                            className="h-full w-full object-cover"
                            onError={event => {
                              const target = event.currentTarget;
                              if (!target.dataset.fallback) {
                                target.dataset.fallback = '1';
                                target.src = noImageUrl();
                              }
                            }}
                          />
                          {!image.id && <span className="absolute left-1.5 top-1.5 rounded-full bg-crm-forest px-2 py-0.5 text-[10px] font-bold text-white">New</span>}
                          {image.file && image.id !== undefined && <span className="absolute left-1.5 top-1.5 rounded-full bg-crm-forest px-2 py-0.5 text-[10px] font-bold text-white">Replaced</span>}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="flex flex-col gap-0.5 text-[11px] font-bold text-crm-muted">
                            <span>Sort order</span>
                            <input
                              className={tw.inputSm}
                              type="number"
                              min={1}
                              max={999}
                              value={image.sortOrder}
                              onChange={event => {
                                const nextOrder = Math.max(1, Math.round(Number(event.target.value) || 1));
                                setImages(prev => prev.map(row => row.key === image.key ? { ...row, sortOrder: nextOrder } : row));
                              }}
                              disabled={saving}
                              aria-label={'Sort order for photo ' + (index + 1)}
                            />
                          </label>
                          <label className="flex flex-col gap-0.5 text-[11px] font-bold text-crm-muted">
                            <span>Status</span>
                            <select
                              className={tw.selectSm}
                              value={image.status}
                              onChange={event => {
                                const nextStatus = event.target.value;
                                setImages(prev => prev.map(row => row.key === image.key ? { ...row, status: nextStatus } : row));
                              }}
                              disabled={saving}
                              aria-label={'Status for photo ' + (index + 1)}
                            >
                              <option value="Active">Active</option>
                              <option value="Inactive">Inactive</option>
                            </select>
                          </label>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <label className="inline-flex cursor-pointer items-center gap-1 rounded-[7px] border border-crm-line-strong bg-white px-2.5 py-1 text-[11.5px] font-semibold text-crm-forest-deep hover:bg-crm-bg">
                            <RefreshCw size={13} aria-hidden="true" /> Replace
                            <input className="sr-only" type="file" accept="image/*" onChange={event => handleReplaceFile(image.key, event)} disabled={saving} />
                          </label>
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 rounded-[7px] border border-[#e9cbc2] bg-[#fdf2ee] px-2.5 py-1 text-[11.5px] font-semibold text-crm-danger hover:bg-[#fae4dd]"
                            onClick={() => handleRemove(image)}
                            disabled={saving}
                          >
                            <Trash2 size={13} aria-hidden="true" /> Remove
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className={tw.modalFooter}>
              <p className={tw.modalFootNote}>
                {isEdit ? 'Existing photos are kept unless you remove or replace them.' : 'You can add or change photos any time.'}
              </p>
              <div className={tw.modalFootActions}>
                <button type="button" className={tw.btnGhost} onClick={handleClose} disabled={saving || deletingImage}>
                  Cancel
                </button>
                <button type="submit" className={tw.btnPrimary} disabled={saving || deletingImage}>
                  {saving && <Spinner size={16} />}
                  {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create ' + config.singular.toLowerCase()}
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Remove this photo?"
        message="This photo will be deleted from the gallery right away. This action cannot be undone."
        confirmLabel="Remove photo"
        busy={deletingImage}
        onConfirm={() => void confirmDeleteExisting()}
        onClose={() => { if (!deletingImage) setPendingDelete(null); }}
      />
    </>
  );
}
