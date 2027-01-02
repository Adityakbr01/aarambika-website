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
  userType?: number;
  isEmail?: boolean;
  isWhatsApp?: boolean;
  tokenExpiresAt?: string;
};

function parseYesNoFlag(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  const text = String(value).trim().toLowerCase();
  if (['yes', '1', 'true'].includes(text)) return true;
  if (['no', '0', 'false'].includes(text)) return false;
  return undefined;
}

function findFlagInObjects(objects: Array<Record<string, unknown> | null>, keys: string[]): boolean | undefined {
  for (const obj of objects) {
    if (!obj) continue;
    for (const key of keys) {
      if (obj[key] !== undefined && obj[key] !== null) {
        const parsed = parseYesNoFlag(obj[key]);
        if (parsed !== undefined) return parsed;
      }
    }
  }
  return undefined;
}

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
    const rawType = parsed.userType;
    const userType = typeof rawType === 'number' && Number.isFinite(rawType) ? rawType : undefined;
    return {
      name: typeof parsed.name === 'string' && parsed.name ? parsed.name : 'Administrator',
      username: typeof parsed.username === 'string' ? parsed.username : undefined,
      email: typeof parsed.email === 'string' ? parsed.email : undefined,
      role: typeof parsed.role === 'string' ? parsed.role : undefined,
      userType,
      isEmail: typeof parsed.isEmail === 'boolean' ? parsed.isEmail : undefined,
      isWhatsApp: typeof parsed.isWhatsApp === 'boolean' ? parsed.isWhatsApp : undefined,
      tokenExpiresAt: typeof parsed.tokenExpiresAt === 'string' ? parsed.tokenExpiresAt : undefined,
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

export async function crmRequest<T>(path: string, options: CrmRequestOptions = {}): Promise<T> {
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
  const nestedUser = asRecord(info?.user) || asRecord(data?.user) || asRecord(root.user);
  const name = pick(
    nestedUser?.name,
    nestedUser?.full_name,
    info?.name,
    info?.full_name,
    nestedUser?.username,
    info?.username,
    info?.user_name,
    nestedUser?.email,
    info?.email,
  ) || 'Administrator';
  const candidates = [
    root,
    data,
    asRecord(data?.data),
    asRecord(root.UserInfo),
    asRecord(root.userInfo),
    asRecord(data?.UserInfo),
    asRecord(data?.userInfo),
    nestedUser,
    asRecord(root.company_detils),
    asRecord(root.company_details),
    asRecord(data?.company_detils),
    asRecord(data?.company_details),
    info,
  ];
  const rawTypeVal = nestedUser?.user_type ?? info?.user_type ?? data?.user_type ?? root.user_type;
  const parsedType = rawTypeVal !== undefined && rawTypeVal !== null && rawTypeVal !== '' && Number.isFinite(Number(rawTypeVal))
    ? Number(rawTypeVal)
    : undefined;
  const isEmail = findFlagInObjects(candidates, ['isEmail', 'is_email', 'isemail', 'isEmailAccess']);
  const isWhatsApp = findFlagInObjects(candidates, ['isWhatsApp', 'is_whatsapp', 'iswhatsapp', 'isWhatsAppAccess']);
  const tokenExpiresAt = pick(info?.token_expires_at, data?.token_expires_at, root.token_expires_at) || undefined;
  const user: CrmUser = {
    name,
    username: pick(nestedUser?.username, info?.username, info?.user_name, username) || undefined,
    email: pick(nestedUser?.email, info?.email, info?.email_id) || undefined,
    role: pick(nestedUser?.role, nestedUser?.role_name, info?.role, info?.role_name, info?.user_type) || undefined,
    userType: parsedType,
    isEmail: isEmail ?? true,
    isWhatsApp: isWhatsApp ?? true,
    tokenExpiresAt,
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

export function queryString(params: Record<string, string | number | undefined | null>): string {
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

export function isCompatibilityError(error: unknown): boolean {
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

export async function patchStatus(path: string, statusKey: string, status: string): Promise<unknown> {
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
  booking_no_of_people: string;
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
  booking_no_of_people: string;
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
    booking_no_of_people: String(record.booking_no_of_people ?? record.no_of_people ?? record.guests ?? '').trim(),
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
    booking_function_id: String(payload.booking_function_id),
    booking_hall_ids: payload.booking_hall_ids.join(','),
    booking_no_of_people: String(payload.booking_no_of_people || '').trim(),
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
  form.append('booking_function_id', String(payload.booking_function_id));
  form.append('booking_hall_ids', payload.booking_hall_ids.join(','));
  form.append('booking_no_of_people', String(payload.booking_no_of_people || '').trim());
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
  // Aarambika live API supports PUT /panel-update-profile (POST returns 405).
  return crmRequest('/panel-update-profile', {
    method: 'PUT',
    body: { mobile: payload.mobile.trim(), email: payload.email.trim() },
  });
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
    const res = await crmRequest<unknown>('/getCompany');
    captureImageUrls(res);
    const root = asRecord(res);
    const record = asRecord(root?.data)
      || asRecord(root?.company_details)
      || asRecord(root?.company_detils)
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
/* Categories & CMS page lists (VV Studio CRM API)                             */
/* -------------------------------------------------------------------------- */

export type CategoryItem = {
  id: number;
  name: string;
  status: string;
};

export async function getCategories(): Promise<CategoryItem[]> {
  try {
    const res = await crmRequest<unknown>('/category?per_page=100');
    const raw = extractList<Record<string, unknown>>(res, ['categories', 'category']);
    return raw.map(r => ({
      id: Number(r.id) || 0,
      name: String(r.category_name ?? r.categories ?? r.name ?? '').trim(),
      status: String(r.category_status ?? r.categories_status ?? r.status ?? 'Active').trim(),
    })).filter(c => c.id > 0 && c.name);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
    return [];
  }
}

export async function getActiveCategories(): Promise<CategoryItem[]> {
  try {
    const res = await crmRequest<unknown>('/activeCategorys');
    const raw = extractList<Record<string, unknown>>(res, ['categories', 'category']);
    return raw.map(r => ({
      id: Number(r.id) || 0,
      name: String(r.category_name ?? r.categories ?? r.name ?? '').trim(),
      status: 'Active',
    })).filter(c => c.id > 0 && c.name);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
    return [];
  }
}

export async function createCategory(name: string): Promise<unknown> {
  const form = new FormData();
  form.append('category_name', name.trim());
  try {
    return await crmRequest('/category', { method: 'POST', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/category', { method: 'POST', body: { category_name: name.trim() } });
  }
}

export type PageOption = { url: string; name: string };

function normalizePageOptions(res: unknown, prefix: 'one' | 'two'): PageOption[] {
  const keys = prefix === 'one' ? ['pages', 'page_one'] : ['pages', 'page_two'];
  const raw = extractList<Record<string, unknown>>(res, keys);
  const urlKey = `page_${prefix}_url`;
  const nameKey = `page_${prefix}_name`;
  return raw
    .map(p => {
      const url = String(p[urlKey] ?? p.page_url ?? p.url ?? p.slug ?? p.page ?? '').trim();
      const name = String(p[nameKey] ?? p.page_name ?? p.name ?? p.title ?? url).trim();
      return { url, name: name || url };
    })
    .filter(p => p.url.length > 0);
}

export async function getPageOneList(): Promise<PageOption[]> {
  try {
    const res = await crmRequest<unknown>('/pageOne');
    return normalizePageOptions(res, 'one');
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
    return [];
  }
}

export async function getPageTwoList(): Promise<PageOption[]> {
  try {
    const res = await crmRequest<unknown>('/pageTwo');
    return normalizePageOptions(res, 'two');
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
    return [];
  }
}

/* -------------------------------------------------------------------------- */
/* Blogs (VV Studio CRM API)                                                   */
/* -------------------------------------------------------------------------- */

export type BlogRecord = {
  id: number;
  blog_title: string;
  blog_slug: string;
  blog_short_description: string;
  blog_description: string;
  blog_categories_ids: string;
  blog_banner_image: string;
  blog_banner_image_alt: string;
  blog_meta_keywords: string;
  blog_status: string;
  blog_index: '1' | '0';
  blog_front: '1' | '0';
  blog_featured: '1' | '0';
  created_at: string;
};

export type BlogPayload = {
  blog_title: string;
  blog_slug: string;
  blog_short_description: string;
  blog_description: string;
  blog_categories_ids: string;
  blog_banner_image?: File | null;
  blog_banner_image_alt: string;
  blog_meta_keywords: string;
  blog_status: string;
  blog_index: '1' | '0';
  blog_front: '1' | '0';
  blog_featured: '1' | '0';
};

function flagStr(value: unknown, defaultVal: '1' | '0' = '0'): '1' | '0' {
  if (value === undefined || value === null || value === '') return defaultVal;
  const text = String(value).trim().toLowerCase();
  if (value === true || text === '1' || text === 'true' || text === 'yes' || text === 'active') return '1';
  return '0';
}

export function normalizeBlog(value: unknown): BlogRecord | null {
  const r = asRecord(value);
  if (!r) return null;
  const id = Number(r.id);
  const s = (...keys: string[]) => {
    for (const k of keys) {
      const v = r[k];
      if (typeof v === 'string' && v.trim()) return v.trim();
      if (typeof v === 'number') return String(v);
    }
    return '';
  };
  return {
    id: Number.isFinite(id) ? id : 0,
    blog_title: s('blog_title', 'title', 'name', 'blog_meta_title') || 'Untitled',
    blog_slug: s('blog_slug', 'slug', 'url_slug'),
    blog_short_description: s('blog_short_description', 'short_description', 'excerpt', 'blog_meta_description'),
    blog_description: String(r.blog_description ?? r.description ?? r.content ?? r.body ?? ''),
    blog_categories_ids: s('blog_categories_ids', 'category_id', 'categories_id', 'categories_ids'),
    blog_banner_image: s('blog_banner_image', 'banner_image', 'image', 'blog_image', 'banner'),
    blog_banner_image_alt: s('blog_banner_image_alt', 'banner_image_alt', 'alt_text', 'alt'),
    blog_meta_keywords: s('blog_meta_keywords', 'meta_keywords', 'keywords'),
    blog_status: s('blog_status', 'status') || 'Active',
    blog_index: flagStr(r.blog_index ?? r.index, '1'),
    blog_front: flagStr(r.blog_front ?? r.front, '0'),
    blog_featured: flagStr(r.blog_featured ?? r.featured, '0'),
    created_at: s('blog_created_date', 'created_at', 'date'),
  };
}

function buildBlogFormData(data: BlogPayload, isUpdate: boolean): FormData {
  const form = new FormData();
  const title = data.blog_title.trim();
  const slug = data.blog_slug.trim();
  const shortDesc = data.blog_short_description.trim();

  form.append('blog_title', title);
  form.append('title', title);
  form.append('blog_meta_title', title);
  form.append('blog_slug', slug);
  form.append('slug', slug);
  form.append('url_slug', slug);
  form.append('blog_short_description', shortDesc);
  form.append('short_description', shortDesc);
  form.append('blog_meta_description', shortDesc);
  form.append('blog_description', data.blog_description);
  form.append('description', data.blog_description);
  form.append('content', data.blog_description);

  if (data.blog_categories_ids.trim()) {
    const catId = data.blog_categories_ids.trim();
    form.append('blog_categories_ids', catId);
    form.append('category_id', catId);
    form.append('categories_id', catId);
  }
  form.append('blog_banner_image_alt', data.blog_banner_image_alt.trim());
  form.append('banner_image_alt', data.blog_banner_image_alt.trim());
  form.append('alt_text', data.blog_banner_image_alt.trim());
  form.append('blog_meta_keywords', data.blog_meta_keywords.trim());
  form.append('meta_keywords', data.blog_meta_keywords.trim());
  form.append('blog_status', data.blog_status);
  form.append('status', data.blog_status);
  form.append('blog_index', data.blog_index);
  form.append('index', data.blog_index);
  form.append('blog_front', data.blog_front);
  form.append('front', data.blog_front);
  form.append('is_home', data.blog_front);
  form.append('blog_featured', data.blog_featured);
  form.append('featured', data.blog_featured);
  form.append('is_featured', data.blog_featured);

  if (data.blog_banner_image) {
    const file = data.blog_banner_image;
    form.append('blog_banner_image', file, file.name);
    form.append('banner_image', file, file.name);
    form.append('image', file, file.name);
    form.append('blog_image', file, file.name);
    form.append('file', file, file.name);
  }
  if (isUpdate) form.append('_method', 'PUT');
  return form;
}

export async function getBlogsPage(params: {
  page?: number;
  search?: string;
  status?: string;
  perPage?: number;
} = {}): Promise<{ items: BlogRecord[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', status = '', perPage = 10 } = params;
  const query = queryString({
    page,
    per_page: perPage,
    search: search.trim() || undefined,
    q: search.trim() || undefined,
    status: status || undefined,
    blog_status: status || undefined,
  });
  const res = await crmRequest<unknown>('/blog' + query);
  captureImageUrls(res);
  const raw = extractList<unknown>(res, ['blogs', 'blog']);
  const items = raw.map(normalizeBlog).filter((b): b is BlogRecord => b !== null);
  return { items, pagination: extractPagination(res, items.length) };
}

export async function getBlog(id: number | string): Promise<BlogRecord> {
  try {
    const res = await crmRequest<unknown>('/blog/' + id);
    captureImageUrls(res);
    const record = extractRecord<Record<string, unknown>>(res, ['blog', 'blogs']);
    const blog = normalizeBlog(record);
    if (blog) return blog;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
    const list = await getBlogsPage({ page: 1, perPage: 100 });
    const found = list.items.find(b => String(b.id) === String(id));
    if (found) return found;
    throw error;
  }
  throw new ApiError('That blog article could not be found.', 404);
}

export async function createBlog(payload: BlogPayload): Promise<unknown> {
  return crmRequest('/blog', { method: 'POST', body: buildBlogFormData(payload, false) });
}

export async function updateBlog(id: number | string, payload: BlogPayload): Promise<unknown> {
  const form = buildBlogFormData(payload, true);
  try {
    return await crmRequest('/blog/' + id, { method: 'POST', body: form });
  } catch (error) {
    if (!isCompatibilityError(error) && !(error instanceof ApiError && error.status === 404)) throw error;
    try {
      return await crmRequest('/blogs/' + id, { method: 'POST', body: form });
    } catch {
      return crmRequest('/blog/' + id, { method: 'PUT', body: buildBlogFormData(payload, false) });
    }
  }
}

export async function updateBlogStatus(id: number | string, status: string): Promise<unknown> {
  const form = new FormData();
  form.append('blog_status', status.trim());
  try {
    return await crmRequest('/blogs/' + id + '/status', { method: 'PATCH', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/blogs/' + id + '/status', { method: 'PATCH', body: { blog_status: status.trim() } });
  }
}

export async function deleteBlog(id: number | string): Promise<unknown> {
  try {
    return await crmRequest('/blog/' + id, { method: 'DELETE' });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 500 || /destroy|undefined method/i.test(error.message))) {
      await updateBlogStatus(id, 'Inactive');
      return { success: true, message: 'Blog article deactivated successfully.' };
    }
    throw error;
  }
}

/* -------------------------------------------------------------------------- */
/* FAQs (VV Studio CRM API)                                                    */
/* -------------------------------------------------------------------------- */

export type FaqSubRecord = {
  id?: number;
  faq_sort: number;
  faq_for: string;
  faq_heading: string;
  faq_que: string;
  faq_ans: string;
  faq_status: 'Active' | 'Inactive';
};

export type FaqGroupRecord = {
  id: number;
  faq_for: string;
  faq_status: string;
  subs: FaqSubRecord[];
};

export type FaqPayload = {
  faq_for: string;
  faq_status?: string;
  subs: FaqSubRecord[];
};

function extractFaqSubs(record: Record<string, unknown>, parentFaqFor: string): FaqSubRecord[] {
  const raw = record.subs ?? record.sub ?? record.faq_subs ?? record.faq_sub ?? record.faqsubs
    ?? record.sub_faqs ?? record.sub_faq ?? record.questions ?? record.faq_questions ?? record.items;
  if (!Array.isArray(raw)) return [];
  return raw.map((item, idx) => {
    const s = asRecord(item) || {};
    const statusRaw = String(s.faq_status ?? s.status ?? 'Active').toLowerCase();
    const isInactive = s.faq_status === 0 || s.faq_status === '0' || statusRaw === 'inactive';
    const id = Number(s.id);
    return {
      ...(Number.isFinite(id) && id > 0 ? { id } : {}),
      faq_sort: Number(s.faq_sort ?? idx + 1) || idx + 1,
      faq_for: String(s.faq_for ?? parentFaqFor).trim(),
      faq_heading: String(s.faq_heading ?? '').trim(),
      faq_que: String(s.faq_que ?? s.question ?? '').trim(),
      faq_ans: String(s.faq_ans ?? s.answer ?? '').trim(),
      faq_status: isInactive ? 'Inactive' : 'Active',
    };
  });
}

export function normalizeFaqGroup(value: unknown): FaqGroupRecord | null {
  const r = asRecord(value);
  if (!r) return null;
  const id = Number(r.id);
  const faqFor = String(r.faq_for ?? r.category ?? r.title ?? '').trim();
  return {
    id: Number.isFinite(id) ? id : 0,
    faq_for: faqFor,
    faq_status: String(r.faq_status ?? r.status ?? 'Active').trim() || 'Active',
    subs: extractFaqSubs(r, faqFor),
  };
}

function buildFaqJson(payload: FaqPayload, includeStatus: boolean): Record<string, unknown> {
  return {
    faq_for: payload.faq_for.trim(),
    ...(includeStatus ? { faq_status: (payload.faq_status || 'Active').trim() } : {}),
    subs: payload.subs.map((sub, idx) => ({
      ...(sub.id ? { id: Number(sub.id) || sub.id } : {}),
      faq_sort: Number(sub.faq_sort ?? idx + 1) || idx + 1,
      faq_for: (sub.faq_for || payload.faq_for).trim(),
      faq_heading: sub.faq_heading.trim(),
      faq_que: sub.faq_que.trim(),
      faq_ans: sub.faq_ans.trim(),
      faq_status: sub.faq_status === 'Inactive' ? 0 : 1,
    })),
  };
}

export async function getFaqsPage(params: {
  page?: number;
  search?: string;
  status?: string;
  perPage?: number;
} = {}): Promise<{ items: FaqGroupRecord[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', status = '', perPage = 10 } = params;
  const query = queryString({
    page,
    per_page: perPage,
    search: search.trim() || undefined,
    q: search.trim() || undefined,
    status: status || undefined,
  });
  const res = await crmRequest<unknown>('/faq' + query);
  const raw = extractList<unknown>(res, ['faqs', 'faq']);
  const baseList = raw.map(normalizeFaqGroup).filter((g): g is FaqGroupRecord => g !== null);

  // Match vv-studio-crm FaqPage.jsx: enrich missing subs via GET /faq/{id}
  const items = await Promise.all(baseList.map(async group => {
    if (group.subs.length > 0 || !group.id) return group;
    try {
      return await getFaq(group.id);
    } catch {
      return group;
    }
  }));
  return { items, pagination: extractPagination(res, items.length) };
}

export async function getFaq(id: number | string): Promise<FaqGroupRecord> {
  const res = await crmRequest<unknown>('/faq/' + id);
  const record = extractRecord<Record<string, unknown>>(res, ['faq', 'faqs']);
  const group = normalizeFaqGroup(record);
  if (!group) throw new ApiError('That FAQ group could not be found.', 404);
  return group;
}

export async function createFaq(payload: FaqPayload): Promise<unknown> {
  return crmRequest('/faq', { method: 'POST', body: buildFaqJson(payload, false) });
}

export async function updateFaq(id: number | string, payload: FaqPayload): Promise<unknown> {
  const body = buildFaqJson(payload, true);
  try {
    return await crmRequest('/faq/' + id, { method: 'PUT', body });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/faq/' + id, { method: 'POST', body: { ...body, _method: 'PUT' } });
  }
}

export async function updateFaqStatus(id: number | string, status: string): Promise<unknown> {
  const form = new FormData();
  form.append('faq_status', status.trim());
  try {
    return await crmRequest('/faqs/' + id + '/status', { method: 'PATCH', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/faqs/' + id + '/status', { method: 'PATCH', body: { faq_status: status.trim() } });
  }
}

export async function deleteFaqSub(subId: number | string): Promise<unknown> {
  return crmRequest('/faq-sub/' + subId, { method: 'DELETE' });
}

export async function deleteFaq(id: number | string): Promise<unknown> {
  try {
    return await crmRequest('/faq/' + id, { method: 'DELETE' });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 500 || /destroy|undefined method/i.test(error.message))) {
      await updateFaqStatus(id, 'Inactive');
      return { success: true, message: 'FAQ group deactivated successfully.' };
    }
    throw error;
  }
}

/* -------------------------------------------------------------------------- */
/* Testimonials (VV Studio CRM API)                                            */
/* -------------------------------------------------------------------------- */

export type TestimonialRecord = {
  id: number;
  testimonial_for: string;
  testimonial_client_name: string;
  testimonial_description: string;
  testimonial_rating: number;
  testimonial_status: string;
  created_at: string;
};

export type TestimonialPayload = {
  testimonial_for: string;
  testimonial_client_name: string;
  testimonial_description: string;
  testimonial_rating: string;
  testimonial_status?: string;
};

function sqlNow(): string {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

export function normalizeTestimonial(value: unknown): TestimonialRecord | null {
  const r = asRecord(value);
  if (!r) return null;
  const id = Number(r.id);
  const s = (...keys: string[]) => {
    for (const k of keys) {
      const v = r[k];
      if (typeof v === 'string' && v.trim()) return v.trim();
      if (typeof v === 'number') return String(v);
    }
    return '';
  };
  const rating = Number(r.testimonial_rating ?? r.rating ?? 5);
  return {
    id: Number.isFinite(id) ? id : 0,
    testimonial_for: s('testimonial_for', 'category'),
    testimonial_client_name: s('testimonial_client_name', 'client_name', 'name') || 'Guest',
    testimonial_description: s('testimonial_description', 'description', 'comment'),
    testimonial_rating: Number.isFinite(rating) ? Math.min(5, Math.max(1, Math.round(rating))) : 5,
    testimonial_status: s('testimonial_status', 'status') || 'Active',
    created_at: s('testimonial_created_date', 'created_at', 'date'),
  };
}

export async function getTestimonialsPage(params: {
  page?: number;
  search?: string;
  status?: string;
  perPage?: number;
} = {}): Promise<{ items: TestimonialRecord[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', status = '', perPage = 10 } = params;
  const query = queryString({
    page,
    per_page: perPage,
    search: search.trim() || undefined,
    q: search.trim() || undefined,
    status: status || undefined,
  });
  const res = await crmRequest<unknown>('/testimonial' + query);
  const raw = extractList<unknown>(res, ['testimonials', 'testimonial']);
  const items = raw.map(normalizeTestimonial).filter((t): t is TestimonialRecord => t !== null);
  return { items, pagination: extractPagination(res, items.length) };
}

export async function getTestimonial(id: number | string): Promise<TestimonialRecord> {
  const res = await crmRequest<unknown>('/testimonial/' + id);
  const record = extractRecord<Record<string, unknown>>(res, ['testimonial', 'testimonials']);
  const item = normalizeTestimonial(record);
  if (!item) throw new ApiError('That testimonial could not be found.', 404);
  return item;
}

export async function createTestimonial(payload: TestimonialPayload): Promise<unknown> {
  const form = new FormData();
  form.append('testimonial_for', payload.testimonial_for.trim());
  form.append('testimonial_client_name', payload.testimonial_client_name.trim());
  form.append('testimonial_description', payload.testimonial_description.trim());
  form.append('testimonial_rating', String(payload.testimonial_rating || '5').trim());
  try {
    return await crmRequest('/testimonial', { method: 'POST', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/testimonial', {
      method: 'POST',
      body: {
        testimonial_for: payload.testimonial_for.trim(),
        testimonial_client_name: payload.testimonial_client_name.trim(),
        testimonial_description: payload.testimonial_description.trim(),
        testimonial_rating: String(payload.testimonial_rating || '5').trim(),
      },
    });
  }
}

export async function updateTestimonial(id: number | string, payload: TestimonialPayload): Promise<unknown> {
  const now = sqlNow();
  const statusVal = (payload.testimonial_status || 'Active').trim();
  const form = new FormData();
  form.append('testimonial_for', payload.testimonial_for.trim());
  form.append('testimonial_client_name', payload.testimonial_client_name.trim());
  form.append('testimonial_description', payload.testimonial_description.trim());
  form.append('testimonial_rating', String(payload.testimonial_rating || '5').trim());
  form.append('testimonial_status', statusVal);
  form.append('testimonial_updated_date', now);
  form.append('updated_at', now);
  form.append('_method', 'PUT');
  try {
    return await crmRequest('/testimonial/' + id, { method: 'POST', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/testimonial/' + id, {
      method: 'PUT',
      body: {
        testimonial_for: payload.testimonial_for.trim(),
        testimonial_client_name: payload.testimonial_client_name.trim(),
        testimonial_description: payload.testimonial_description.trim(),
        testimonial_rating: String(payload.testimonial_rating || '5').trim(),
        testimonial_status: statusVal,
        testimonial_updated_date: now,
        updated_at: now,
      },
    });
  }
}

export async function updateTestimonialStatus(id: number | string, status: string): Promise<unknown> {
  const statusVal = status.trim();
  const now = sqlNow();
  const form = new FormData();
  form.append('testimonial_status', statusVal);
  form.append('testimonial_updated_date', now);
  form.append('updated_at', now);
  try {
    return await crmRequest('/testimonials/' + id + '/status', { method: 'PATCH', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/testimonials/' + id + '/status', {
      method: 'PATCH',
      body: { testimonial_status: statusVal, testimonial_updated_date: now, updated_at: now },
    });
  }
}

export async function deleteTestimonial(id: number | string): Promise<unknown> {
  try {
    return await crmRequest('/testimonial/' + id, { method: 'DELETE' });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 500 || /destroy|undefined method/i.test(error.message))) {
      await updateTestimonialStatus(id, 'Inactive');
      return { success: true, message: 'Testimonial deactivated successfully.' };
    }
    throw error;
  }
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
