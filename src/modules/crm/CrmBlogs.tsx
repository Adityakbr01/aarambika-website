import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  Bold,
  Eye,
  FileText,
  Globe,
  Heading2,
  Home,
  Image as ImageIcon,
  Italic,
  List,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { noImageUrl, resolveImageUrl, type PaginationMeta } from '../../lib/api';
import {
  createBlog,
  createCategory,
  deleteBlog,
  getActiveCategories,
  getBlog,
  getBlogsPage,
  getCategories,
  updateBlog,
  updateBlogStatus,
  type BlogPayload,
  type BlogRecord,
  type CategoryItem,
} from './crmApi';
import { activeStatusTone, errorMessage, formatDate } from './crmUtils';
import { Badge, ConfirmDialog, EmptyState, LoadingState, Modal, Pagination, Spinner, useToast } from './crmUi';
import styles from './Crm.module.css';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const EMPTY_PAGE: PaginationMeta = { currentPage: 1, lastPage: 1, perPage: 10, total: 0, from: null, to: null };

export default function CrmBlogs() {
  const { notify } = useToast();
  const [items, setItems] = useState<BlogRecord[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(EMPTY_PAGE);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [modal, setModal] = useState<{ mode: 'new' } | { mode: 'edit'; id: number } | null>(null);
  const [viewing, setViewing] = useState<BlogRecord | null>(null);
  const [pendingDelete, setPendingDelete] = useState<BlogRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    const [allRes, activeRes] = await Promise.allSettled([getCategories(), getActiveCategories()]);
    const all = allRes.status === 'fulfilled' ? allRes.value : [];
    const active = activeRes.status === 'fulfilled' ? activeRes.value : [];
    const map = new Map<number, CategoryItem>();
    [...all, ...active].forEach(cat => map.set(cat.id, cat));
    setCategories(Array.from(map.values()));
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    let alive = true;
    getBlogsPage({ page, search: query, status: statusFilter, perPage: 10 })
      .then(res => {
        if (!alive) return;
        setItems(res.items);
        setPagination(res.pagination);
        setError('');
      })
      .catch(err => {
        if (alive) setError(errorMessage(err, 'Could not load blog articles right now.'));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, [page, query, statusFilter, refreshTick]);

  const reload = () => {
    setLoading(true);
    setRefreshTick(t => t + 1);
  };

  const categoryMap = useMemo(
    () => new Map(categories.map(c => [String(c.id), c.name])),
    [categories],
  );

  const toggleStatus = async (blog: BlogRecord) => {
    if (busyId !== null) return;
    const isActive = blog.blog_status.toLowerCase() === 'active';
    const next = isActive ? 'Inactive' : 'Active';
    setBusyId(blog.id);
    try {
      await updateBlogStatus(blog.id, next);
      setItems(prev => prev.map(row => row.id === blog.id ? { ...row, blog_status: next } : row));
      notify(`"${blog.blog_title}" marked ${next.toLowerCase()}.`, 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not update blog status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteBlog(pendingDelete.id);
      setPendingDelete(null);
      notify('Blog article deleted.', 'success');
      reload();
    } catch (err) {
      notify(errorMessage(err, 'Could not delete blog article.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setQuery(searchInput.trim());
  };

  return (
    <div className={styles.page}>
      <header className={styles.pageHeaderRow}>
        <div>
          <h1 className={styles.pageHeading}>Blogs</h1>
          <p className={styles.pageSubheading}>Publish articles, manage banners, SEO metadata and homepage visibility.</p>
        </div>
        <div className={styles.pageHeaderControls}>
          <button type="button" className={styles.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
          <button type="button" className={styles.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
            <Plus size={15} aria-hidden="true" /> New article
          </button>
        </div>
      </header>

      <section className={styles.bookingFilterBar} aria-label="Filter blog articles">
        <form className={styles.filterSearch} onSubmit={handleSearchSubmit}>
          <Search size={16} className={styles.searchIcon} aria-hidden="true" />
          <input
            className={styles.searchInput}
            type="search"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            placeholder="Search articles"
            aria-label="Search articles"
          />
          {searchInput && (
            <button
              type="button"
              className={styles.searchClear}
              onClick={() => { setSearchInput(''); setLoading(true); setPage(1); setQuery(''); }}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </form>
        <div className={styles.enquiryTabs} role="group" aria-label="Filter by status">
          {[
            { value: '', label: 'All' },
            { value: 'Active', label: 'Active' },
            { value: 'Inactive', label: 'Inactive' },
          ].map(opt => (
            <button
              key={opt.label}
              type="button"
              className={clsx(styles.enquiryTab, statusFilter === opt.value && styles.enquiryTabActive)}
              onClick={() => { setLoading(true); setPage(1); setStatusFilter(opt.value); }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      <section className={styles.tableCard + ' ' + styles.card}>
        {loading ? (
          <LoadingState label="Loading blog articles…" />
        ) : error && items.length === 0 ? (
          <EmptyState
            icon={<AlertTriangle size={24} />}
            title="Could not load blogs"
            message={error}
            action={<button type="button" className={styles.btnPrimary} onClick={reload}>Retry</button>}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<FileText size={24} />}
            title="No blog articles yet"
            message="Draft your first article with banner image, rich formatting and SEO settings."
            action={
              <button type="button" className={styles.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
                <Plus size={15} aria-hidden="true" /> Create article
              </button>
            }
          />
        ) : (
          <div className={styles.tableScroll} tabIndex={0} role="region" aria-label="Blog articles">
            <table className={clsx(styles.table, styles.bookingTable)}>
              <thead>
                <tr>
                  <th>Article</th>
                  <th>Category</th>
                  <th>Flags</th>
                  <th>Created</th>
                  <th>Status</th>
                  <th className={styles.thRight}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(blog => {
                  const thumb = resolveImageUrl(blog.blog_banner_image, 'Blog', noImageUrl());
                  const isActive = blog.blog_status.toLowerCase() === 'active';
                  const catName = categoryMap.get(blog.blog_categories_ids) || 'General';
                  return (
                    <tr key={blog.id}>
                      <td data-label="Article">
                        <div className={styles.cmsTitleCell}>
                          <img
                            src={thumb}
                            alt=""
                            className={styles.cmsThumb}
                            onError={e => { e.currentTarget.src = noImageUrl(); }}
                          />
                          <div>
                            <strong>{blog.blog_title}</strong>
                            <small>/{blog.blog_slug || '—'}</small>
                          </div>
                        </div>
                      </td>
                      <td data-label="Category">{catName}</td>
                      <td data-label="Flags">
                        <div className={styles.hallChips}>
                          {blog.blog_featured === '1' && <span className={styles.flagChip}><Star size={11} aria-hidden="true" /> Featured</span>}
                          {blog.blog_front === '1' && <span className={styles.flagChip}><Home size={11} aria-hidden="true" /> Home</span>}
                          <span className={styles.mutedText}>{blog.blog_index === '1' ? 'Index' : 'No-Index'}</span>
                        </div>
                      </td>
                      <td data-label="Created">{formatDate(blog.created_at)}</td>
                      <td data-label="Status">
                        <button
                          type="button"
                          className={styles.statusToggleBtn}
                          onClick={() => void toggleStatus(blog)}
                          disabled={busyId === blog.id}
                          title="Click to toggle status"
                        >
                          <Badge tone={activeStatusTone(blog.blog_status)}>{isActive ? 'Active' : 'Inactive'}</Badge>
                        </button>
                      </td>
                      <td className={styles.thRight}>
                        <div className={styles.eventRowActions}>
                          <button type="button" className={styles.eventSquareBtn} onClick={() => setViewing(blog)} aria-label="Preview article">
                            <Eye size={14} />
                          </button>
                          <button type="button" className={styles.eventSquareBtn} onClick={() => setModal({ mode: 'edit', id: blog.id })} aria-label="Edit article">
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className={clsx(styles.eventSquareBtn, styles.btnDeactivate)}
                            onClick={() => setPendingDelete(blog)}
                            aria-label="Delete article"
                          >
                            <Trash2 size={14} />
                          </button>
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
        <Pagination
          page={pagination.currentPage}
          lastPage={pagination.lastPage}
          total={pagination.total}
          from={pagination.from}
          to={pagination.to}
          onChange={p => { setLoading(true); setPage(p); }}
        />
      )}

      {modal && (
        <BlogFormModal
          blogId={modal.mode === 'edit' ? modal.id : 'new'}
          categories={categories}
          onCategoryCreated={() => void loadCategories()}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); reload(); }}
        />
      )}

      {viewing && (
        <Modal title={viewing.blog_title} eyebrow={'/' + viewing.blog_slug} size="lg" onClose={() => setViewing(null)}>
          <div className={styles.modalBody}>
            {viewing.blog_banner_image && (
              <img
                src={resolveImageUrl(viewing.blog_banner_image, 'Blog', noImageUrl())}
                alt={viewing.blog_banner_image_alt || viewing.blog_title}
                className={styles.cmsPreviewBanner}
              />
            )}
            {viewing.blog_short_description && <p className={styles.cmsExcerpt}>{viewing.blog_short_description}</p>}
            <div className={styles.cmsArticlePreview} dangerouslySetInnerHTML={{ __html: viewing.blog_description }} />
          </div>
        </Modal>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this article?"
        message={`"${pendingDelete?.blog_title || ''}" will be permanently removed.`}
        confirmLabel="Delete article"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3-Tab Blog Form Modal (General, Banner Image, SEO & Publishing)             */
/* -------------------------------------------------------------------------- */

function BlogFormModal({
  blogId,
  categories,
  onCategoryCreated,
  onClose,
  onSaved,
}: {
  blogId: number | 'new';
  categories: CategoryItem[];
  onCategoryCreated: () => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = blogId !== 'new';
  const { notify } = useToast();
  const [tab, setTab] = useState<'general' | 'media' | 'seo'>('general');
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [manualSlug, setManualSlug] = useState(isEdit);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCat, setAddingCat] = useState(false);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [shortDesc, setShortDesc] = useState('');
  const [body, setBody] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [keywords, setKeywords] = useState('');
  const [status, setStatus] = useState('Active');
  const [indexFlag, setIndexFlag] = useState<'1' | '0'>('1');
  const [frontFlag, setFrontFlag] = useState<'1' | '0'>('0');
  const [featuredFlag, setFeaturedFlag] = useState<'1' | '0'>('0');

  useEffect(() => {
    if (!isEdit) return;
    let alive = true;
    getBlog(blogId)
      .then(blog => {
        if (!alive) return;
        setTitle(blog.blog_title);
        setSlug(blog.blog_slug || slugify(blog.blog_title));
        setCategoryId(blog.blog_categories_ids);
        setShortDesc(blog.blog_short_description);
        setBody(blog.blog_description);
        setImageAlt(blog.blog_banner_image_alt);
        setKeywords(blog.blog_meta_keywords);
        setStatus(blog.blog_status || 'Active');
        setIndexFlag(blog.blog_index);
        setFrontFlag(blog.blog_front);
        setFeaturedFlag(blog.blog_featured);
        if (blog.blog_banner_image) setImagePreview(resolveImageUrl(blog.blog_banner_image, 'Blog', ''));
      })
      .catch(err => {
        if (alive) setError(errorMessage(err, 'Could not load blog article.'));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, [blogId, isEdit]);

  const wrapSelection = (before: string, after: string) => {
    const el = editorRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = body.slice(start, end) || 'text';
    const next = body.slice(0, start) + before + selected + after + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleQuickAddCategory = async () => {
    if (!newCategoryName.trim() || addingCat) return;
    setAddingCat(true);
    try {
      await createCategory(newCategoryName);
      setNewCategoryName('');
      onCategoryCreated();
      notify('Category added.', 'success');
    } catch (err) {
      notify(errorMessage(err, 'Could not create category.'), 'error');
    } finally {
      setAddingCat(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const plainBody = body.replace(/<[^>]*>/g, '').trim();
    if (!title.trim() || !slug.trim() || !plainBody) {
      setTab('general');
      setError('Article title, URL slug and body content are required.');
      return;
    }
    setError('');
    setSaving(true);
    const payload: BlogPayload = {
      blog_title: title,
      blog_slug: slug,
      blog_short_description: shortDesc,
      blog_description: body,
      blog_categories_ids: categoryId,
      blog_banner_image: imageFile,
      blog_banner_image_alt: imageAlt,
      blog_meta_keywords: keywords,
      blog_status: status,
      blog_index: indexFlag,
      blog_front: frontFlag,
      blog_featured: featuredFlag,
    };
    try {
      if (isEdit) await updateBlog(blogId, payload);
      else await createBlog(payload);
      notify(isEdit ? 'Article updated.' : 'Article published.', 'success');
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Could not save blog article.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isEdit ? 'Edit blog article' : 'New blog article'}
      eyebrow="Content"
      size="lg"
      onClose={() => { if (!saving) onClose(); }}
    >
      {loading ? (
        <div className={styles.modalBody}><LoadingState variant="form" label="Loading article…" /></div>
      ) : (
        <form className={styles.catalogForm} onSubmit={handleSubmit} noValidate>
          <div className={styles.modalBody}>
            {error && <div className={styles.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}

            <div className={styles.settingsTabs} role="tablist" aria-label="Blog form sections">
              <button type="button" role="tab" aria-selected={tab === 'general'} className={clsx(styles.settingsTab, tab === 'general' && styles.settingsTabActive)} onClick={() => setTab('general')}>
                <FileText size={14} aria-hidden="true" /> 1. General &amp; content
              </button>
              <button type="button" role="tab" aria-selected={tab === 'media'} className={clsx(styles.settingsTab, tab === 'media' && styles.settingsTabActive)} onClick={() => setTab('media')}>
                <ImageIcon size={14} aria-hidden="true" /> 2. Banner image
              </button>
              <button type="button" role="tab" aria-selected={tab === 'seo'} className={clsx(styles.settingsTab, tab === 'seo' && styles.settingsTabActive)} onClick={() => setTab('seo')}>
                <Globe size={14} aria-hidden="true" /> 3. SEO &amp; publishing
              </button>
            </div>

            {tab === 'general' && (
              <div className={styles.formGridTwo}>
                <label className={clsx(styles.field, styles.fieldFull)}>
                  <span className={styles.fieldLabel}>Article title <em>*</em></span>
                  <input
                    className={styles.input}
                    value={title}
                    onChange={e => {
                      setTitle(e.target.value);
                      if (!isEdit && !manualSlug) setSlug(slugify(e.target.value));
                    }}
                    placeholder="e.g. Planning a Bali-Inspired Wedding in Bengaluru"
                  />
                </label>

                <label className={styles.field}>
                  <span className={styles.fieldLabelRow}>
                    <span className={styles.fieldLabel}>URL slug <em>*</em></span>
                    <button type="button" className={styles.forgotLink} onClick={() => { setSlug(slugify(title)); setManualSlug(true); }}>
                      <Sparkles size={11} aria-hidden="true" /> Auto slug
                    </button>
                  </span>
                  <input className={styles.input} value={slug} onChange={e => { setManualSlug(true); setSlug(e.target.value); }} placeholder="bali-inspired-wedding" />
                </label>

                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Category</span>
                  <select className={styles.select} value={categoryId} onChange={e => setCategoryId(e.target.value)}>
                    <option value="">Select category…</option>
                    {categories.map(cat => <option key={cat.id} value={String(cat.id)}>{cat.name}</option>)}
                  </select>
                </label>

                <div className={clsx(styles.field, styles.fieldFull)}>
                  <span className={styles.fieldLabel}>Quick add category <small>Optional</small></span>
                  <div className={styles.inlineAddRow}>
                    <input className={styles.input} value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} placeholder="New category name" />
                    <button type="button" className={styles.btnSoft} onClick={() => void handleQuickAddCategory()} disabled={addingCat || !newCategoryName.trim()}>
                      {addingCat ? <Spinner size={14} /> : <Plus size={14} aria-hidden="true" />} Add
                    </button>
                  </div>
                </div>

                <label className={clsx(styles.field, styles.fieldFull)}>
                  <span className={styles.fieldLabel}>Short summary / excerpt</span>
                  <textarea className={styles.textarea} rows={2} value={shortDesc} onChange={e => setShortDesc(e.target.value)} placeholder="Displayed on blog cards and meta description" />
                </label>

                <div className={clsx(styles.field, styles.fieldFull)}>
                  <div className={styles.fieldLabelRow}>
                    <span className={styles.fieldLabel}>Full article body (HTML) <em>*</em></span>
                    <div className={styles.editorToolbar}>
                      <button type="button" onClick={() => wrapSelection('<h2>', '</h2>')} title="Heading"><Heading2 size={14} /></button>
                      <button type="button" onClick={() => wrapSelection('<strong>', '</strong>')} title="Bold"><Bold size={14} /></button>
                      <button type="button" onClick={() => wrapSelection('<em>', '</em>')} title="Italic"><Italic size={14} /></button>
                      <button type="button" onClick={() => wrapSelection('<ul>\n  <li>', '</li>\n</ul>')} title="Bullet list"><List size={14} /></button>
                      <button type="button" onClick={() => wrapSelection('<p>', '</p>')} title="Paragraph">P</button>
                    </div>
                  </div>
                  <textarea
                    ref={editorRef}
                    className={clsx(styles.textarea, styles.editorTextarea)}
                    rows={8}
                    value={body}
                    onChange={e => setBody(e.target.value)}
                    placeholder="<p>Write your article content here…</p>"
                  />
                </div>
              </div>
            )}

            {tab === 'media' && (
              <div className={styles.formSection}>
                <label className={styles.bannerUploadDrop}>
                  <input className={styles.srOnly} type="file" accept="image/*" onChange={handleFile} />
                  {imagePreview ? (
                    <img src={imagePreview} alt="Banner preview" className={styles.cmsPreviewBanner} />
                  ) : (
                    <div className={styles.galleryEmpty}>
                      <Upload size={24} aria-hidden="true" />
                      <p>Upload article banner (recommended 1200 × 630 px)</p>
                    </div>
                  )}
                  <span className={styles.btnSoftSm}>
                    <Upload size={14} aria-hidden="true" /> {imagePreview ? 'Replace banner' : 'Choose banner image'}
                  </span>
                </label>

                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Banner image alt text</span>
                  <input className={styles.input} value={imageAlt} onChange={e => setImageAlt(e.target.value)} placeholder="Describe the banner image for SEO and accessibility" />
                </label>
              </div>
            )}

            {tab === 'seo' && (
              <div className={styles.formGridTwo}>
                <label className={clsx(styles.field, styles.fieldFull)}>
                  <span className={styles.fieldLabel}>Meta keywords (comma-separated)</span>
                  <input className={styles.input} value={keywords} onChange={e => setKeywords(e.target.value)} placeholder="wedding hall, bengaluru, rooftop garden" />
                </label>

                {isEdit && (
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Status</span>
                    <select className={styles.select} value={status} onChange={e => setStatus(e.target.value)}>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </label>
                )}

                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Search engine indexing</span>
                  <select className={styles.select} value={indexFlag} onChange={e => setIndexFlag(e.target.value === '0' ? '0' : '1')}>
                    <option value="1">Index</option>
                    <option value="0">No-Index</option>
                  </select>
                </label>

                <label className={styles.toggleTile}>
                  <input type="checkbox" checked={featuredFlag === '1'} onChange={e => setFeaturedFlag(e.target.checked ? '1' : '0')} />
                  <span>
                    <strong><Star size={13} aria-hidden="true" /> Featured article</strong>
                    <small>Highlight in the featured carousel</small>
                  </span>
                </label>

                <label className={styles.toggleTile}>
                  <input type="checkbox" checked={frontFlag === '1'} onChange={e => setFrontFlag(e.target.checked ? '1' : '0')} />
                  <span>
                    <strong><Home size={13} aria-hidden="true" /> Show on homepage</strong>
                    <small>Include in the front-page blog rail</small>
                  </span>
                </label>
              </div>
            )}
          </div>

          <div className={styles.modalFooter}>
            <span className={styles.modalFootNote}>Published articles sync with the website blog.</span>
            <div className={styles.modalFootActions}>
              <button type="button" className={styles.btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
              <button type="submit" className={styles.btnPrimary} disabled={saving}>
                {saving && <Spinner size={15} />}
                {saving ? 'Saving…' : isEdit ? 'Update article' : 'Publish article'}
              </button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
