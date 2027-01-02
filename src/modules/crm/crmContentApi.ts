import {
  ApiError,
  asRecord,
  captureImageUrls,
  extractList,
  extractPagination,
  extractRecord,
  type PaginationMeta,
} from '../../lib/api';
import {
  crmRequest,
  isCompatibilityError,
  patchStatus,
  queryString,
  type CategoryItem,
} from './crmApi';

/* -------------------------------------------------------------------------- */
/* Helper for soft-deactivate fallback when backend controllers lack destroy() */
/* -------------------------------------------------------------------------- */

export async function deleteOrDeactivate(
  deletePath: string,
  deactivate: () => Promise<unknown>,
  fallbackMessage: string,
): Promise<{ deactivated: boolean; message?: string }> {
  try {
    const res = await crmRequest<unknown>(deletePath, { method: 'DELETE' });
    const root = asRecord(res);
    return {
      deactivated: false,
      message: typeof root?.message === 'string' && root.message.trim() ? root.message : undefined,
    };
  } catch (error) {
    if (error instanceof ApiError && (error.status === 500 || error.status === 405 || /destroy|undefined method/i.test(error.message))) {
      await deactivate();
      return { deactivated: true, message: fallbackMessage };
    }
    throw error;
  }
}

/* -------------------------------------------------------------------------- */
/* Categories (VV Studio CRM API)                                              */
/* -------------------------------------------------------------------------- */

export async function getCategoriesPage(params: {
  page?: number;
  search?: string;
  status?: string;
  perPage?: number;
} = {}): Promise<{ items: CategoryItem[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', status = '', perPage = 10 } = params;
  const query = queryString({
    page,
    per_page: perPage,
    search: search.trim() || undefined,
    q: search.trim() || undefined,
    status: status || undefined,
    category_status: status || undefined,
  });
  const res = await crmRequest<unknown>('/category' + query);
  const raw = extractList<Record<string, unknown>>(res, ['categories', 'category']);
  const items = raw.map(r => ({
    id: Number(r.id) || 0,
    name: String(r.category_name ?? r.categories ?? r.name ?? '').trim(),
    status: String(r.category_status ?? r.categories_status ?? r.status ?? 'Active').trim() || 'Active',
  })).filter(c => c.id > 0);
  return { items, pagination: extractPagination(res, items.length) };
}

export async function getCategory(id: number | string): Promise<CategoryItem> {
  const res = await crmRequest<unknown>('/category/' + id);
  const r = extractRecord<Record<string, unknown>>(res, ['category', 'categories']);
  if (!r) throw new ApiError('That category could not be found.', 404);
  return {
    id: Number(r.id) || 0,
    name: String(r.category_name ?? r.categories ?? r.name ?? '').trim(),
    status: String(r.category_status ?? r.categories_status ?? r.status ?? 'Active').trim() || 'Active',
  };
}

export async function updateCategory(id: number | string, payload: { name: string; status: string }): Promise<unknown> {
  const form = new FormData();
  form.append('category_name', payload.name.trim());
  form.append('category_status', payload.status.trim());
  form.append('_method', 'PUT');
  try {
    return await crmRequest('/category/' + id, { method: 'POST', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/category/' + id, {
      method: 'PUT',
      body: { category_name: payload.name.trim(), category_status: payload.status.trim() },
    });
  }
}

export async function updateCategoryStatus(id: number | string, status: string): Promise<unknown> {
  return patchStatus('/categorys/' + id + '/status', 'category_status', status);
}

export async function deleteCategory(id: number | string): Promise<{ deactivated: boolean; message?: string }> {
  return deleteOrDeactivate(
    '/category/' + id,
    () => updateCategoryStatus(id, 'Inactive'),
    'Category deactivated because permanent delete is not enabled on the server.',
  );
}

/* -------------------------------------------------------------------------- */
/* Blogs Gallery (VV Studio CRM API)                                           */
/* -------------------------------------------------------------------------- */

export type GalleryRecord = {
  id: number;
  gallery_image: string;
  gallery_status: string;
  created_at: string;
};

function normalizeGallery(value: unknown): GalleryRecord | null {
  const r = asRecord(value);
  if (!r) return null;
  const id = Number(r.id);
  const str = (...keys: string[]) => {
    for (const k of keys) {
      const v = r[k];
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return '';
  };
  return {
    id: Number.isFinite(id) ? id : 0,
    gallery_image: str('gallery_image', 'gallery_images', 'gallery_photo', 'image', 'photo', 'file'),
    gallery_status: str('gallery_status', 'status') || 'Active',
    created_at: str('created_at', 'gallery_created_date', 'date'),
  };
}

function buildGalleryForm(file?: File | null, status?: string, isUpdate = false): FormData {
  const form = new FormData();
  if (file) {
    form.append('gallery_image', file, file.name);
    form.append('image', file, file.name);
    form.append('gallery_photo', file, file.name);
  }
  if (isUpdate && status) {
    form.append('gallery_status', status.trim());
    form.append('status', status.trim());
  }
  if (isUpdate) form.append('_method', 'PUT');
  return form;
}

export async function getGalleriesPage(params: {
  page?: number;
  search?: string;
  status?: string;
  perPage?: number;
} = {}): Promise<{ items: GalleryRecord[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', status = '', perPage = 12 } = params;
  const query = queryString({
    page,
    per_page: perPage,
    search: search.trim() || undefined,
    q: search.trim() || undefined,
    status: status || undefined,
    gallery_status: status || undefined,
  });
  const res = await crmRequest<unknown>('/gallery' + query);
  captureImageUrls(res);
  const raw = extractList<unknown>(res, ['galleries', 'gallery', 'gallerys']);
  const items = raw.map(normalizeGallery).filter((g): g is GalleryRecord => g !== null);
  return { items, pagination: extractPagination(res, items.length) };
}

export async function createGalleryItem(file: File): Promise<unknown> {
  return crmRequest('/gallery', { method: 'POST', body: buildGalleryForm(file, undefined, false) });
}

export async function updateGalleryItem(id: number | string, payload: { file?: File | null; status: string }): Promise<unknown> {
  const form = buildGalleryForm(payload.file, payload.status, true);
  try {
    return await crmRequest('/gallery/' + id, { method: 'POST', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/gallery/' + id, { method: 'PUT', body: buildGalleryForm(payload.file, payload.status, false) });
  }
}

export async function updateGalleryStatus(id: number | string, status: string): Promise<unknown> {
  return patchStatus('/gallerys/' + id + '/status', 'gallery_status', status);
}

export async function deleteGalleryItem(id: number | string): Promise<{ deactivated: boolean; message?: string }> {
  return deleteOrDeactivate(
    '/gallery/' + id,
    () => updateGalleryStatus(id, 'Inactive'),
    'Photo deactivated because permanent delete is not enabled on the server.',
  );
}

/* -------------------------------------------------------------------------- */
/* Clients (VV Studio CRM API)                                                 */
/* -------------------------------------------------------------------------- */

export type ClientRecord = {
  id: number;
  clients_name: string;
  clients_image: string;
  clients_status: string;
  created_at: string;
};

function normalizeClient(value: unknown): ClientRecord | null {
  const r = asRecord(value);
  if (!r) return null;
  const id = Number(r.id);
  const str = (...keys: string[]) => {
    for (const k of keys) {
      const v = r[k];
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return '';
  };
  return {
    id: Number.isFinite(id) ? id : 0,
    clients_name: str('clients_name', 'client_name', 'name') || 'Unnamed client',
    clients_image: str('clients_image', 'client_image', 'image', 'logo'),
    clients_status: str('clients_status', 'client_status', 'status') || 'Active',
    created_at: str('created_at', 'date'),
  };
}

function buildClientForm(payload: { name: string; file?: File | null; status?: string }, isUpdate: boolean): FormData {
  const form = new FormData();
  form.append('clients_name', payload.name.trim());
  if (payload.file) form.append('clients_image', payload.file, payload.file.name);
  if (isUpdate && payload.status) form.append('clients_status', payload.status.trim());
  if (isUpdate) form.append('_method', 'PUT');
  return form;
}

export async function getClientsPage(params: {
  page?: number;
  search?: string;
  status?: string;
  perPage?: number;
} = {}): Promise<{ items: ClientRecord[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', status = '', perPage = 10 } = params;
  const query = queryString({
    page,
    per_page: perPage,
    search: search.trim() || undefined,
    q: search.trim() || undefined,
    status: status || undefined,
    clients_status: status || undefined,
  });
  const res = await crmRequest<unknown>('/client' + query);
  captureImageUrls(res);
  const raw = extractList<unknown>(res, ['clients', 'client']);
  const items = raw.map(normalizeClient).filter((c): c is ClientRecord => c !== null);
  return { items, pagination: extractPagination(res, items.length) };
}

export async function getClient(id: number | string): Promise<ClientRecord> {
  const res = await crmRequest<unknown>('/client/' + id);
  captureImageUrls(res);
  const record = extractRecord<Record<string, unknown>>(res, ['client', 'clients']);
  const item = normalizeClient(record);
  if (!item) throw new ApiError('That client could not be found.', 404);
  return item;
}

export async function createClient(payload: { name: string; file?: File | null }): Promise<unknown> {
  return crmRequest('/client', { method: 'POST', body: buildClientForm(payload, false) });
}

export async function updateClient(id: number | string, payload: { name: string; file?: File | null; status: string }): Promise<unknown> {
  const form = buildClientForm(payload, true);
  try {
    return await crmRequest('/client/' + id, { method: 'POST', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/client/' + id, { method: 'PUT', body: buildClientForm(payload, false) });
  }
}

export async function updateClientStatus(id: number | string, status: string): Promise<unknown> {
  return patchStatus('/clients/' + id + '/status', 'clients_status', status);
}

export async function deleteClient(id: number | string): Promise<{ deactivated: boolean; message?: string }> {
  return deleteOrDeactivate(
    '/client/' + id,
    () => updateClientStatus(id, 'Inactive'),
    'Client deactivated because permanent delete is not enabled on the server.',
  );
}

/* -------------------------------------------------------------------------- */
/* Newsletter Subscribers (VV Studio CRM API)                                  */
/* -------------------------------------------------------------------------- */

export type NewsletterRecord = {
  id: number;
  email: string;
  created_at: string;
};

export async function getNewslettersPage(params: {
  page?: number;
  search?: string;
  perPage?: number;
} = {}): Promise<{ items: NewsletterRecord[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', perPage = 10 } = params;
  const query = queryString({
    page,
    per_page: perPage,
    search: search.trim() || undefined,
    q: search.trim() || undefined,
  });
  const res = await crmRequest<unknown>('/newsletter' + query);
  const raw = extractList<Record<string, unknown>>(res, ['newsletters', 'newsletter', 'subscribers']);
  const items = raw.map(r => ({
    id: Number(r.id) || 0,
    email: String(r.email ?? r.newsletter_email ?? r.newsletterEmail ?? '').trim(),
    created_at: typeof r.created_at === 'string' ? r.created_at : '',
  })).filter(n => n.email.length > 0 || n.id > 0);
  return { items, pagination: extractPagination(res, items.length) };
}

export async function deleteNewsletter(id: number | string): Promise<unknown> {
  return crmRequest('/newsletter/' + id, { method: 'DELETE' });
}
