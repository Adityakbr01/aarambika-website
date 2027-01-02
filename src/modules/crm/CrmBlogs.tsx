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
  Pilcrow,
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
import { Badge, ConfirmDialog, EmptyState, LoadingState, Modal, Pagination, Spinner, tw, useToast } from './crmUi';

function slugify(text: string): string {
  return text.toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');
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

  const reload = () => { setLoading(true); setRefreshTick(t => t + 1); };
  const categoryMap = useMemo(() => new Map(categories.map(c => [String(c.id), c.name])), [categories]);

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
    <div className={tw.page}>
      <header className={tw.pageHeaderRow}>
        <div>
          <h1 className={tw.pageHeading}>Blogs</h1>
          <p className={tw.pageSubheading}>Publish articles, manage banners, SEO metadata and homepage visibility.</p>
        </div>
        <div className={tw.pageHeaderControls}>
          <button type="button" className={tw.btnSoftSm} onClick={reload} disabled={loading}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} aria-hidden="true" />} Refresh
          </button>
          <button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}>
            <Plus size={15} aria-hidden="true" /> New article
          </button>
        </div>
      </header>

      <section className={tw.filterBar} aria-label="Filter blog articles">
        <form className={tw.searchWrap} onSubmit={handleSearchSubmit}>
          <Search size={16} className={tw.searchIcon} aria-hidden="true" />
          <input className={tw.searchInput} type="search" value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="Search articles" aria-label="Search articles" />
          {searchInput && (
            <button type="button" className={tw.searchClear} onClick={() => { setSearchInput(''); setLoading(true); setPage(1); setQuery(''); }} aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </form>
        <div className={tw.tabRow} role="group" aria-label="Filter by status">
          {[
            { value: '', label: 'All' },
            { value: 'Active', label: 'Active' },
            { value: 'Inactive', label: 'Inactive' },
          ].map(opt => (
            <button key={opt.label} type="button" className={clsx(tw.tabBtn, statusFilter === opt.value ? tw.tabBtnActive : tw.tabBtnInactive)} onClick={() => { setLoading(true); setPage(1); setStatusFilter(opt.value); }}>
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      <section className={tw.tableCard}>
        {loading ? (
          <LoadingState label="Loading blog articles…" />
        ) : error && items.length === 0 ? (
          <EmptyState icon={<AlertTriangle size={24} />} title="Could not load blogs" message={error} action={<button type="button" className={tw.btnPrimary} onClick={reload}>Retry</button>} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<FileText size={24} />}
            title="No blog articles yet"
            message="Draft your first article with banner image, rich formatting and SEO settings."
            action={<button type="button" className={tw.btnPrimary} onClick={() => setModal({ mode: 'new' })}><Plus size={15} aria-hidden="true" /> Create article</button>}
          />
        ) : (
          <div className={tw.tableWrap} tabIndex={0} role="region" aria-label="Blog articles">
            <table className={clsx(tw.table, 'crm-stack-table')}>
              <thead>
                <tr>
                  <th className={tw.th}>Article</th>
                  <th className={tw.th}>Category</th>
                  <th className={tw.th}>Flags</th>
                  <th className={tw.th}>Created</th>
                  <th className={tw.th}>Status</th>
                  <th className={clsx(tw.th, tw.thRight)}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(blog => {
                  const thumb = resolveImageUrl(blog.blog_banner_image, 'Blog', noImageUrl());
                  const isActive = blog.blog_status.toLowerCase() === 'active';
                  const catName = categoryMap.get(blog.blog_categories_ids) || 'General';
                  return (
                    <tr key={blog.id} className="last:[&>td]:border-b-0">
                      <td data-label="Article" className={tw.td}>
                        <div className="flex w-full items-center gap-2.5 text-left">
                          <img src={thumb} alt="" className="h-10 w-[58px] flex-none rounded-[7px] border border-crm-line bg-crm-bg object-cover" onError={e => { e.currentTarget.src = noImageUrl(); }} />
                          <div className="min-w-0">
                            <strong className="block text-[13.5px] font-bold text-crm-forest-deep">{blog.blog_title}</strong>
                            <small className="block font-mono text-[11px] text-crm-muted">/{blog.blog_slug || '—'}</small>
                          </div>
                        </div>
                      </td>
                      <td data-label="Category" className={tw.td}>{catName}</td>
                      <td data-label="Flags" className={tw.td}>
                        <div className={tw.hallChips}>
                          {blog.blog_featured === '1' && <span className={tw.flagChip}><Star size={11} aria-hidden="true" /> Featured</span>}
                          {blog.blog_front === '1' && <span className={tw.flagChip}><Home size={11} aria-hidden="true" /> Home</span>}
                          <span className={tw.mutedText}>{blog.blog_index === '1' ? 'Index' : 'No-Index'}</span>
                        </div>
                      </td>
                      <td data-label="Created" className={tw.td}>{formatDate(blog.created_at)}</td>
                      <td data-label="Status" className={tw.td}>
                        <button type="button" className="cursor-pointer border-0 bg-transparent p-0" onClick={() => void toggleStatus(blog)} disabled={busyId === blog.id} title="Click to toggle status">
                          <Badge tone={activeStatusTone(blog.blog_status)}>{isActive ? 'Active' : 'Inactive'}</Badge>
                        </button>
                      </td>
                      <td className={clsx(tw.td, tw.thRight)}>
                        <div className={tw.rowActions}>
                          <button type="button" className={tw.squareBtn} onClick={() => setViewing(blog)} aria-label="Preview article"><Eye size={14} /></button>
                          <button type="button" className={tw.squareBtn} onClick={() => setModal({ mode: 'edit', id: blog.id })} aria-label="Edit article"><Pencil size={14} /></button>
                          <button type="button" className={clsx(tw.squareBtn, tw.squareBtnDanger)} onClick={() => setPendingDelete(blog)} aria-label="Delete article"><Trash2 size={14} /></button>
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
          <div className={tw.modalBody}>
            {viewing.blog_banner_image && (
              <img src={resolveImageUrl(viewing.blog_banner_image, 'Blog', noImageUrl())} alt={viewing.blog_banner_image_alt || viewing.blog_title} className="max-h-60 w-full rounded-[10px] border border-crm-line object-cover" />
            )}
            {viewing.blog_short_description && <p className="m-0 text-sm font-medium leading-relaxed text-crm-ink-soft">{viewing.blog_short_description}</p>}
            <div className="text-[13.5px] leading-[1.68] text-crm-ink" dangerouslySetInnerHTML={{ __html: viewing.blog_description }} />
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
      .catch(err => { if (alive) setError(errorMessage(err, 'Could not load blog article.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [blogId, isEdit]);

  const wrapSelection = (before: string, after: string) => {
    const el = editorRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = body.slice(start, end) || 'text';
    setBody(body.slice(0, start) + before + selected + after + body.slice(end));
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
    if (!title.trim() || !slug.trim() || !shortDesc.trim() || !plainBody) {
      setTab('general');
      setError('Article title, URL slug, short summary and body content are required.');
      return;
    }
    if (!isEdit && !imageFile) {
      setTab('media');
      setError('Upload a banner image before publishing this article.');
      return;
    }
    setError('');
    setSaving(true);
    const payload: BlogPayload = {
      blog_title: title, blog_slug: slug, blog_short_description: shortDesc, blog_description: body,
      blog_categories_ids: categoryId, blog_banner_image: imageFile, blog_banner_image_alt: imageAlt,
      blog_meta_keywords: keywords, blog_status: status, blog_index: indexFlag,
      blog_front: frontFlag, blog_featured: featuredFlag,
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

  const toolbarBtn = 'grid h-7 min-w-[28px] place-items-center rounded-md border border-crm-line-strong bg-crm-surface px-1.5 text-[11.5px] font-bold text-crm-ink-soft hover:bg-crm-bg hover:text-crm-forest-deep';

  return (
    <Modal title={isEdit ? 'Edit blog article' : 'New blog article'} eyebrow="Content" size="lg" onClose={() => { if (!saving) onClose(); }}>
      {loading ? (
        <div className={tw.modalBody}><LoadingState variant="form" label="Loading article…" /></div>
      ) : (
        <form className={tw.catalogForm} onSubmit={handleSubmit} noValidate>
          <div className={tw.modalBody}>
            {error && <div className={tw.formError} role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}

            <div className={tw.underlineTabs} role="tablist" aria-label="Blog form sections">
              <button type="button" role="tab" aria-selected={tab === 'general'} className={clsx(tw.underlineTab, tab === 'general' ? tw.underlineTabActive : tw.underlineTabInactive)} onClick={() => setTab('general')}>
                <FileText size={14} aria-hidden="true" /> 1. General &amp; content
              </button>
              <button type="button" role="tab" aria-selected={tab === 'media'} className={clsx(tw.underlineTab, tab === 'media' ? tw.underlineTabActive : tw.underlineTabInactive)} onClick={() => setTab('media')}>
                <ImageIcon size={14} aria-hidden="true" /> 2. Banner image
              </button>
              <button type="button" role="tab" aria-selected={tab === 'seo'} className={clsx(tw.underlineTab, tab === 'seo' ? tw.underlineTabActive : tw.underlineTabInactive)} onClick={() => setTab('seo')}>
                <Globe size={14} aria-hidden="true" /> 3. SEO &amp; publishing
              </button>
            </div>

            {tab === 'general' && (
              <div className={tw.formGridTwo}>
                <label className={clsx(tw.field, tw.fieldFull)}>
                  <span className={tw.fieldLabel}>Article title <em className="not-italic text-crm-terracotta">*</em></span>
                  <input
                    className={tw.input}
                    value={title}
                    onChange={e => {
                      setTitle(e.target.value);
                      if (!isEdit && !manualSlug) setSlug(slugify(e.target.value));
                    }}
                    placeholder="e.g. Planning a Bali-Inspired Wedding in Bengaluru"
                  />
                </label>

                <label className={tw.field}>
                  <span className={tw.fieldLabelRow}>
                    <span className={tw.fieldLabel}>URL slug <em className="not-italic text-crm-terracotta">*</em></span>
                    <button type="button" className="inline-flex items-center gap-1 text-[11.5px] font-bold text-crm-gold-ink hover:underline" onClick={() => { setSlug(slugify(title)); setManualSlug(true); }}>
                      <Sparkles size={11} aria-hidden="true" /> Auto slug
                    </button>
                  </span>
                  <input className={tw.input} value={slug} onChange={e => { setManualSlug(true); setSlug(e.target.value); }} placeholder="bali-inspired-wedding" />
                </label>

                <label className={tw.field}>
                  <span className={tw.fieldLabel}>Category</span>
                  <select className={tw.select} value={categoryId} onChange={e => setCategoryId(e.target.value)}>
                    <option value="">Select category…</option>
                    {categories.map(cat => <option key={cat.id} value={String(cat.id)}>{cat.name}</option>)}
                  </select>
                </label>

                <div className={clsx(tw.field, tw.fieldFull)}>
                  <span className={tw.fieldLabel}>Quick add category <small className="font-medium text-crm-soft">Optional</small></span>
                  <div className="flex gap-2">
                    <input className={tw.input} value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} placeholder="New category name" />
                    <button type="button" className={tw.btnSoft} onClick={() => void handleQuickAddCategory()} disabled={addingCat || !newCategoryName.trim()}>
                      {addingCat ? <Spinner size={14} /> : <Plus size={14} aria-hidden="true" />} Add
                    </button>
                  </div>
                </div>

                <label className={clsx(tw.field, tw.fieldFull)}>
                  <span className={tw.fieldLabel}>Short summary / excerpt <em className="not-italic text-crm-terracotta">*</em></span>
                  <textarea className={tw.textarea} rows={2} value={shortDesc} onChange={e => setShortDesc(e.target.value)} placeholder="Displayed on blog cards and meta description" />
                </label>

                <div className={clsx(tw.field, tw.fieldFull)}>
                  <div className={tw.fieldLabelRow}>
                    <span className={tw.fieldLabel}>Full article body (HTML) <em className="not-italic text-crm-terracotta">*</em></span>
                    <div className="inline-flex gap-1">
                      <button type="button" className={toolbarBtn} onClick={() => wrapSelection('<h2>', '</h2>')} title="Heading"><Heading2 size={14} /></button>
                      <button type="button" className={toolbarBtn} onClick={() => wrapSelection('<strong>', '</strong>')} title="Bold"><Bold size={14} /></button>
                      <button type="button" className={toolbarBtn} onClick={() => wrapSelection('<em>', '</em>')} title="Italic"><Italic size={14} /></button>
                      <button type="button" className={toolbarBtn} onClick={() => wrapSelection('<ul>\n  <li>', '</li>\n</ul>')} title="Bullet list"><List size={14} /></button>
                      <button type="button" className={toolbarBtn} onClick={() => wrapSelection('<p>', '</p>')} title="Paragraph" aria-label="Paragraph"><Pilcrow size={14} aria-hidden="true" /></button>
                    </div>
                  </div>
                  <textarea ref={editorRef} className={clsx(tw.textarea, 'font-mono text-[12.5px] leading-[1.55]')} rows={8} value={body} onChange={e => setBody(e.target.value)} placeholder="<p>Write your article content here…</p>" />
                </div>
              </div>
            )}

            {tab === 'media' && (
              <div className={tw.formSection}>
                <label className="flex cursor-pointer flex-col items-center gap-3 rounded-xl border-[1.5px] border-dashed border-crm-line-strong bg-crm-tint p-4.5">
                  <input className="sr-only" type="file" accept="image/*" onChange={handleFile} />
                  {imagePreview ? (
                    <img src={imagePreview} alt="Banner preview" className="max-h-60 w-full rounded-[10px] border border-crm-line object-cover" />
                  ) : (
                    <div className="flex flex-col items-center gap-2 py-6 text-center text-crm-muted">
                      <Upload size={24} aria-hidden="true" />
                      <p className="m-0 text-[12.5px]">Upload article banner (recommended 1200 × 630 px)</p>
                    </div>
                  )}
                  <span className={tw.btnSoftSm}>
                    <Upload size={14} aria-hidden="true" /> {imagePreview ? 'Replace banner' : 'Choose banner image'}
                  </span>
                </label>

                <label className={tw.field}>
                  <span className={tw.fieldLabel}>Banner image alt text</span>
                  <input className={tw.input} value={imageAlt} onChange={e => setImageAlt(e.target.value)} placeholder="Describe the banner image for SEO and accessibility" />
                </label>
              </div>
            )}

            {tab === 'seo' && (
              <div className={tw.formGridTwo}>
                <label className={clsx(tw.field, tw.fieldFull)}>
                  <span className={tw.fieldLabel}>Meta keywords (comma-separated)</span>
                  <input className={tw.input} value={keywords} onChange={e => setKeywords(e.target.value)} placeholder="wedding hall, bengaluru, rooftop garden" />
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

                <label className={tw.field}>
                  <span className={tw.fieldLabel}>Search engine indexing</span>
                  <select className={tw.select} value={indexFlag} onChange={e => setIndexFlag(e.target.value === '0' ? '0' : '1')}>
                    <option value="1">Index</option>
                    <option value="0">No-Index</option>
                  </select>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-[11px] border border-crm-line-strong bg-crm-tint px-3.5 py-3">
                  <input type="checkbox" className="mt-1 accent-crm-forest" checked={featuredFlag === '1'} onChange={e => setFeaturedFlag(e.target.checked ? '1' : '0')} />
                  <span>
                    <strong className="flex items-center gap-1.5 text-[13px] font-bold text-crm-forest-deep"><Star size={13} aria-hidden="true" /> Featured article</strong>
                    <small className="block text-[11.5px] text-crm-muted">Highlight in the featured carousel</small>
                  </span>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-[11px] border border-crm-line-strong bg-crm-tint px-3.5 py-3">
                  <input type="checkbox" className="mt-1 accent-crm-forest" checked={frontFlag === '1'} onChange={e => setFrontFlag(e.target.checked ? '1' : '0')} />
                  <span>
                    <strong className="flex items-center gap-1.5 text-[13px] font-bold text-crm-forest-deep"><Home size={13} aria-hidden="true" /> Show on homepage</strong>
                    <small className="block text-[11.5px] text-crm-muted">Include in the front-page blog rail</small>
                  </span>
                </label>
              </div>
            )}
          </div>

          <div className={tw.modalFooter}>
            <span className={tw.modalFootNote}>Published articles sync with the website blog.</span>
            <div className={tw.modalFootActions}>
              <button type="button" className={tw.btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
              <button type="submit" className={tw.btnPrimary} disabled={saving}>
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
