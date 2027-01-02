import {
  ApiError,
  apiRequest,
  asRecord,
  captureImageUrls,
  extractList,
  extractPagination,
  extractRecord,
  getActiveFunctions,
  getActiveHalls,
  type FunctionImage,
  type FunctionItem,
  type Hall,
  type HallImage,
  type PaginationMeta,
} from '../../lib/api';

export { getActiveFunctions, getActiveHalls };
export type { FunctionImage, FunctionItem, Hall, HallImage };

/* -------------------------------------------------------------------------- */
/* Session + request plumbing                                                  */
/* -------------------------------------------------------------------------- */

const TOKEN_KEY = 'aarambika_crm_token';
const USER_KEY = 'aarambika_crm_user';

export type CrmUser = {
  name: string;
  username?: string;
  email?: string;
  role?: string;
};

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getToken(): string {
  return storage()?.getItem(TOKEN_KEY) || '';
}

export function saveSession(token: string, user: CrmUser) {
  const store = storage();
  if (!store) return;
  store.setItem(TOKEN_KEY, token);
  store.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  const store = storage();
  if (!store) return;
  store.removeItem(TOKEN_KEY);
  store.removeItem(USER_KEY);
}

export function getStoredUser(): CrmUser | null {
  const raw = storage()?.getItem(USER_KEY);
  if (!raw) return null;
  try {
    const parsed = asRecord(JSON.parse(raw));
    if (!parsed) return null;
    return {
      name: typeof parsed.name === 'string' && parsed.name ? parsed.name : 'Administrator',
      username: typeof parsed.username === 'string' ? parsed.username : undefined,
      email: typeof parsed.email === 'string' ? parsed.email : undefined,
      role: typeof parsed.role === 'string' ? parsed.role : undefined,
    };
  } catch {
    return null;
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

type CrmRequestOptions = {
  method?: string;
  body?: FormData | Record<string, unknown> | null;
  signal?: AbortSignal;
  allowUnauthorized?: boolean;
};

function envelopeError(response: unknown): ApiError | null {
  const root = asRecord(response);
  if (!root) return null;
  const code = Number(root.code);
  const failed = (Number.isFinite(code) && code >= 400) || root.success === false || root.success === 'false' || root.status === false;
  if (!failed) return null;
  const message = typeof root.message === 'string' && root.message.trim()
    ? root.message
    : typeof root.error === 'string' && root.error.trim()
      ? root.error
      : 'The server could not complete the request.';
  const errors = root.errors && typeof root.errors === 'object'
    ? (root.errors as Record<string, string[] | string>)
    : undefined;
  return new ApiError(message, Number.isFinite(code) ? code : undefined, errors, response);
}

async function crmRequest<T>(path: string, options: CrmRequestOptions = {}): Promise<T> {
  try {
    const response = await apiRequest<T>(path, {
      method: options.method,
      body: options.body,
      signal: options.signal,
      token: getToken(),
    });
    const failure = envelopeError(response);
    if (failure) throw failure;
    return response;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && !options.allowUnauthorized) {
      unauthorizedHandler?.();
    }
    throw error;
  }
}

/* -------------------------------------------------------------------------- */
/* Authentication                                                              */
/* -------------------------------------------------------------------------- */

type LoginResult = { token: string; user: CrmUser };

function firstToken(candidates: unknown[]): string {
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

export async function loginCrm(username: string, password: string): Promise<LoginResult> {
  const form = new FormData();
  form.append('username', username.trim());
  form.append('password', password.trim());
  const res = await apiRequest<unknown>('/panel-login', { method: 'POST', body: form });
  const root = asRecord(res) || {};
  const data = asRecord(root.data);
  const info = asRecord(root.UserInfo) || asRecord(root.userInfo) || asRecord(data?.UserInfo)
    || asRecord(data?.userInfo) || asRecord(data?.user) || data || root;
  const token = firstToken([
    info?.token, info?.access_token, root.token, root.access_token,
    data?.token, data?.access_token,
  ]);
  const code = Number(root.code);
  const failure = envelopeError(res);
  if (!token || failure || (Number.isFinite(code) && code >= 400)) {
    const message = typeof root.message === 'string' && root.message.trim()
      ? root.message
      : 'Invalid username or password. Please check your credentials and try again.';
    throw new ApiError(message, Number.isFinite(code) ? code : 401, undefined, res);
  }
  const pick = (...values: unknown[]) => {
    for (const value of values) {
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
    return '';
  };
  const name = pick(info?.name, info?.full_name, info?.username, info?.user_name, info?.email) || 'Administrator';
  const user: CrmUser = {
    name,
    username: pick(info?.username, info?.user_name, username) || undefined,
    email: pick(info?.email, info?.email_id) || undefined,
    role: pick(info?.role, info?.role_name, info?.user_type) || undefined,
  };
  saveSession(token, user);
  return { token, user };
}

export async function logoutCrm(): Promise<void> {
  const token = getToken();
  try {
    if (token) await apiRequest<unknown>('/panel-logout', { method: 'POST', token });
  } catch {
    /* Clear the local session even when the network call fails. */
  } finally {
    clearSession();
    invalidateBookings();
  }
}

/* -------------------------------------------------------------------------- */
/* Halls + functions                                                           */
/* -------------------------------------------------------------------------- */

export type CatalogKind = 'hall' | 'function';

export type CatalogImagePayload =
  | { kind: 'existing'; id: number; file?: File | null; sortOrder: number; status?: string; existingName?: string }
  | { kind: 'new'; file: File; sortOrder: number; status?: string };

export type CatalogPayload = {
  name: string;
  status: string;
  images: CatalogImagePayload[];
};

export type CatalogPageResult<T> = {
  items: T[];
  pagination: PaginationMeta;
};

function queryString(params: Record<string, string | number | undefined | null>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    query.set(key, String(value));
  }
  const result = query.toString();
  return result ? '?' + result : '';
}

function normalizeImages<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  const root = asRecord(value);
  if (root && Array.isArray(root.data)) return root.data as T[];
  return [];
}

export async function getHallsPage(params: { page?: number; search?: string; perPage?: number } = {}): Promise<CatalogPageResult<Hall>> {
  const { page = 1, search = '', perPage = 10 } = params;
  const query = queryString({ page, per_page: perPage, search: search.trim() || undefined });
  const res = await crmRequest<unknown>('/hall' + query);
  captureImageUrls(res);
  const items = extractList<Hall>(res, ['halls', 'hall']).map(hall => ({
    ...hall,
    images: normalizeImages<HallImage>(hall.images),
  }));
  return { items, pagination: extractPagination(res, items.length) };
}

export async function getHall(id: number | string): Promise<Hall> {
  const res = await crmRequest<unknown>('/hall/' + id);
  captureImageUrls(res);
  const root = asRecord(res);
  const data = asRecord(root?.data);
  const record = extractRecord<Hall>(res, ['hall']);
  if (!record) throw new ApiError('That hall could not be found.', 404);
  const images = normalizeImages<HallImage>(record.images ?? data?.images ?? root?.images).filter(Boolean);
  return { ...record, images };
}

export async function getFunctionsPage(params: { page?: number; search?: string; perPage?: number } = {}): Promise<CatalogPageResult<FunctionItem>> {
  const { page = 1, search = '', perPage = 10 } = params;
  const query = queryString({ page, per_page: perPage, search: search.trim() || undefined });
  const res = await crmRequest<unknown>('/functions' + query);
  captureImageUrls(res);
  const items = extractList<FunctionItem>(res, ['functions', 'function']).map(fn => ({
    ...fn,
    images: normalizeImages<FunctionImage>(fn.images),
  }));
  return { items, pagination: extractPagination(res, items.length) };
}

export async function getFunctionItem(id: number | string): Promise<FunctionItem> {
  const res = await crmRequest<unknown>('/functions/' + id);
  captureImageUrls(res);
  const root = asRecord(res);
  const data = asRecord(root?.data);
  const record = extractRecord<FunctionItem>(res, ['functions', 'function']);
  if (!record) throw new ApiError('That function could not be found.', 404);
  const images = normalizeImages<FunctionImage>(record.images ?? data?.images ?? root?.images).filter(Boolean);
  return { ...record, images };
}

function buildCatalogForm(kind: CatalogKind, payload: CatalogPayload, update: boolean, spoofMethod: boolean): FormData {
  const config = kind === 'hall'
    ? { name: 'hall', status: 'hall_status', image: 'hall_images', imageStatus: 'hall_images_status', sort: 'hall_images_sort_order' }
    : { name: 'functions', status: 'functions_status', image: 'functions_images', imageStatus: 'functions_images_status', sort: 'functions_images_sort_order' };
  const form = new FormData();
  form.append(config.name, payload.name.trim());
  form.append(config.status, payload.status);

  const ordered = payload.images
    .map((image, index) => ({ image, index }))
    .sort((a, b) => (a.image.sortOrder - b.image.sortOrder) || (a.index - b.index));

  ordered.forEach(({ image }, index) => {
    const prefix = 'images[' + index + ']';
    form.append(prefix + '[' + config.sort + ']', String(index + 1));
    if (image.kind === 'existing') {
      form.append(prefix + '[id]', String(image.id));
      if (image.status) form.append(prefix + '[' + config.imageStatus + ']', image.status);
      if (image.file) form.append(prefix + '[' + config.image + ']', image.file, image.file.name);
      else if (image.existingName) form.append(prefix + '[' + config.image + ']', image.existingName);
    } else {
      form.append(prefix + '[' + config.image + ']', image.file, image.file.name);
      if (update || image.status) form.append(prefix + '[' + config.imageStatus + ']', image.status || 'Active');
    }
  });

  if (update && spoofMethod) form.append('_method', 'PUT');
  return form;
}

function isCompatibilityError(error: unknown): boolean {
  return error instanceof ApiError && [405, 406, 415].includes(error.status || 0);
}

export async function createHall(payload: CatalogPayload): Promise<unknown> {
  return crmRequest('/hall', { method: 'POST', body: buildCatalogForm('hall', payload, false, false) });
}

export async function updateHall(id: number | string, payload: CatalogPayload): Promise<unknown> {
  try {
    return await crmRequest('/hall/' + id, { method: 'POST', body: buildCatalogForm('hall', payload, true, true) });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/hall/' + id, { method: 'PUT', body: buildCatalogForm('hall', payload, true, false) });
  }
}

export async function setHallStatus(id: number | string, status: string): Promise<unknown> {
  return patchStatus('/halls/' + id + '/status', 'hall_status', status);
}

export async function deleteHallImage(imageId: number | string): Promise<unknown> {
  return crmRequest('/delete-hall-images/' + imageId, { method: 'DELETE' });
}

export async function createFunctionItem(payload: CatalogPayload): Promise<unknown> {
  return crmRequest('/functions', { method: 'POST', body: buildCatalogForm('function', payload, false, false) });
}

export async function updateFunctionItem(id: number | string, payload: CatalogPayload): Promise<unknown> {
  try {
    return await crmRequest('/functions/' + id, { method: 'POST', body: buildCatalogForm('function', payload, true, true) });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/functions/' + id, { method: 'PUT', body: buildCatalogForm('function', payload, true, false) });
  }
}

export async function setFunctionStatus(id: number | string, status: string): Promise<unknown> {
  return patchStatus('/functionss/' + id + '/status', 'functions_status', status);
}

export async function deleteFunctionImage(imageId: number | string): Promise<unknown> {
  return crmRequest('/delete-functions-images/' + imageId, { method: 'DELETE' });
}

async function patchStatus(path: string, statusKey: string, status: string): Promise<unknown> {
  try {
    return await crmRequest(path, { method: 'PATCH', body: { [statusKey]: status } });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    const form = new FormData();
    form.append(statusKey, status);
    return crmRequest(path, { method: 'PATCH', body: form });
  }
}

/* -------------------------------------------------------------------------- */
/* Bookings                                                                    */
/* -------------------------------------------------------------------------- */

export const BOOKING_STATUSES = ['Pending', 'Confirmed', 'Cancel', 'Finish'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export type BookingTime = {
  id?: number;
  booking_from_time: string;
  booking_to_time: string;
};

export type Booking = {
  id: number;
  booking_from_date: string;
  booking_to_date: string;
  booking_full_name: string;
  booking_mobile_no: string;
  booking_email_id: string;
  booking_address: string;
  booking_function_id: string;
  booking_hall_ids: string[];
  booking_amount: number;
  booking_status: string;
  times: BookingTime[];
  created_at: string;
  updated_at: string;
  raw: Record<string, unknown>;
};

export type BookingTimePayload = BookingTime;

export type BookingPayload = {
  booking_from_date: string;
  booking_to_date: string;
  booking_full_name: string;
  booking_mobile_no: string;
  booking_email_id: string;
  booking_address: string;
  booking_function_id: string;
  booking_hall_ids: string[];
  booking_amount: number;
  booking_status: string;
  times: BookingTimePayload[];
};

function dateOnly(value: unknown): string {
  if (typeof value !== 'string') return '';
  const match = value.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : value.slice(0, 10);
}

function parseIdList(value: unknown): string[] {
  const out: string[] = [];
  const add = (item: unknown) => {
    if (item === null || item === undefined || item === '') return;
    if (Array.isArray(item)) {
      item.forEach(add);
      return;
    }
    if (typeof item === 'object') {
      const record = asRecord(item);
      if (!record) return;
      const pivot = asRecord(record.pivot);
      const id = record.hall_id ?? record.booking_hall_id ?? record.id ?? pivot?.hall_id;
      if (id !== undefined && id !== null) out.push(String(id));
      return;
    }
    const text = String(item).trim();
    if (!text) return;
    if (text.startsWith('[') || text.startsWith('"')) {
      try {
        add(JSON.parse(text));
        return;
      } catch {
        /* fall through to delimiter parsing */
      }
    }
    if (text.includes(',') || text.includes('|')) {
      text.split(/[,|]/).forEach(add);
      return;
    }
    out.push(text);
  };
  add(value);
  return Array.from(new Set(out));
}

function normalizeTimes(value: unknown): BookingTime[] {
  if (!Array.isArray(value)) return [];
  return value
    .map(item => {
      const record = asRecord(item);
      if (!record) return null;
      const from = String(record.booking_from_time ?? record.from_time ?? '').trim();
      const to = String(record.booking_to_time ?? record.to_time ?? '').trim();
      if (!from && !to) return null;
      const id = Number(record.id);
      return {
        ...(Number.isFinite(id) && id > 0 ? { id } : {}),
        booking_from_time: from,
        booking_to_time: to,
      } as BookingTime;
    })
    .filter((item): item is BookingTime => item !== null);
}

export function normalizeBooking(value: unknown): Booking | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = Number(record.id);
  const functionId = record.booking_function_id ?? record.function_id ?? record.functions_id;
  return {
    id: Number.isFinite(id) ? id : 0,
    booking_from_date: dateOnly(record.booking_from_date ?? record.from_date),
    booking_to_date: dateOnly(record.booking_to_date ?? record.to_date),
    booking_full_name: String(record.booking_full_name ?? record.full_name ?? '').trim(),
    booking_mobile_no: String(record.booking_mobile_no ?? record.mobile_no ?? '').trim(),
    booking_email_id: String(record.booking_email_id ?? record.email_id ?? record.email ?? '').trim(),
    booking_address: String(record.booking_address ?? record.address ?? '').trim(),
    booking_function_id: functionId === null || functionId === undefined ? '' : String(functionId),
    booking_hall_ids: parseIdList(record.booking_hall_ids ?? record.hall_ids ?? record.booking_halls ?? record.halls),
    booking_amount: Number(record.booking_amount ?? record.amount ?? 0) || 0,
    booking_status: String(record.booking_status ?? record.status ?? 'Pending').trim() || 'Pending',
    times: normalizeTimes(record.times ?? record.booking_times ?? record.booking_time),
    created_at: typeof record.created_at === 'string' ? record.created_at : '',
    updated_at: typeof record.updated_at === 'string' ? record.updated_at : '',
    raw: record,
  };
}

function normalizeBookings(list: unknown[]): Booking[] {
  return list.map(normalizeBooking).filter((item): item is Booking => item !== null);
}

export async function getBookingsPage(params: { page?: number; search?: string; perPage?: number } = {}): Promise<{ items: Booking[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', perPage = 10 } = params;
  const query = queryString({ page, per_page: perPage, search: search.trim() || undefined });
  const res = await crmRequest<unknown>('/booking' + query);
  const raw = extractList<unknown>(res, ['bookings', 'booking']);
  const items = normalizeBookings(raw);
  return { items, pagination: extractPagination(res, items.length) };
}

let bookingCache: { at: number; items: Booking[] } | null = null;

export function invalidateBookings() {
  bookingCache = null;
}

/** Collect every booking page (bounded) so dashboard, filters and exports see the full list. */
export async function getAllBookings(force = false): Promise<Booking[]> {
  if (!force && bookingCache && Date.now() - bookingCache.at < 30_000) return bookingCache.items;
  const first = await getBookingsPage({ page: 1, perPage: 100 });
  const byId = new Map<string, Booking>();
  const collect = (items: Booking[]) => items.forEach(item => byId.set(String(item.id), item));
  collect(first.items);
  const lastPage = Math.min(first.pagination.lastPage, 20);
  if (lastPage > 1) {
    const rest = await Promise.all(
      Array.from({ length: lastPage - 1 }, (_, index) => getBookingsPage({ page: index + 2, perPage: 100 })),
    );
    rest.forEach(page => collect(page.items));
  }
  const items = Array.from(byId.values()).sort((a, b) => {
    const ad = a.booking_from_date || a.created_at;
    const bd = b.booking_from_date || b.created_at;
    return bd.localeCompare(ad) || b.id - a.id;
  });
  bookingCache = { at: Date.now(), items };
  return items;
}

export async function getBooking(id: number | string): Promise<Booking> {
  const res = await crmRequest<unknown>('/booking/' + id);
  const root = asRecord(res);
  const data = asRecord(root?.data);
  const record = extractRecord<Record<string, unknown>>(res, ['booking']);
  const booking = normalizeBooking(record);
  if (!booking) throw new ApiError('That booking could not be found.', 404);
  if (!booking.times.length && data) {
    booking.times = normalizeTimes(data.times ?? data.booking_times);
  }
  return booking;
}

function bookingJson(payload: BookingPayload): Record<string, unknown> {
  return {
    booking_from_date: payload.booking_from_date,
    booking_to_date: payload.booking_to_date || null,
    booking_full_name: payload.booking_full_name,
    booking_mobile_no: payload.booking_mobile_no,
    booking_email_id: payload.booking_email_id || null,
    booking_address: payload.booking_address || null,
    booking_function_id: payload.booking_function_id,
    booking_hall_ids: payload.booking_hall_ids,
    booking_amount: payload.booking_amount,
    booking_status: payload.booking_status,
    times: payload.times.map(time => ({
      ...(time.id ? { id: time.id } : {}),
      booking_from_time: time.booking_from_time,
      booking_to_time: time.booking_to_time,
    })),
  };
}

function bookingForm(payload: BookingPayload): FormData {
  const form = new FormData();
  form.append('booking_from_date', payload.booking_from_date);
  form.append('booking_to_date', payload.booking_to_date || '');
  form.append('booking_full_name', payload.booking_full_name);
  form.append('booking_mobile_no', payload.booking_mobile_no);
  form.append('booking_email_id', payload.booking_email_id || '');
  form.append('booking_address', payload.booking_address || '');
  form.append('booking_function_id', payload.booking_function_id);
  payload.booking_hall_ids.forEach(id => form.append('booking_hall_ids[]', id));
  form.append('booking_amount', String(payload.booking_amount));
  form.append('booking_status', payload.booking_status);
  payload.times.forEach((time, index) => {
    if (time.id) form.append('times[' + index + '][id]', String(time.id));
    form.append('times[' + index + '][booking_from_time]', time.booking_from_time);
    form.append('times[' + index + '][booking_to_time]', time.booking_to_time);
  });
  return form;
}

export async function createBooking(payload: BookingPayload): Promise<unknown> {
  try {
    return await crmRequest('/booking', { method: 'POST', body: bookingJson(payload) });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/booking', { method: 'POST', body: bookingForm(payload) });
  }
}

export async function updateBooking(id: number | string, payload: BookingPayload): Promise<unknown> {
  try {
    return await crmRequest('/booking/' + id, { method: 'PUT', body: bookingJson(payload) });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    const form = bookingForm(payload);
    form.append('_method', 'PUT');
    try {
      return await crmRequest('/booking/' + id, { method: 'POST', body: form });
    } catch (second) {
      if (!isCompatibilityError(second)) throw second;
      return crmRequest('/booking/' + id, { method: 'PUT', body: bookingForm(payload) });
    }
  }
}

export async function updateBookingStatus(id: number | string, status: string): Promise<unknown> {
  try {
    return await crmRequest('/bookings/' + id + '/status', { method: 'PATCH', body: { booking_status: status } });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    const form = new FormData();
    form.append('booking_status', status);
    return crmRequest('/bookings/' + id + '/status', { method: 'PATCH', body: form });
  }
}

export async function deleteBookingTime(timeId: number | string): Promise<unknown> {
  return crmRequest('/delete-booking-time/' + timeId, { method: 'DELETE' });
}

export type BookingReportParams = {
  from_date: string;
  to_date: string;
  booking_status: string;
};

export async function getBookingReport(params: BookingReportParams): Promise<unknown> {
  const body: Record<string, unknown> = {
    from_date: params.from_date,
    to_date: params.to_date,
    ...(params.booking_status ? { booking_status: params.booking_status } : {}),
  };
  try {
    return await crmRequest('/getBookingReport', { method: 'POST', body });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    const form = new FormData();
    form.append('from_date', params.from_date);
    form.append('to_date', params.to_date);
    if (params.booking_status) form.append('booking_status', params.booking_status);
    return crmRequest('/getBookingReport', { method: 'POST', body: form });
  }
}

/* -------------------------------------------------------------------------- */
/* Panel status, profile, password & company (VV Studio CRM API)               */
/* -------------------------------------------------------------------------- */

export async function checkPanelStatus(): Promise<Record<string, unknown> | null> {
  try {
    const res = await apiRequest<unknown>('/panel-check-status');
    captureImageUrls(res);
    return asRecord(res);
  } catch {
    return null;
  }
}

export async function sendPasswordReset(username: string, email: string): Promise<string> {
  const form = new FormData();
  form.append('username', username.trim());
  form.append('email', email.trim());
  const res = await apiRequest<unknown>('/panel-send-password', { method: 'POST', body: form });
  const failure = envelopeError(res);
  if (failure) throw failure;
  const root = asRecord(res);
  return typeof root?.message === 'string' && root.message.trim()
    ? root.message
    : 'Password reset instructions have been sent.';
}

export type CrmProfile = {
  username?: string;
  name?: string;
  mobile: string;
  email: string;
  role?: string;
};

export async function fetchProfile(): Promise<CrmProfile> {
  const res = await crmRequest<unknown>('/panel-fetch-profile');
  const root = asRecord(res);
  const data = asRecord(root?.data) || asRecord(root?.user) || asRecord(root?.profile) || root || {};
  const str = (...vals: unknown[]) => {
    for (const v of vals) if (typeof v === 'string' && v.trim()) return v.trim();
    return '';
  };
  return {
    username: str(data.username, data.user_name) || undefined,
    name: str(data.name, data.full_name, data.username) || undefined,
    mobile: str(data.mobile, data.mobile_no, data.phone),
    email: str(data.email, data.email_id),
    role: str(data.role, data.role_name, data.user_type) || undefined,
  };
}

export async function updateProfile(payload: { mobile: string; email: string }): Promise<unknown> {
  const form = new FormData();
  form.append('mobile', payload.mobile.trim());
  form.append('email', payload.email.trim());
  form.append('_method', 'PUT');
  try {
    return await crmRequest('/panel-update-profile', { method: 'POST', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/panel-update-profile', {
      method: 'PUT',
      body: { mobile: payload.mobile.trim(), email: payload.email.trim() },
    });
  }
}

export async function changePassword(payload: {
  username: string;
  old_password: string;
  new_password: string;
}): Promise<unknown> {
  const form = new FormData();
  form.append('username', payload.username.trim());
  form.append('old_password', payload.old_password.trim());
  form.append('new_password', payload.new_password.trim());
  return crmRequest('/panel-change-password', { method: 'POST', body: form });
}

export type CompanySettings = {
  company_name: string;
  company_short: string;
  company_email: string;
  company_mobile_no: string;
  company_landline_no: string;
  company_address: string;
  company_place: string;
  company_logo: string;
  raw: Record<string, unknown>;
};

function normalizeCompany(record: Record<string, unknown> | null): CompanySettings {
  const s = (v: unknown) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim());
  return {
    company_name: s(record?.company_name),
    company_short: s(record?.company_short),
    company_email: s(record?.company_email),
    company_mobile_no: s(record?.company_mobile_no),
    company_landline_no: s(record?.company_landline_no),
    company_address: s(record?.company_address),
    company_place: s(record?.company_place),
    company_logo: s(record?.company_logo),
    raw: record || {},
  };
}

export async function getCompanySettings(): Promise<CompanySettings> {
  try {
    const res = await crmRequest<unknown>('/company');
    captureImageUrls(res);
    const root = asRecord(res);
    const record = asRecord(root?.company_details)
      || asRecord(root?.company_detils)
      || asRecord(root?.data)
      || (root && 'company_name' in root ? root : null);
    if (record) return normalizeCompany(record);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
  }
  const status = await checkPanelStatus();
  const record = asRecord(status?.company_detils)
    || asRecord(status?.company_details)
    || asRecord(status?.data)
    || null;
  return normalizeCompany(record);
}

export async function updateCompanySettings(
  fields: Omit<CompanySettings, 'raw' | 'company_logo'>,
  logoFile?: File | null,
): Promise<unknown> {
  const form = new FormData();
  form.append('company_name', fields.company_name.trim());
  form.append('company_short', fields.company_short.trim());
  form.append('company_email', fields.company_email.trim());
  form.append('company_mobile_no', fields.company_mobile_no.trim());
  form.append('company_landline_no', fields.company_landline_no.trim());
  form.append('company_address', fields.company_address.trim());
  form.append('company_place', fields.company_place.trim());
  if (logoFile) form.append('company_logo', logoFile, logoFile.name);
  form.append('_method', 'PUT');
  try {
    return await crmRequest('/company', { method: 'POST', body: form });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
    try {
      return await crmRequest('/panel-update-company', { method: 'POST', body: form });
    } catch (second) {
      if (!isCompatibilityError(second) && !(second instanceof ApiError && second.status === 404)) throw second;
      return crmRequest('/company', { method: 'PUT', body: { ...fields } });
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Enquiries (VV Studio CRM API)                                               */
/* -------------------------------------------------------------------------- */

export const ENQUIRY_STATUSES = ['Pending', 'Processing', 'Completed', 'Cancel'] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export type Enquiry = {
  id: number;
  name: string;
  mobile: string;
  email: string;
  service: string;
  message: string;
  status: string;
  from: string;
  created_at: string;
  raw: Record<string, unknown>;
};

export function normalizeEnquiry(value: unknown): Enquiry | null {
  const record = asRecord(value);
  if (!record) return null;
  const pick = (...keys: string[]) => {
    for (const key of keys) {
      const v = record[key];
      if (typeof v === 'string' && v.trim()) return v.trim();
      if (typeof v === 'number') return String(v);
    }
    return '';
  };
  const id = Number(record.id);
  return {
    id: Number.isFinite(id) ? id : 0,
    name: pick('enquiryFullName', 'enquiry_full_name', 'full_name', 'name') || 'Unnamed visitor',
    mobile: pick('enquiryMobile', 'enquiry_mobile', 'mobile_no', 'mobile', 'phone'),
    email: pick('enquiryEmail', 'enquiry_email', 'email_id', 'email'),
    service: pick('enquiryService', 'enquiry_service', 'service', 'subject'),
    message: pick('enquiryMessage', 'enquiry_message', 'message'),
    status: pick('enquiryStatus', 'enquiry_status', 'status') || 'Pending',
    from: pick('enquiryFrom', 'enquiry_from', 'source') || 'website',
    created_at: pick('created_at', 'enquiry_date', 'date'),
    raw: record,
  };
}

export async function getEnquiriesPage(params: {
  page?: number;
  search?: string;
  status?: string;
  perPage?: number;
} = {}): Promise<{ items: Enquiry[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', status = '', perPage = 25 } = params;
  const query = queryString({
    page,
    per_page: perPage,
    search: search.trim() || undefined,
    status: status || undefined,
  });
  const res = await crmRequest<unknown>('/enquiry' + query);
  const raw = extractList<unknown>(res, ['enquiries', 'enquiry']);
  const items = raw.map(normalizeEnquiry).filter((item): item is Enquiry => item !== null);
  return { items, pagination: extractPagination(res, items.length) };
}

export async function getAllEnquiries(): Promise<Enquiry[]> {
  const first = await getEnquiriesPage({ page: 1, perPage: 100 });
  const byId = new Map<string, Enquiry>();
  first.items.forEach(item => byId.set(String(item.id), item));
  const lastPage = Math.min(first.pagination.lastPage, 10);
  if (lastPage > 1) {
    const rest = await Promise.all(
      Array.from({ length: lastPage - 1 }, (_, i) => getEnquiriesPage({ page: i + 2, perPage: 100 })),
    );
    rest.forEach(page => page.items.forEach(item => byId.set(String(item.id), item)));
  }
  return Array.from(byId.values()).sort((a, b) => {
    const da = a.created_at || '';
    const db = b.created_at || '';
    return db.localeCompare(da) || b.id - a.id;
  });
}

export async function getEnquiry(id: number | string): Promise<Enquiry> {
  const res = await crmRequest<unknown>('/enquiry/' + id);
  const record = extractRecord<Record<string, unknown>>(res, ['enquiry']);
  const enquiry = normalizeEnquiry(record);
  if (!enquiry) throw new ApiError('That enquiry could not be found.', 404);
  return enquiry;
}

export async function updateEnquiryStatus(id: number | string, status: string): Promise<unknown> {
  const form = new FormData();
  form.append('enquiryStatus', status.trim());
  form.append('_method', 'PUT');
  try {
    return await crmRequest('/enquiry/' + id, { method: 'POST', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/enquiry/' + id, { method: 'PUT', body: { enquiryStatus: status.trim() } });
  }
}

export async function deleteEnquiry(id: number | string): Promise<unknown> {
  return crmRequest('/enquiry/' + id, { method: 'DELETE' });
}

export async function getEnquiryReport(params: {
  start_date?: string;
  end_date?: string;
  status?: string;
  search?: string;
} = {}): Promise<unknown> {
  const query = queryString({
    start_date: params.start_date || undefined,
    end_date: params.end_date || undefined,
    status: params.status || undefined,
    search: params.search || undefined,
  });
  return crmRequest('/getEnquiryReport' + query);
}

/* -------------------------------------------------------------------------- */
/* Dashboard helper                                                            */
/* -------------------------------------------------------------------------- */

export async function getDashboardSummary(): Promise<Record<string, unknown> | null> {
  try {
    const res = await crmRequest<unknown>('/dashboard');
    const root = asRecord(res);
    return asRecord(root?.data) ?? root;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
    return null;
  }
}

export function pickNumber(source: Record<string, unknown> | null, keys: string[]): number | null {
  if (!source) return null;
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
    if (Array.isArray(value)) return value.length;
    const nested = asRecord(value);
    if (nested) {
      const count = pickNumber(nested, ['count', 'total', 'value']);
      if (count !== null) return count;
    }
  }
  return null;
}
