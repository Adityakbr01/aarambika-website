import {
  API_BASE_URL,
  ApiError,
  asRecord,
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
} from './crmApi';
import { deleteOrDeactivate } from './crmContentApi';

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

function parseIdArray(value: unknown): number[] {
  if (Array.isArray(value)) {
    return Array.from(new Set(value.map(v => {
      if (v && typeof v === 'object') {
        const rec = asRecord(v);
        const id = Number(rec?.id ?? rec?.group_id);
        return Number.isFinite(id) && id > 0 ? id : 0;
      }
      const id = Number(v);
      return Number.isFinite(id) && id > 0 ? id : 0;
    }).filter(n => n > 0)));
  }
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed: unknown = JSON.parse(value);
      if (Array.isArray(parsed)) return parseIdArray(parsed);
    } catch {
      /* fallback to comma split */
    }
    return parseIdArray(value.split(',').map(s => s.trim()).filter(Boolean));
  }
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return [value];
  return [];
}

function parseNonNegativeInt(val: unknown): number {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return Math.max(0, Math.round(val));
  const text = String(val).trim().toLowerCase();
  if (text === 'immediate' || text === 'now' || text === '0') return 0;
  const match = text.match(/\d+/);
  return match ? Math.max(0, parseInt(match[0], 10) || 0) : 0;
}

function strFrom(record: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === 'string' && val.trim()) return val.trim();
    if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  }
  return '';
}

function extractSubsArray(res: unknown, record: Record<string, unknown>, keys: string[]): Array<Record<string, unknown>> {
  const root = asRecord(res);
  const data = asRecord(root?.data);
  const pools: Array<Record<string, unknown> | null> = [record, data, root];
  for (const pool of pools) {
    if (!pool) continue;
    for (const key of keys) {
      const candidate = pool[key];
      if (Array.isArray(candidate)) return candidate.map(c => asRecord(c)).filter((c): c is Record<string, unknown> => c !== null);
      if (typeof candidate === 'string' && candidate.trim()) {
        try {
          const parsed: unknown = JSON.parse(candidate);
          if (Array.isArray(parsed)) return parsed.map(c => asRecord(c)).filter((c): c is Record<string, unknown> => c !== null);
        } catch { /* ignore */ }
      }
      const nested = asRecord(candidate);
      if (nested && Array.isArray(nested.data)) {
        return nested.data.map(c => asRecord(c)).filter((c): c is Record<string, unknown> => c !== null);
      }
    }
  }
  return [];
}

/* -------------------------------------------------------------------------- */
/* Groups (VV Studio CRM API)                                                  */
/* -------------------------------------------------------------------------- */

export type GroupRecord = {
  id: number;
  group_name: string;
  group_status: string;
  created_at: string;
};

function normalizeGroup(value: unknown): GroupRecord | null {
  const r = asRecord(value);
  if (!r) return null;
  const id = Number(r.id);
  return {
    id: Number.isFinite(id) ? id : 0,
    group_name: strFrom(r, 'group_name', 'name') || `Group #${id || ''}`.trim(),
    group_status: strFrom(r, 'group_status', 'status') || 'Active',
    created_at: strFrom(r, 'created_at', 'date'),
  };
}

export async function getGroupsPage(params: { page?: number; search?: string; status?: string; perPage?: number } = {}): Promise<{ items: GroupRecord[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', status = '', perPage = 10 } = params;
  const query = queryString({
    page,
    per_page: perPage,
    search: search.trim() || undefined,
    q: search.trim() || undefined,
    status: status || undefined,
    group_status: status || undefined,
  });
  const res = await crmRequest<unknown>('/group' + query);
  const items = extractList<unknown>(res, ['groups', 'group']).map(normalizeGroup).filter((g): g is GroupRecord => g !== null);
  return { items, pagination: extractPagination(res, items.length) };
}

export async function getActiveGroups(): Promise<GroupRecord[]> {
  try {
    const res = await crmRequest<unknown>('/activeGroups');
    return extractList<unknown>(res, ['groups', 'group']).map(normalizeGroup).filter((g): g is GroupRecord => g !== null);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
    const fallback = await getGroupsPage({ page: 1, perPage: 100 });
    return fallback.items.filter(g => g.group_status.toLowerCase() === 'active');
  }
}

export async function getGroup(id: number | string): Promise<GroupRecord> {
  const res = await crmRequest<unknown>('/group/' + id);
  const item = normalizeGroup(extractRecord<Record<string, unknown>>(res, ['group', 'groups']));
  if (!item) throw new ApiError('That group could not be found.', 404);
  return item;
}

export async function createGroup(name: string): Promise<unknown> {
  const form = new FormData();
  form.append('group_name', name.trim());
  try {
    return await crmRequest('/group', { method: 'POST', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/group', { method: 'POST', body: { group_name: name.trim() } });
  }
}

export async function updateGroup(id: number | string, payload: { name: string; status: string }): Promise<unknown> {
  const form = new FormData();
  form.append('group_name', payload.name.trim());
  form.append('group_status', payload.status.trim());
  form.append('_method', 'PUT');
  try {
    return await crmRequest('/group/' + id, { method: 'POST', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/group/' + id, { method: 'PUT', body: { group_name: payload.name.trim(), group_status: payload.status.trim() } });
  }
}

export async function updateGroupStatus(id: number | string, status: string): Promise<unknown> {
  return patchStatus('/groups/' + id + '/status', 'group_status', status);
}

export async function deleteGroup(id: number | string): Promise<{ deactivated: boolean; message?: string }> {
  return deleteOrDeactivate(
    '/group/' + id,
    () => updateGroupStatus(id, 'Inactive'),
    'Group deactivated because permanent delete is not enabled on the server.',
  );
}

/* -------------------------------------------------------------------------- */
/* Contacts & Bulk Import (VV Studio CRM API)                                  */
/* -------------------------------------------------------------------------- */

export type ContactRecord = {
  id: number;
  contact_name: string;
  contact_email: string;
  contact_mobile: string;
  contact_address: string;
  group_ids: number[];
  group_names: string[];
  contact_status: string;
  created_at: string;
};

export type ContactPayload = {
  contact_name: string;
  contact_email: string;
  contact_mobile: string;
  contact_address: string;
  group_ids: number[];
  contact_status?: string;
};

function normalizeContact(value: unknown): ContactRecord | null {
  const r = asRecord(value);
  if (!r) return null;
  const id = Number(r.id);
  const rawGroups = r.group_ids ?? r.groups ?? r.group;
  const groupNames = Array.isArray(r.groups)
    ? r.groups.map(g => {
      const rec = asRecord(g);
      return rec ? strFrom(rec, 'group_name', 'name') : '';
    }).filter(Boolean)
    : [];
  return {
    id: Number.isFinite(id) ? id : 0,
    contact_name: strFrom(r, 'contact_name', 'name') || 'Unnamed contact',
    contact_email: strFrom(r, 'contact_email', 'email'),
    contact_mobile: strFrom(r, 'contact_mobile', 'mobile', 'phone'),
    contact_address: strFrom(r, 'contact_address', 'address'),
    group_ids: parseIdArray(rawGroups),
    group_names: groupNames,
    contact_status: strFrom(r, 'contact_status', 'status') || 'Active',
    created_at: strFrom(r, 'created_at', 'date'),
  };
}

export const CONTACT_TEMPLATE_URL = `${API_BASE_URL.replace(/\/api\/?$/, '')}/assets/import/contact_formate.xlsx`;

export async function getContactsPage(params: { page?: number; search?: string; status?: string; perPage?: number } = {}): Promise<{ items: ContactRecord[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', status = '', perPage = 10 } = params;
  const query = queryString({
    page,
    per_page: perPage,
    search: search.trim() || undefined,
    q: search.trim() || undefined,
    status: status || undefined,
    contact_status: status || undefined,
  });
  const res = await crmRequest<unknown>('/contact' + query);
  const items = extractList<unknown>(res, ['contacts', 'contact']).map(normalizeContact).filter((c): c is ContactRecord => c !== null);
  return { items, pagination: extractPagination(res, items.length) };
}

export async function getContact(id: number | string): Promise<ContactRecord> {
  const res = await crmRequest<unknown>('/contact/' + id);
  const item = normalizeContact(extractRecord<Record<string, unknown>>(res, ['contact', 'contacts']));
  if (!item) throw new ApiError('That contact could not be found.', 404);
  return item;
}

export async function createContact(payload: ContactPayload): Promise<unknown> {
  return crmRequest('/contact', {
    method: 'POST',
    body: {
      contact_name: payload.contact_name.trim(),
      contact_email: payload.contact_email.trim(),
      contact_mobile: payload.contact_mobile.trim(),
      contact_address: payload.contact_address.trim(),
      group_ids: payload.group_ids,
    },
  });
}

export async function updateContact(id: number | string, payload: ContactPayload): Promise<unknown> {
  const body = {
    contact_name: payload.contact_name.trim(),
    contact_email: payload.contact_email.trim(),
    contact_mobile: payload.contact_mobile.trim(),
    contact_address: payload.contact_address.trim(),
    group_ids: payload.group_ids,
    contact_status: (payload.contact_status || 'Active').trim(),
  };
  try {
    return await crmRequest('/contact/' + id, { method: 'PUT', body });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/contact/' + id, { method: 'POST', body: { ...body, _method: 'PUT' } });
  }
}

export async function updateContactStatus(id: number | string, status: string): Promise<unknown> {
  return patchStatus('/contacts/' + id + '/status', 'contact_status', status);
}

export async function importContacts(file: File): Promise<unknown> {
  const form = new FormData();
  form.append('upload_file', file, file.name);
  return crmRequest('/contactimport', { method: 'POST', body: form });
}

export async function deleteContact(id: number | string): Promise<{ deactivated: boolean; message?: string }> {
  return deleteOrDeactivate(
    '/contact/' + id,
    () => updateContactStatus(id, 'Inactive'),
    'Contact deactivated because permanent delete is not enabled on the server.',
  );
}

/* -------------------------------------------------------------------------- */
/* Holidays (VV Studio CRM API)                                                */
/* -------------------------------------------------------------------------- */

export type HolidayRecord = {
  id: number;
  holiday_date: string;
  holiday_name: string;
};

function normalizeHoliday(value: unknown): HolidayRecord | null {
  const r = asRecord(value);
  if (!r) return null;
  const id = Number(r.id);
  const rawDate = strFrom(r, 'holiday_date', 'date');
  return {
    id: Number.isFinite(id) ? id : 0,
    holiday_date: rawDate.slice(0, 10),
    holiday_name: strFrom(r, 'holiday_name', 'name'),
  };
}

export async function getHolidaysPage(params: { page?: number; search?: string; perPage?: number } = {}): Promise<{ items: HolidayRecord[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', perPage = 12 } = params;
  const query = queryString({
    page,
    per_page: perPage,
    search: search.trim() || undefined,
    q: search.trim() || undefined,
  });
  const res = await crmRequest<unknown>('/holiday' + query);
  const items = extractList<unknown>(res, ['holidays', 'holiday']).map(normalizeHoliday).filter((h): h is HolidayRecord => h !== null);
  return { items, pagination: extractPagination(res, items.length) };
}

export async function createHoliday(payload: { holiday_date: string; holiday_name?: string }): Promise<unknown> {
  const form = new FormData();
  form.append('holiday_date', payload.holiday_date.trim());
  if (payload.holiday_name?.trim()) form.append('holiday_name', payload.holiday_name.trim());
  try {
    return await crmRequest('/holiday', { method: 'POST', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/holiday', {
      method: 'POST',
      body: {
        holiday_date: payload.holiday_date.trim(),
        ...(payload.holiday_name?.trim() ? { holiday_name: payload.holiday_name.trim() } : {}),
      },
    });
  }
}

export async function updateHoliday(id: number | string, payload: { holiday_date: string; holiday_name?: string }): Promise<unknown> {
  const form = new FormData();
  form.append('holiday_date', payload.holiday_date.trim());
  if (payload.holiday_name?.trim()) form.append('holiday_name', payload.holiday_name.trim());
  form.append('_method', 'PUT');
  try {
    return await crmRequest('/holiday/' + id, { method: 'POST', body: form });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
    try {
      return await crmRequest('/holiday/' + id, {
        method: 'PUT',
        body: {
          holiday_date: payload.holiday_date.trim(),
          ...(payload.holiday_name?.trim() ? { holiday_name: payload.holiday_name.trim() } : {}),
        },
      });
    } catch {
      const created = await createHoliday(payload);
      try { await deleteHoliday(id); } catch { /* ignore cleanup failure */ }
      return created;
    }
  }
}

export async function deleteHoliday(id: number | string): Promise<unknown> {
  return crmRequest('/holiday/' + id, { method: 'DELETE' });
}

/* -------------------------------------------------------------------------- */
/* Message Templates (VV Studio CRM API)                                       */
/* -------------------------------------------------------------------------- */

export type TemplateType = 'Email' | 'WhatsApp';

export type TemplateRecord = {
  id: number;
  template_name: string;
  template_type: TemplateType;
  template_id: string;
  template_url: string;
  template_design: string;
  template_status: string;
  created_at: string;
};

export type TemplatePayload = {
  template_name: string;
  template_type: TemplateType;
  template_id: string;
  template_url: string;
  template_design: string;
  template_status?: string;
};

function normalizeTemplate(value: unknown): TemplateRecord | null {
  const r = asRecord(value);
  if (!r) return null;
  const id = Number(r.id);
  const rawType = strFrom(r, 'template_type', 'type').toLowerCase();
  return {
    id: Number.isFinite(id) ? id : 0,
    template_name: strFrom(r, 'template_name', 'name') || `Template #${id || ''}`.trim(),
    template_type: rawType === 'whatsapp' ? 'WhatsApp' : 'Email',
    template_id: strFrom(r, 'template_id'),
    template_url: strFrom(r, 'template_url', 'url'),
    template_design: String(r.template_design ?? r.design ?? ''),
    template_status: strFrom(r, 'template_status', 'status') || 'Active',
    created_at: strFrom(r, 'created_at', 'date'),
  };
}

function buildTemplateForm(payload: TemplatePayload, isUpdate: boolean): FormData {
  const form = new FormData();
  const name = payload.template_name.trim();
  const isWA = payload.template_type === 'WhatsApp';
  const extId = isWA ? (payload.template_id.trim() || name) : name;

  form.append('template_name', name);
  form.append('template_type', payload.template_type);
  form.append('template_id', extId);
  form.append('template_url', isWA ? '' : payload.template_url.trim());
  form.append('template_design', isWA ? '' : payload.template_design.trim());
  if (payload.template_status) form.append('template_status', payload.template_status.trim());
  if (isUpdate) form.append('_method', 'PUT');
  return form;
}

export async function getTemplatesPage(params: { page?: number; search?: string; status?: string; type?: string; perPage?: number } = {}): Promise<{ items: TemplateRecord[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', status = '', type = '', perPage = 10 } = params;
  const query = queryString({
    page,
    per_page: perPage,
    search: search.trim() || undefined,
    q: search.trim() || undefined,
    status: status || undefined,
    template_type: type || undefined,
    type: type || undefined,
  });
  const res = await crmRequest<unknown>('/template' + query);
  const items = extractList<unknown>(res, ['templates', 'template']).map(normalizeTemplate).filter((t): t is TemplateRecord => t !== null);
  return { items, pagination: extractPagination(res, items.length) };
}

export async function getActiveTemplates(type: TemplateType): Promise<TemplateRecord[]> {
  try {
    const res = await crmRequest<unknown>('/activeTemplates/' + type);
    return extractList<unknown>(res, ['templates', 'template']).map(normalizeTemplate).filter((t): t is TemplateRecord => t !== null);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
    const fallback = await getTemplatesPage({ type, status: 'Active', perPage: 100 });
    return fallback.items;
  }
}

export async function getTemplate(id: number | string): Promise<TemplateRecord> {
  const res = await crmRequest<unknown>('/template/' + id);
  const item = normalizeTemplate(extractRecord<Record<string, unknown>>(res, ['template', 'templates']));
  if (!item) throw new ApiError('That template could not be found.', 404);
  return item;
}

export async function createTemplate(payload: TemplatePayload): Promise<unknown> {
  return crmRequest('/template', { method: 'POST', body: buildTemplateForm(payload, false) });
}

export async function updateTemplate(id: number | string, payload: TemplatePayload): Promise<unknown> {
  const form = buildTemplateForm(payload, true);
  try {
    return await crmRequest('/template/' + id, { method: 'POST', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/template/' + id, { method: 'PUT', body: buildTemplateForm(payload, false) });
  }
}

export async function updateTemplateStatus(id: number | string, status: string): Promise<unknown> {
  return patchStatus('/templates/' + id + '/status', 'template_status', status);
}

export async function deleteTemplate(id: number | string): Promise<{ deactivated: boolean; message?: string }> {
  return deleteOrDeactivate(
    '/template/' + id,
    () => updateTemplateStatus(id, 'Inactive'),
    'Template deactivated because permanent delete is not enabled on the server.',
  );
}

/* -------------------------------------------------------------------------- */
/* WhatsApp Pipelines (VV Studio CRM API)                                      */
/* -------------------------------------------------------------------------- */

export type PipelineSubRecord = {
  id?: number;
  pipeline_sub_name: string;
  pipeline_sub_template_id: string;
  pipeline_sub_time: number;
  pipeline_sub_status: 'Active' | 'Inactive';
};

export type PipelineRecord = {
  id: number;
  pipeline_name: string;
  pipeline_status: string;
  subs: PipelineSubRecord[];
  subsCount?: number;
  created_at: string;
};

export type PipelinePayload = {
  pipeline_name: string;
  pipeline_status: string;
  subs: PipelineSubRecord[];
};

function normalizePipeline(res: unknown, value: unknown): PipelineRecord | null {
  const r = asRecord(value);
  if (!r) return null;
  const id = Number(r.id);
  const rawSubs = extractSubsArray(res, r, ['subs', 'sub', 'pipeline_subs', 'pipeline_sub']);
  const subs = rawSubs.map((s, idx) => {
    const sid = Number(s.id ?? s.pipeline_sub_id);
    const st = strFrom(s, 'pipeline_sub_status', 'status').toLowerCase();
    return {
      ...(Number.isFinite(sid) && sid > 0 ? { id: sid } : {}),
      pipeline_sub_name: strFrom(s, 'pipeline_sub_name', 'name') || `Step ${idx + 1}`,
      pipeline_sub_template_id: strFrom(s, 'pipeline_sub_template_id', 'template_id'),
      pipeline_sub_time: parseNonNegativeInt(s.pipeline_sub_time),
      pipeline_sub_status: (st === 'inactive' || s.pipeline_sub_status === 0 || s.pipeline_sub_status === '0' ? 'Inactive' : 'Active') as 'Active' | 'Inactive',
    };
  });
  const rawCount = Number(r.subs_count ?? r.pipeline_subs_count);
  return {
    id: Number.isFinite(id) ? id : 0,
    pipeline_name: strFrom(r, 'pipeline_name', 'name', 'title') || `Pipeline #${id || ''}`.trim(),
    pipeline_status: strFrom(r, 'pipeline_status', 'status') || 'Active',
    subs,
    subsCount: Number.isFinite(rawCount) && rawCount >= 0 ? rawCount : undefined,
    created_at: strFrom(r, 'created_at', 'date'),
  };
}

export async function getPipelinesPage(params: { page?: number; search?: string; status?: string; perPage?: number } = {}): Promise<{ items: PipelineRecord[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', status = '', perPage = 10 } = params;
  const query = queryString({
    page,
    per_page: perPage,
    search: search.trim() || undefined,
    q: search.trim() || undefined,
    status: status || undefined,
    pipeline_status: status || undefined,
  });
  const res = await crmRequest<unknown>('/pipeline' + query);
  const raw = extractList<unknown>(res, ['pipelines', 'pipeline']);
  const items = raw.map(entry => normalizePipeline(null, entry)).filter((p): p is PipelineRecord => p !== null);
  return { items, pagination: extractPagination(res, items.length) };
}

export async function getActivePipelines(): Promise<PipelineRecord[]> {
  try {
    const res = await crmRequest<unknown>('/activePipelines');
    return extractList<unknown>(res, ['pipelines', 'pipeline']).map(p => normalizePipeline(null, p)).filter((p): p is PipelineRecord => p !== null);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
    const fallback = await getPipelinesPage({ page: 1, perPage: 100 });
    return fallback.items.filter(p => p.pipeline_status.toLowerCase() === 'active');
  }
}

export async function getPipeline(id: number | string): Promise<PipelineRecord> {
  const res = await crmRequest<unknown>('/pipeline/' + id);
  const rec = extractRecord<Record<string, unknown>>(res, ['pipeline', 'pipelines']);
  const item = normalizePipeline(res, rec);
  if (!item) throw new ApiError('That pipeline could not be found.', 404);
  return item;
}

export async function createPipeline(payload: PipelinePayload): Promise<unknown> {
  return crmRequest('/pipeline', {
    method: 'POST',
    body: {
      pipeline_name: payload.pipeline_name.trim(),
      pipeline_status: payload.pipeline_status.trim() || 'Active',
      subs: payload.subs.map(s => ({
        pipeline_sub_name: s.pipeline_sub_name.trim(),
        pipeline_sub_template_id: String(s.pipeline_sub_template_id).trim(),
        pipeline_sub_time: parseNonNegativeInt(s.pipeline_sub_time),
        pipeline_sub_status: s.pipeline_sub_status,
      })),
    },
  });
}

export async function updatePipeline(id: number | string, payload: PipelinePayload): Promise<unknown> {
  return crmRequest('/pipeline/' + id, {
    method: 'PUT',
    body: {
      pipeline_name: payload.pipeline_name.trim(),
      pipeline_status: payload.pipeline_status.trim() || 'Active',
      subs: payload.subs.map((s, idx) => ({
        ...(s.id ? { id: String(s.id) } : {}),
        pipeline_sub_name: s.pipeline_sub_name.trim() || `Step ${idx + 1}`,
        pipeline_sub_template_id: String(s.pipeline_sub_template_id).trim(),
        pipeline_sub_time: parseNonNegativeInt(s.pipeline_sub_time),
        pipeline_sub_status: s.pipeline_sub_status,
      })),
    },
  });
}

export async function updatePipelineStatus(id: number | string, status: string): Promise<unknown> {
  return patchStatus('/pipelines/' + id + '/status', 'pipeline_status', status);
}

export async function deletePipelineSub(subId: number | string): Promise<unknown> {
  return crmRequest('/pipeline-deleteSub/' + subId, { method: 'DELETE' });
}

export async function deletePipeline(id: number | string): Promise<{ deactivated: boolean; message?: string }> {
  return deleteOrDeactivate(
    '/pipeline/' + id,
    () => updatePipelineStatus(id, 'Inactive'),
    'Pipeline deactivated because permanent delete is not enabled on the server.',
  );
}

/* -------------------------------------------------------------------------- */
/* Email Campaigns (VV Studio CRM API)                                         */
/* -------------------------------------------------------------------------- */

export const CAMPAIGN_STATUSES = ['Pending', 'Sent', 'Hold'] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export type CampaignSubRecord = {
  id: number;
  name: string;
  contact: string;
  status: string;
  sentAt: string;
};

export type EmailCampaignRecord = {
  id: number;
  email_campaign_name: string;
  email_campaign_template_id: string;
  template_name: string;
  email_campaign_subject: string;
  email_campaign_date: string;
  email_campaign_group: number[];
  email_campaign_holiday: 'Yes' | 'No';
  email_campaign_status: string;
  subs: CampaignSubRecord[];
};

export type EmailCampaignPayload = {
  email_campaign_name: string;
  email_campaign_template_id: string;
  email_campaign_subject: string;
  email_campaign_date: string;
  email_campaign_group: number[];
  email_campaign_holiday: 'Yes' | 'No';
  email_campaign_status: string;
};

function normalizeCampaignSubs(subs: Array<Record<string, unknown>>): CampaignSubRecord[] {
  return subs.map(s => ({
    id: Number(s.id) || 0,
    name: strFrom(s, 'contact_name', 'name', 'recipient_name') || 'Recipient',
    contact: strFrom(s, 'contact_email', 'email', 'contact_mobile', 'mobile', 'phone') || '—',
    status: strFrom(s, 'email_campaign_sub_status', 'whats_app_campaign_sub_status', 'status') || 'Pending',
    sentAt: strFrom(s, 'sent_at', 'updated_at', 'created_at'),
  }));
}

function normalizeEmailCampaign(res: unknown, value: unknown): EmailCampaignRecord | null {
  const r = asRecord(value);
  if (!r) return null;
  const id = Number(r.id);
  const tmpl = asRecord(r.template);
  const rawSubs = extractSubsArray(res, r, ['subs', 'sub', 'email_campaign_subs', 'email_campaign_sub', 'email_subs', 'recipients', 'contacts']);
  return {
    id: Number.isFinite(id) ? id : 0,
    email_campaign_name: strFrom(r, 'email_campaign_name', 'name') || `Campaign #${id || ''}`.trim(),
    email_campaign_template_id: strFrom(r, 'email_campaign_template_id', 'template_id'),
    template_name: strFrom(tmpl || {}, 'template_name', 'name') || strFrom(r, 'template_name'),
    email_campaign_subject: strFrom(r, 'email_campaign_subject', 'subject'),
    email_campaign_date: strFrom(r, 'email_campaign_date', 'date').slice(0, 10),
    email_campaign_group: parseIdArray(r.email_campaign_group ?? r.groups ?? r.group),
    email_campaign_holiday: strFrom(r, 'email_campaign_holiday', 'holiday').toLowerCase() === 'no' ? 'No' : 'Yes',
    email_campaign_status: strFrom(r, 'email_campaign_status', 'status') || 'Pending',
    subs: normalizeCampaignSubs(rawSubs),
  };
}

export async function getEmailCampaignsPage(params: { page?: number; search?: string; status?: string; perPage?: number } = {}): Promise<{ items: EmailCampaignRecord[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', status = '', perPage = 10 } = params;
  const query = queryString({
    page,
    per_page: perPage,
    search: search.trim() || undefined,
    q: search.trim() || undefined,
    status: status || undefined,
    email_campaign_status: status || undefined,
  });
  const res = await crmRequest<unknown>('/emailcampaign' + query);
  const raw = extractList<unknown>(res, ['campaigns', 'email_campaign', 'emailcampaigns']);
  const items = raw.map(entry => normalizeEmailCampaign(null, entry)).filter((c): c is EmailCampaignRecord => c !== null);
  return { items, pagination: extractPagination(res, items.length) };
}

export async function getEmailCampaign(id: number | string): Promise<EmailCampaignRecord> {
  const res = await crmRequest<unknown>('/emailcampaign/' + id);
  const rec = extractRecord<Record<string, unknown>>(res, ['email_campaign', 'campaign']);
  const item = normalizeEmailCampaign(res, rec);
  if (!item) throw new ApiError('That email campaign could not be found.', 404);
  return item;
}

function emailCampaignForm(payload: EmailCampaignPayload, isUpdate: boolean): FormData {
  const form = new FormData();
  form.append('email_campaign_name', payload.email_campaign_name.trim());
  form.append('email_campaign_template_id', String(payload.email_campaign_template_id).trim());
  form.append('email_campaign_subject', payload.email_campaign_subject.trim());
  form.append('email_campaign_date', payload.email_campaign_date.trim());
  form.append('email_campaign_group', payload.email_campaign_group.join(','));
  form.append('email_campaign_holiday', payload.email_campaign_holiday);
  form.append('email_campaign_status', payload.email_campaign_status || 'Pending');
  if (isUpdate) form.append('_method', 'PUT');
  return form;
}

export async function createEmailCampaign(payload: EmailCampaignPayload): Promise<unknown> {
  return crmRequest('/emailcampaign', { method: 'POST', body: emailCampaignForm(payload, false) });
}

export async function updateEmailCampaign(id: number | string, payload: EmailCampaignPayload): Promise<unknown> {
  const form = emailCampaignForm(payload, true);
  try {
    return await crmRequest('/emailcampaign/' + id, { method: 'POST', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/emailcampaign/' + id, {
      method: 'PUT',
      body: {
        ...payload,
        email_campaign_group: payload.email_campaign_group.join(','),
      },
    });
  }
}

export async function updateEmailCampaignStatus(id: number | string, status: string): Promise<unknown> {
  return patchStatus('/emailcampaigns/' + id + '/status', 'email_campaign_status', status);
}

export async function deleteEmailCampaign(id: number | string): Promise<{ deactivated: boolean; message?: string }> {
  return deleteOrDeactivate(
    '/emailcampaign/' + id,
    () => updateEmailCampaignStatus(id, 'Hold'),
    'Email campaign placed on Hold because permanent delete is not enabled on the server.',
  );
}

export async function deleteEmailCampaignSub(subId: number | string): Promise<unknown> {
  return crmRequest('/emailcampaign-deleteSub/' + subId, { method: 'DELETE' });
}

/* -------------------------------------------------------------------------- */
/* WhatsApp Campaigns (VV Studio CRM API)                                      */
/* -------------------------------------------------------------------------- */

export type WhatsAppCampaignRecord = {
  id: number;
  whats_app_campaign_name: string;
  whats_app_campaign_pipeline_id: string;
  pipeline_name: string;
  whats_app_campaign_date: string;
  whats_app_campaign_group: number[];
  whats_app_campaign_holiday: 'Yes' | 'No';
  whats_app_campaign_status: string;
  subs: CampaignSubRecord[];
};

export type WhatsAppCampaignPayload = {
  whats_app_campaign_name: string;
  whats_app_campaign_pipeline_id: string;
  whats_app_campaign_date: string;
  whats_app_campaign_group: number[];
  whats_app_campaign_holiday: 'Yes' | 'No';
  whats_app_campaign_status: string;
};

function normalizeWhatsAppCampaign(res: unknown, value: unknown): WhatsAppCampaignRecord | null {
  const r = asRecord(value);
  if (!r) return null;
  const id = Number(r.id);
  const pipeline = asRecord(r.pipeline);
  const rawSubs = extractSubsArray(res, r, ['subs', 'sub', 'whats_app_campaign_subs', 'whats_app_campaign_sub', 'whatsapp_campaign_subs', 'recipients', 'contacts']);
  return {
    id: Number.isFinite(id) ? id : 0,
    whats_app_campaign_name: strFrom(r, 'whats_app_campaign_name', 'name') || `Campaign #${id || ''}`.trim(),
    whats_app_campaign_pipeline_id: strFrom(r, 'whats_app_campaign_pipeline_id', 'pipeline_id'),
    pipeline_name: strFrom(pipeline || {}, 'pipeline_name', 'name') || strFrom(r, 'pipeline_name'),
    whats_app_campaign_date: strFrom(r, 'whats_app_campaign_date', 'date').slice(0, 10),
    whats_app_campaign_group: parseIdArray(r.whats_app_campaign_group ?? r.groups ?? r.group),
    whats_app_campaign_holiday: strFrom(r, 'whats_app_campaign_holiday', 'holiday').toLowerCase() === 'no' ? 'No' : 'Yes',
    whats_app_campaign_status: strFrom(r, 'whats_app_campaign_status', 'status') || 'Pending',
    subs: normalizeCampaignSubs(rawSubs),
  };
}

export async function getWhatsAppCampaignsPage(params: { page?: number; search?: string; status?: string; perPage?: number } = {}): Promise<{ items: WhatsAppCampaignRecord[]; pagination: PaginationMeta }> {
  const { page = 1, search = '', status = '', perPage = 10 } = params;
  const query = queryString({
    page,
    per_page: perPage,
    search: search.trim() || undefined,
    q: search.trim() || undefined,
    status: status || undefined,
    whats_app_campaign_status: status || undefined,
  });
  const res = await crmRequest<unknown>('/whatsappcampaign' + query);
  const raw = extractList<unknown>(res, ['campaigns', 'whats_app_campaign', 'whatsappcampaigns']);
  const items = raw.map(entry => normalizeWhatsAppCampaign(null, entry)).filter((c): c is WhatsAppCampaignRecord => c !== null);
  return { items, pagination: extractPagination(res, items.length) };
}

export async function getWhatsAppCampaign(id: number | string): Promise<WhatsAppCampaignRecord> {
  const res = await crmRequest<unknown>('/whatsappcampaign/' + id);
  const rec = extractRecord<Record<string, unknown>>(res, ['whats_app_campaign', 'campaign']);
  const item = normalizeWhatsAppCampaign(res, rec);
  if (!item) throw new ApiError('That WhatsApp campaign could not be found.', 404);
  return item;
}

export async function createWhatsAppCampaign(payload: WhatsAppCampaignPayload): Promise<unknown> {
  const form = new FormData();
  form.append('whats_app_campaign_name', payload.whats_app_campaign_name.trim());
  form.append('whats_app_campaign_pipeline_id', String(payload.whats_app_campaign_pipeline_id).trim());
  form.append('whats_app_campaign_date', payload.whats_app_campaign_date.trim());
  form.append('whats_app_campaign_group', payload.whats_app_campaign_group.join(','));
  form.append('whats_app_campaign_holiday', payload.whats_app_campaign_holiday);
  form.append('whats_app_campaign_status', payload.whats_app_campaign_status || 'Pending');
  try {
    return await crmRequest('/whatsappcampaign', { method: 'POST', body: form });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    return crmRequest('/whatsappcampaign', {
      method: 'POST',
      body: {
        whats_app_campaign_name: payload.whats_app_campaign_name.trim(),
        whats_app_campaign_pipeline_id: Number(payload.whats_app_campaign_pipeline_id) || payload.whats_app_campaign_pipeline_id,
        whats_app_campaign_date: payload.whats_app_campaign_date.trim(),
        whats_app_campaign_group: payload.whats_app_campaign_group.join(','),
        whats_app_campaign_holiday: payload.whats_app_campaign_holiday,
        whats_app_campaign_status: payload.whats_app_campaign_status || 'Pending',
      },
    });
  }
}

export async function updateWhatsAppCampaign(id: number | string, payload: WhatsAppCampaignPayload): Promise<unknown> {
  const jsonBody = {
    whats_app_campaign_name: payload.whats_app_campaign_name.trim(),
    whats_app_campaign_pipeline_id: payload.whats_app_campaign_pipeline_id,
    whats_app_campaign_date: payload.whats_app_campaign_date.trim(),
    whats_app_campaign_group: payload.whats_app_campaign_group,
    whats_app_campaign_holiday: payload.whats_app_campaign_holiday,
    whats_app_campaign_status: payload.whats_app_campaign_status || 'Pending',
  };
  try {
    return await crmRequest('/whatsappcampaign/' + id, { method: 'PUT', body: jsonBody });
  } catch (error) {
    if (!isCompatibilityError(error)) throw error;
    const form = new FormData();
    form.append('whats_app_campaign_name', payload.whats_app_campaign_name.trim());
    form.append('whats_app_campaign_pipeline_id', String(payload.whats_app_campaign_pipeline_id).trim());
    form.append('whats_app_campaign_date', payload.whats_app_campaign_date.trim());
    payload.whats_app_campaign_group.forEach(g => form.append('whats_app_campaign_group[]', String(g)));
    form.append('whats_app_campaign_holiday', payload.whats_app_campaign_holiday);
    form.append('whats_app_campaign_status', payload.whats_app_campaign_status || 'Pending');
    form.append('_method', 'PUT');
    return crmRequest('/whatsappcampaign/' + id, { method: 'POST', body: form });
  }
}

export async function updateWhatsAppCampaignStatus(id: number | string, status: string): Promise<unknown> {
  return patchStatus('/whatsappcampaigns/' + id + '/status', 'whats_app_campaign_status', status);
}

export async function deleteWhatsAppCampaign(id: number | string): Promise<{ deactivated: boolean; message?: string }> {
  return deleteOrDeactivate(
    '/whatsappcampaign/' + id,
    () => updateWhatsAppCampaignStatus(id, 'Hold'),
    'WhatsApp campaign placed on Hold because permanent delete is not enabled on the server.',
  );
}

export async function deleteWhatsAppCampaignSub(subId: number | string): Promise<unknown> {
  return crmRequest('/whatsappcampaign-deleteSub/' + subId, { method: 'DELETE' });
}
