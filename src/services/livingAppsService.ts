// AUTOMATICALLY GENERATED SERVICE
import { APP_IDS, LOOKUP_OPTIONS, FIELD_TYPES } from '@/types/app';
import type { Kunden, Leistungen, Zeiterfassung, Angebote, Rechnungen, CreateKunden, CreateLeistungen, CreateZeiterfassung, CreateAngebote, CreateRechnungen } from '@/types/app';

// Base Configuration
const API_BASE_URL = 'https://my.living-apps.de/rest';

// --- HELPER FUNCTIONS ---
export function extractRecordId(url: unknown): string | null {
  if (!url) return null;
  if (typeof url !== 'string') return null;
  const match = url.match(/([a-f0-9]{24})$/i);
  return match ? match[1] : null;
}

export function createRecordUrl(appId: string, recordId: string): string {
  return `https://my.living-apps.de/rest/apps/${appId}/records/${recordId}`;
}

async function callApi(method: string, endpoint: string, data?: any) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',  // Nutze Session Cookies für Auth
    body: data ? JSON.stringify(data) : undefined
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) window.dispatchEvent(new Event('auth-error'));
    throw new Error(await response.text());
  }
  // DELETE returns often empty body or simple status
  if (method === 'DELETE') return true;
  return response.json();
}

/** Upload a file to LivingApps. Returns the file URL for use in record fields. */
export async function uploadFile(file: File | Blob, filename?: string): Promise<string> {
  const formData = new FormData();
  formData.append('file', file, filename ?? (file instanceof File ? file.name : 'upload'));
  const res = await fetch(`${API_BASE_URL}/files`, {
    method: 'POST',
    credentials: 'include',
    body: formData,
  });
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) window.dispatchEvent(new Event('auth-error'));
    throw new Error(`File upload failed: ${res.status}`);
  }
  const data = await res.json();
  return data.url;
}

function enrichLookupFields<T extends { fields: Record<string, unknown> }>(
  records: T[], entityKey: string
): T[] {
  const opts = LOOKUP_OPTIONS[entityKey];
  if (!opts) return records;
  return records.map(r => {
    const fields = { ...r.fields };
    for (const [fieldKey, options] of Object.entries(opts)) {
      const val = fields[fieldKey];
      if (typeof val === 'string') {
        const m = options.find(o => o.key === val);
        fields[fieldKey] = m ?? { key: val, label: val };
      } else if (Array.isArray(val)) {
        fields[fieldKey] = val.map(v => {
          if (typeof v === 'string') {
            const m = options.find(o => o.key === v);
            return m ?? { key: v, label: v };
          }
          return v;
        });
      }
    }
    return { ...r, fields } as T;
  });
}

/** Normalize fields for API writes: strip lookup objects to keys, fix date formats. */
export function cleanFieldsForApi(
  fields: Record<string, unknown>,
  entityKey: string
): Record<string, unknown> {
  const clean: Record<string, unknown> = { ...fields };
  for (const [k, v] of Object.entries(clean)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && 'key' in v) clean[k] = (v as any).key;
    if (Array.isArray(v)) clean[k] = v.map((item: any) => item && typeof item === 'object' && 'key' in item ? item.key : item);
  }
  const types = FIELD_TYPES[entityKey];
  if (types) {
    for (const [k, ft] of Object.entries(types)) {
      if (!(k in clean)) continue;
      const val = clean[k];
      // applookup fields: undefined → null (clear single reference)
      if ((ft === 'applookup/select' || ft === 'applookup/choice') && val === undefined) { clean[k] = null; continue; }
      // multipleapplookup fields: undefined/null → [] (clear multi reference)
      if ((ft === 'multipleapplookup/select' || ft === 'multipleapplookup/choice') && (val === undefined || val === null)) { clean[k] = []; continue; }
      // lookup fields: undefined → null (clear single lookup)
      if ((ft.startsWith('lookup/')) && val === undefined) { clean[k] = null; continue; }
      // multiplelookup fields: undefined/null → [] (clear multi lookup)
      if ((ft.startsWith('multiplelookup/')) && (val === undefined || val === null)) { clean[k] = []; continue; }
      if (typeof val !== 'string' || !val) continue;
      if (ft === 'date/datetimeminute') clean[k] = val.slice(0, 16);
      else if (ft === 'date/date') clean[k] = val.slice(0, 10);
    }
  }
  return clean;
}

let _cachedUserProfile: Record<string, unknown> | null = null;

export async function getUserProfile(): Promise<Record<string, unknown>> {
  if (_cachedUserProfile) return _cachedUserProfile;
  const raw = await callApi('GET', '/user');
  const skip = new Set(['id', 'image', 'lang', 'gender', 'title', 'fax', 'menus', 'initials']);
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v != null && !skip.has(k)) data[k] = v;
  }
  _cachedUserProfile = data;
  return data;
}

export interface HeaderProfile {
  firstname: string;
  surname: string;
  email: string;
  image: string | null;
  company: string | null;
}

let _cachedHeaderProfile: HeaderProfile | null = null;

export async function getHeaderProfile(): Promise<HeaderProfile> {
  if (_cachedHeaderProfile) return _cachedHeaderProfile;
  const raw = await callApi('GET', '/user');
  _cachedHeaderProfile = {
    firstname: raw.firstname ?? '',
    surname: raw.surname ?? '',
    email: raw.email ?? '',
    image: raw.image ?? null,
    company: raw.company ?? null,
  };
  return _cachedHeaderProfile;
}

export interface AppGroupInfo {
  id: string;
  name: string;
  image: string | null;
  createdat: string;
  /** Resolved link: /objects/{id}/ if the dashboard exists, otherwise /gateway/apps/{firstAppId}?template=list_page */
  href: string;
}

let _cachedAppGroups: AppGroupInfo[] | null = null;

export async function getAppGroups(): Promise<AppGroupInfo[]> {
  if (_cachedAppGroups) return _cachedAppGroups;
  const raw = await callApi('GET', '/appgroups?with=apps');
  const groups: AppGroupInfo[] = Object.values(raw)
    .map((g: any) => {
      const firstAppId = Object.keys(g.apps ?? {})[0] ?? g.id;
      return {
        id: g.id,
        name: g.name,
        image: g.image ?? null,
        createdat: g.createdat ?? '',
        href: `/gateway/apps/${firstAppId}?template=list_page`,
        _firstAppId: firstAppId,
      };
    })
    .sort((a, b) => b.createdat.localeCompare(a.createdat));

  // Check which appgroups have a deployed dashboard via app params
  const paramChecks = await Promise.allSettled(
    groups.map(g => callApi('GET', `/apps/${(g as any)._firstAppId}/params/la_page_header_additional_url`))
  );
  paramChecks.forEach((result, i) => {
    if (result.status !== 'fulfilled' || !result.value) return;
    const url = result.value.value;
    if (typeof url === 'string' && url.length > 0) {
      try { groups[i].href = new URL(url).pathname; } catch { groups[i].href = url; }
    }
  });

  // Clean up internal helper property
  groups.forEach(g => delete (g as any)._firstAppId);

  _cachedAppGroups = groups;
  return _cachedAppGroups;
}

export class LivingAppsService {
  // --- KUNDEN ---
  static async getKunden(): Promise<Kunden[]> {
    const data = await callApi('GET', `/apps/${APP_IDS.KUNDEN}/records`);
    const records = Object.entries(data).map(([id, rec]: [string, any]) => ({
      record_id: id, ...rec
    })) as Kunden[];
    return enrichLookupFields(records, 'kunden');
  }
  static async getKundenEntry(id: string): Promise<Kunden | undefined> {
    const data = await callApi('GET', `/apps/${APP_IDS.KUNDEN}/records/${id}`);
    const record = { record_id: data.id, ...data } as Kunden;
    return enrichLookupFields([record], 'kunden')[0];
  }
  static async createKundenEntry(fields: CreateKunden) {
    return callApi('POST', `/apps/${APP_IDS.KUNDEN}/records`, { fields: cleanFieldsForApi(fields as any, 'kunden') });
  }
  static async updateKundenEntry(id: string, fields: Partial<CreateKunden>) {
    return callApi('PATCH', `/apps/${APP_IDS.KUNDEN}/records/${id}`, { fields: cleanFieldsForApi(fields as any, 'kunden') });
  }
  static async deleteKundenEntry(id: string) {
    return callApi('DELETE', `/apps/${APP_IDS.KUNDEN}/records/${id}`);
  }

  // --- LEISTUNGEN ---
  static async getLeistungen(): Promise<Leistungen[]> {
    const data = await callApi('GET', `/apps/${APP_IDS.LEISTUNGEN}/records`);
    const records = Object.entries(data).map(([id, rec]: [string, any]) => ({
      record_id: id, ...rec
    })) as Leistungen[];
    return enrichLookupFields(records, 'leistungen');
  }
  static async getLeistungenEntry(id: string): Promise<Leistungen | undefined> {
    const data = await callApi('GET', `/apps/${APP_IDS.LEISTUNGEN}/records/${id}`);
    const record = { record_id: data.id, ...data } as Leistungen;
    return enrichLookupFields([record], 'leistungen')[0];
  }
  static async createLeistungenEntry(fields: CreateLeistungen) {
    return callApi('POST', `/apps/${APP_IDS.LEISTUNGEN}/records`, { fields: cleanFieldsForApi(fields as any, 'leistungen') });
  }
  static async updateLeistungenEntry(id: string, fields: Partial<CreateLeistungen>) {
    return callApi('PATCH', `/apps/${APP_IDS.LEISTUNGEN}/records/${id}`, { fields: cleanFieldsForApi(fields as any, 'leistungen') });
  }
  static async deleteLeistungenEntry(id: string) {
    return callApi('DELETE', `/apps/${APP_IDS.LEISTUNGEN}/records/${id}`);
  }

  // --- ZEITERFASSUNG ---
  static async getZeiterfassung(): Promise<Zeiterfassung[]> {
    const data = await callApi('GET', `/apps/${APP_IDS.ZEITERFASSUNG}/records`);
    const records = Object.entries(data).map(([id, rec]: [string, any]) => ({
      record_id: id, ...rec
    })) as Zeiterfassung[];
    return enrichLookupFields(records, 'zeiterfassung');
  }
  static async getZeiterfassungEntry(id: string): Promise<Zeiterfassung | undefined> {
    const data = await callApi('GET', `/apps/${APP_IDS.ZEITERFASSUNG}/records/${id}`);
    const record = { record_id: data.id, ...data } as Zeiterfassung;
    return enrichLookupFields([record], 'zeiterfassung')[0];
  }
  static async createZeiterfassungEntry(fields: CreateZeiterfassung) {
    return callApi('POST', `/apps/${APP_IDS.ZEITERFASSUNG}/records`, { fields: cleanFieldsForApi(fields as any, 'zeiterfassung') });
  }
  static async updateZeiterfassungEntry(id: string, fields: Partial<CreateZeiterfassung>) {
    return callApi('PATCH', `/apps/${APP_IDS.ZEITERFASSUNG}/records/${id}`, { fields: cleanFieldsForApi(fields as any, 'zeiterfassung') });
  }
  static async deleteZeiterfassungEntry(id: string) {
    return callApi('DELETE', `/apps/${APP_IDS.ZEITERFASSUNG}/records/${id}`);
  }

  // --- ANGEBOTE ---
  static async getAngebote(): Promise<Angebote[]> {
    const data = await callApi('GET', `/apps/${APP_IDS.ANGEBOTE}/records`);
    const records = Object.entries(data).map(([id, rec]: [string, any]) => ({
      record_id: id, ...rec
    })) as Angebote[];
    return enrichLookupFields(records, 'angebote');
  }
  static async getAngeboteEntry(id: string): Promise<Angebote | undefined> {
    const data = await callApi('GET', `/apps/${APP_IDS.ANGEBOTE}/records/${id}`);
    const record = { record_id: data.id, ...data } as Angebote;
    return enrichLookupFields([record], 'angebote')[0];
  }
  static async createAngeboteEntry(fields: CreateAngebote) {
    return callApi('POST', `/apps/${APP_IDS.ANGEBOTE}/records`, { fields: cleanFieldsForApi(fields as any, 'angebote') });
  }
  static async updateAngeboteEntry(id: string, fields: Partial<CreateAngebote>) {
    return callApi('PATCH', `/apps/${APP_IDS.ANGEBOTE}/records/${id}`, { fields: cleanFieldsForApi(fields as any, 'angebote') });
  }
  static async deleteAngeboteEntry(id: string) {
    return callApi('DELETE', `/apps/${APP_IDS.ANGEBOTE}/records/${id}`);
  }

  // --- RECHNUNGEN ---
  static async getRechnungen(): Promise<Rechnungen[]> {
    const data = await callApi('GET', `/apps/${APP_IDS.RECHNUNGEN}/records`);
    const records = Object.entries(data).map(([id, rec]: [string, any]) => ({
      record_id: id, ...rec
    })) as Rechnungen[];
    return enrichLookupFields(records, 'rechnungen');
  }
  static async getRechnungenEntry(id: string): Promise<Rechnungen | undefined> {
    const data = await callApi('GET', `/apps/${APP_IDS.RECHNUNGEN}/records/${id}`);
    const record = { record_id: data.id, ...data } as Rechnungen;
    return enrichLookupFields([record], 'rechnungen')[0];
  }
  static async createRechnungenEntry(fields: CreateRechnungen) {
    return callApi('POST', `/apps/${APP_IDS.RECHNUNGEN}/records`, { fields: cleanFieldsForApi(fields as any, 'rechnungen') });
  }
  static async updateRechnungenEntry(id: string, fields: Partial<CreateRechnungen>) {
    return callApi('PATCH', `/apps/${APP_IDS.RECHNUNGEN}/records/${id}`, { fields: cleanFieldsForApi(fields as any, 'rechnungen') });
  }
  static async deleteRechnungenEntry(id: string) {
    return callApi('DELETE', `/apps/${APP_IDS.RECHNUNGEN}/records/${id}`);
  }

}