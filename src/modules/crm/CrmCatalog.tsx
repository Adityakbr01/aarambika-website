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
  Ban,
  Briefcase,
  Cake,
  CalendarDays,
  CheckCircle2,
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
  todayISO,
} from './crmUtils';
import type { EventsAreasFocus } from './crmNav';
import {
  ConfirmDialog,
  EmptyState,
  LoadingState,
  Modal,
  Spinner,
  useToast,
} from './crmUi';
import styles from './Crm.module.css';

/* -------------------------------------------------------------------------- */
/* Helpers + copy                                                              */
/* -------------------------------------------------------------------------- */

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

/* -------------------------------------------------------------------------- */
/* Unified Events & Areas page (matching Mockup Images 6 & 8)                  */
/* -------------------------------------------------------------------------- */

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
    <div className={styles.page}>
      <header className={styles.eventsHeroCard}>
        <div className={styles.eventsHeroCopy}>
          <h1 className={styles.pageHeading}>Events &amp; areas</h1>
          <p className={styles.pageSubheading}>
            Curate event types, venue spaces, photo galleries and live availability.
          </p>
          <div className={styles.eventsBannerTools}>
            <label className={styles.eventsDateChip}>
              <CalendarDays size={14} aria-hidden="true" />
              <span>Availability: {formatDate(selectedDate)}</span>
              <input
                type="date"
                value={selectedDate}
                onChange={e => e.target.value && setSelectedDate(e.target.value)}
                aria-label="Check venue area availability on date"
              />
            </label>
            <button
              type="button"
              className={styles.btnSoftSm}
              onClick={() => void load(false)}
              disabled={refreshing || loading}
            >
              {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />}
              Refresh
            </button>
          </div>
        </div>
        <div className={styles.eventsHeroArtBox+" bg-transparent!"} aria-hidden="true">
          <img src="/images/crm/events-areas-banner.webp" alt="" className={styles.eventsHeroArt} />
        </div>
      </header>

      {loading ? (
        <section className={styles.card}><LoadingState variant="cards" label="Loading events & areas…" /></section>
      ) : error ? (
        <section className={styles.card}>
          <EmptyState
            icon={<AlertTriangle size={24} />}
            title="Could not load catalog"
            message={error}
            action={
              <button type="button" className={styles.btnPrimary} onClick={() => void load(true)}>
                <RefreshCw size={15} aria-hidden="true" /> Retry
              </button>
            }
          />
        </section>
      ) : (
        <div className={clsx(styles.eventsSplitGrid, (!showFunctions || !showHalls) && styles.eventsSingleCol)}>
          {showFunctions && (
            <section className={clsx(styles.card, styles.eventsCard)} aria-label="Event types">
              <header className={styles.eventsCardHead}>
                <h2 className={styles.cardSerifTitleLg}>Event types</h2>
                <button
                  type="button"
                  className={styles.btnGoldOutline}
                  onClick={() => setModal({ kind: 'function', itemId: 'new' })}
                >
                  <Plus size={14} aria-hidden="true" /> Add event
                </button>
              </header>

              {functions.length === 0 ? (
                <div className={styles.eventsEmpty}>
                  <p>No event types added yet.</p>
                </div>
              ) : (
                <ul className={styles.eventsList}>
                  {functions.map(fn => {
                    const isActive = String(fn.functions_status).toLowerCase() === 'active';
                    const busy = statusBusyKey === 'function-' + fn.id;
                    const count = itemImages(fn).length;
                    return (
                      <li key={fn.id} className={styles.eventTypeRow}>
                        <span className={styles.eventTypeGlyph}>{eventTypeIcon(fn.functions)}</span>
                        <span className={styles.eventTypeName}>{fn.functions}</span>
                        <span className={styles.eventTypeMeta}>
                          <small>Status</small>
                          <strong>{isActive ? 'Active' : 'Inactive'} · {count} {count === 1 ? 'photo' : 'photos'}</strong>
                        </span>
                        <div className={styles.eventRowActions}>
                          <button
                            type="button"
                            className={styles.eventSquareBtn}
                            onClick={() => void toggleStatus('function', fn)}
                            disabled={busy || statusBusyKey !== null}
                            title={isActive ? 'Deactivate event type' : 'Activate event type'}
                            aria-label={isActive ? `Deactivate ${fn.functions}` : `Activate ${fn.functions}`}
                          >
                            {busy ? <Spinner size={14} /> : isActive ? <Ban size={14} /> : <CheckCircle2 size={14} />}
                          </button>
                          <button
                            type="button"
                            className={styles.eventSquareBtn}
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
            <section className={clsx(styles.card, styles.eventsCard)} aria-label="Venue areas">
              <header className={styles.eventsCardHead}>
                <h2 className={styles.cardSerifTitleLg}>Venue areas</h2>
                <button
                  type="button"
                  className={styles.btnGoldOutline}
                  onClick={() => setModal({ kind: 'hall', itemId: 'new' })}
                >
                  <Plus size={14} aria-hidden="true" /> Add area
                </button>
              </header>

              {halls.length === 0 ? (
                <div className={styles.eventsEmpty}>
                  <p>No venue areas added yet.</p>
                </div>
              ) : (
                <ul className={styles.eventsList}>
                  {halls.map(hall => {
                    const isActive = String(hall.hall_status).toLowerCase() === 'active';
                    const isBooked = bookedHallIds.has(String(hall.id));
                    const busy = statusBusyKey === 'hall-' + hall.id;
                    const thumb = crmHallThumb(hall.hall, hallCover(hall, ''));
                    return (
                      <li key={hall.id} className={styles.venueAreaRow}>
                        <span className={styles.hallThumbChipLg}>
                          <img src={thumb} alt="" className={styles.venueAreaThumb} />
                        </span>
                        <span className={styles.venueAreaCopy}>
                          <strong>{hall.hall}</strong>
                          <small>{isActive ? 'Active on site' : 'Hidden from site'}</small>
                        </span>
                        <span className={clsx(styles.areaStatePill, isBooked ? styles.areaStateBooked : styles.areaStateFree)}>
                          {isBooked ? 'Booked' : 'Free'}
                        </span>
                        <span className={styles.venueAreaDate}>
                          <CalendarDays size={14} aria-hidden="true" />
                          <span>{formatDate(selectedDate)}</span>
                        </span>
                        <div className={styles.eventRowActions}>
                          <button
                            type="button"
                            className={styles.eventSquareBtn}
                            onClick={() => void toggleStatus('hall', hall)}
                            disabled={busy || statusBusyKey !== null}
                            title={isActive ? 'Deactivate area' : 'Activate area'}
                            aria-label={isActive ? `Deactivate ${hall.hall}` : `Activate ${hall.hall}`}
                          >
                            {busy ? <Spinner size={14} /> : isActive ? <Ban size={14} /> : <CheckCircle2 size={14} />}
                          </button>
                          <button
                            type="button"
                            className={styles.eventSquareBtn}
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

/* -------------------------------------------------------------------------- */
/* Create / edit dialog                                                        */
/* -------------------------------------------------------------------------- */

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
    return () => {
      active = false;
    };
  }, [kind, itemId, isEdit, config.imageKind]);

  const imageCount = images.length;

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
    const payload: CatalogPayload = {
      name: name.trim(),
      status,
      images: payloadImages,
    };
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

  const handleClose = () => {
    if (!saving && !deletingImage) onClose();
  };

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
          <div className={styles.modalBody}>
            <LoadingState variant="form" label="Loading details…" />
          </div>
        ) : loadError ? (
          <div className={styles.modalBody}>
            <EmptyState
              icon={<AlertTriangle size={24} />}
              title="Details unavailable"
              message={loadError}
              action={<button type="button" className={styles.btnSoft} onClick={onClose}>Close</button>}
            />
          </div>
        ) : (
          <form className={styles.catalogForm} onSubmit={handleSubmit} noValidate>
            <div className={styles.modalBody}>
              {formError && (
                <div className={styles.formError} role="alert">
                  <AlertTriangle size={17} aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <div className={styles.formGridTwo}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>{config.nameLabel} <em>*</em></span>
                  <input
                    className={clsx(styles.input, nameError && styles.inputError)}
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
                  {nameError && <span className={styles.fieldError} role="alert">{nameError}</span>}
                </label>

                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Visibility</span>
                  <select
                    className={styles.select}
                    value={status}
                    onChange={event => setStatus(event.target.value)}
                    disabled={saving}
                  >
                    <option value="Active">Active — visible on the website</option>
                    <option value="Inactive">Inactive — hidden from the website</option>
                  </select>
                  <span className={styles.fieldHint}>Active {config.plural.toLowerCase()} appear on the public website and booking form.</span>
                </label>
              </div>

              <div className={styles.gallerySection}>
                <div className={styles.galleryHead}>
                  <div>
                    <h3 className={styles.galleryTitle}>{config.imageLabel}</h3>
                    <p className={styles.gallerySub}>
                      {imageCount
                        ? imageCount + ' ' + (imageCount === 1 ? 'photo' : 'photos') + ' · saved in ascending sort order'
                        : 'No photos added yet'}
                    </p>
                  </div>
                  <label className={styles.btnSoft}>
                    <Upload size={16} aria-hidden="true" /> Add photos
                    <input
                      className={styles.srOnly}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleAddFiles}
                      disabled={saving}
                    />
                  </label>
                </div>

                {imageCount === 0 ? (
                  <div className={styles.galleryEmpty}>
                    <span aria-hidden="true"><ImagePlus size={24} /></span>
                    <p>{config.imageEmpty}</p>
                    <label className={styles.btnGhostSm}>
                      <Upload size={14} aria-hidden="true" /> Choose photos
                      <input
                        className={styles.srOnly}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleAddFiles}
                        disabled={saving}
                      />
                    </label>
                  </div>
                ) : (
                  <div className={styles.imageGrid}>
                    {images.map((image, index) => (
                      <article key={image.key} className={styles.imageCard}>
                        <div className={styles.imagePreview}>
                          <img
                            src={image.preview}
                            alt={'Photo ' + (index + 1) + ' preview'}
                            onError={event => {
                              const target = event.currentTarget;
                              if (!target.dataset.fallback) {
                                target.dataset.fallback = '1';
                                target.src = noImageUrl();
                              }
                            }}
                          />
                          {!image.id && <span className={styles.newTag}>New</span>}
                          {image.file && image.id !== undefined && <span className={styles.newTag}>Replaced</span>}
                        </div>
                        <div className={styles.imageFields}>
                          <label className={styles.imageField}>
                            <span>Sort order</span>
                            <input
                              className={styles.inputSm}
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
                          <label className={styles.imageField}>
                            <span>Status</span>
                            <select
                              className={styles.selectSm}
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
                        <div className={styles.imageActions}>
                          <label className={styles.imageActionBtn}>
                            <RefreshCw size={13} aria-hidden="true" /> Replace
                            <input
                              className={styles.srOnly}
                              type="file"
                              accept="image/*"
                              onChange={event => handleReplaceFile(image.key, event)}
                              disabled={saving}
                            />
                          </label>
                          <button
                            type="button"
                            className={clsx(styles.imageActionBtn, styles.imageRemoveBtn)}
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

            <div className={styles.modalFooter}>
              <p className={styles.modalFootNote}>
                {isEdit ? 'Existing photos are kept unless you remove or replace them.' : 'You can add or change photos any time.'}
              </p>
              <div className={styles.modalFootActions}>
                <button type="button" className={styles.btnGhost} onClick={handleClose} disabled={saving || deletingImage}>
                  Cancel
                </button>
                <button type="submit" className={styles.btnPrimary} disabled={saving || deletingImage}>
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
