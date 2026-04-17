import { useState, useMemo, useCallback } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { Kunden, Leistungen, Zeiterfassung, Angebote, Rechnungen } from '@/types/app';
import { LivingAppsService, extractRecordId, cleanFieldsForApi } from '@/services/livingAppsService';
import { KundenDialog } from '@/components/dialogs/KundenDialog';
import { KundenViewDialog } from '@/components/dialogs/KundenViewDialog';
import { LeistungenDialog } from '@/components/dialogs/LeistungenDialog';
import { LeistungenViewDialog } from '@/components/dialogs/LeistungenViewDialog';
import { ZeiterfassungDialog } from '@/components/dialogs/ZeiterfassungDialog';
import { ZeiterfassungViewDialog } from '@/components/dialogs/ZeiterfassungViewDialog';
import { AngeboteDialog } from '@/components/dialogs/AngeboteDialog';
import { AngeboteViewDialog } from '@/components/dialogs/AngeboteViewDialog';
import { RechnungenDialog } from '@/components/dialogs/RechnungenDialog';
import { RechnungenViewDialog } from '@/components/dialogs/RechnungenViewDialog';
import { BulkEditDialog } from '@/components/dialogs/BulkEditDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PageShell } from '@/components/PageShell';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { IconPencil, IconTrash, IconPlus, IconFilter, IconX, IconArrowsUpDown, IconArrowUp, IconArrowDown, IconSearch, IconCopy, IconFileText } from '@tabler/icons-react';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';

function fmtDate(d?: string) {
  if (!d) return '—';
  try { return format(parseISO(d), 'dd.MM.yyyy', { locale: de }); } catch { return d; }
}

// Field metadata per entity for bulk edit and column filters
const KUNDEN_FIELDS = [
  { key: 'vorname', label: 'Vorname', type: 'string/text' },
  { key: 'nachname', label: 'Nachname', type: 'string/text' },
  { key: 'firma', label: 'Firma', type: 'string/text' },
  { key: 'strasse', label: 'Straße', type: 'string/text' },
  { key: 'hausnummer', label: 'Hausnummer', type: 'string/text' },
  { key: 'plz', label: 'Postleitzahl', type: 'string/text' },
  { key: 'ort', label: 'Ort', type: 'string/text' },
  { key: 'email', label: 'E-Mail', type: 'string/email' },
  { key: 'telefon', label: 'Telefon', type: 'string/tel' },
  { key: 'notizen', label: 'Notizen', type: 'string/textarea' },
];
const LEISTUNGEN_FIELDS = [
  { key: 'bezeichnung', label: 'Bezeichnung', type: 'string/text' },
  { key: 'beschreibung', label: 'Beschreibung', type: 'string/textarea' },
  { key: 'einheit', label: 'Einheit', type: 'lookup/select', options: [{ key: 'pauschal', label: 'Pauschal' }, { key: 'stueck', label: 'Stück' }, { key: 'tag', label: 'Tag' }, { key: 'kilometer', label: 'Kilometer' }, { key: 'stunde', label: 'Stunde' }] },
  { key: 'preis', label: 'Standardpreis / Stundensatz (€)', type: 'number' },
  { key: 'steuersatz', label: 'Steuersatz', type: 'lookup/select', options: [{ key: 'mwst_19', label: '19% MwSt.' }, { key: 'mwst_7', label: '7% MwSt.' }, { key: 'mwst_0', label: '0% (steuerfrei)' }] },
];
const ZEITERFASSUNG_FIELDS = [
  { key: 'datum', label: 'Datum', type: 'date/date' },
  { key: 'mitarbeiter_vorname', label: 'Mitarbeiter Vorname', type: 'string/text' },
  { key: 'mitarbeiter_nachname', label: 'Mitarbeiter Nachname', type: 'string/text' },
  { key: 'leistung_ref', label: 'Leistungsart', type: 'applookup/select', targetEntity: 'leistungen', targetAppId: 'LEISTUNGEN', displayField: 'bezeichnung' },
  { key: 'taetigkeit', label: 'Beschreibung der Tätigkeit', type: 'string/textarea' },
  { key: 'startzeit', label: 'Startzeit', type: 'date/datetimeminute' },
  { key: 'endzeit', label: 'Endzeit', type: 'date/datetimeminute' },
  { key: 'stunden', label: 'Geleistete Stunden', type: 'number' },
  { key: 'stundensatz', label: 'Stundensatz (€)', type: 'number' },
  { key: 'intern_notiz', label: 'Interne Notiz', type: 'string/textarea' },
];
const ANGEBOTE_FIELDS = [
  { key: 'angebotsnummer', label: 'Angebotsnummer', type: 'string/text' },
  { key: 'angebotsdatum', label: 'Angebotsdatum', type: 'date/date' },
  { key: 'gueltig_bis', label: 'Gültig bis', type: 'date/date' },
  { key: 'kunde_ref', label: 'Kunde', type: 'applookup/select', targetEntity: 'kunden', targetAppId: 'KUNDEN', displayField: 'vorname' },
  { key: 'betreff', label: 'Betreff', type: 'string/text' },
  { key: 'einleitung', label: 'Einleitungstext', type: 'string/textarea' },
  { key: 'leistungen_ref', label: 'Leistung (Position)', type: 'applookup/select', targetEntity: 'leistungen', targetAppId: 'LEISTUNGEN', displayField: 'bezeichnung' },
  { key: 'pos_beschreibung', label: 'Positionsbeschreibung', type: 'string/textarea' },
  { key: 'menge', label: 'Menge', type: 'number' },
  { key: 'einzelpreis', label: 'Einzelpreis (€)', type: 'number' },
  { key: 'gesamtpreis_pos', label: 'Gesamtpreis Position (€)', type: 'number' },
  { key: 'nettobetrag', label: 'Nettobetrag (€)', type: 'number' },
  { key: 'mwst_betrag', label: 'MwSt.-Betrag (€)', type: 'number' },
  { key: 'bruttobetrag', label: 'Bruttobetrag (€)', type: 'number' },
  { key: 'angebot_status', label: 'Status', type: 'lookup/select', options: [{ key: 'entwurf', label: 'Entwurf' }, { key: 'versendet', label: 'Versendet' }, { key: 'angenommen', label: 'Angenommen' }, { key: 'abgelehnt', label: 'Abgelehnt' }, { key: 'abgelaufen', label: 'Abgelaufen' }] },
  { key: 'angebot_notizen', label: 'Interne Notizen', type: 'string/textarea' },
  { key: 'angebot_datei', label: 'Angebotsdokument', type: 'file' },
];
const RECHNUNGEN_FIELDS = [
  { key: 'rechnungsnummer', label: 'Rechnungsnummer', type: 'string/text' },
  { key: 'rechnungsdatum', label: 'Rechnungsdatum', type: 'date/date' },
  { key: 'faelligkeitsdatum', label: 'Fälligkeitsdatum', type: 'date/date' },
  { key: 'angebot_ref', label: 'Bezugnahme auf Angebot', type: 'applookup/select', targetEntity: 'angebote', targetAppId: 'ANGEBOTE', displayField: 'angebotsnummer' },
  { key: 'kunde_ref', label: 'Kunde', type: 'applookup/select', targetEntity: 'kunden', targetAppId: 'KUNDEN', displayField: 'vorname' },
  { key: 'betreff_rechnung', label: 'Betreff', type: 'string/text' },
  { key: 'einleitung_rechnung', label: 'Einleitungstext', type: 'string/textarea' },
  { key: 'leistung_rech_ref', label: 'Leistung (Position)', type: 'applookup/select', targetEntity: 'leistungen', targetAppId: 'LEISTUNGEN', displayField: 'bezeichnung' },
  { key: 'zeiterfassung_ref', label: 'Zeiterfassungseintrag', type: 'applookup/select', targetEntity: 'zeiterfassung', targetAppId: 'ZEITERFASSUNG', displayField: 'mitarbeiter_vorname' },
  { key: 'pos_beschreibung_rech', label: 'Positionsbeschreibung', type: 'string/textarea' },
  { key: 'menge_rech', label: 'Menge', type: 'number' },
  { key: 'einzelpreis_rech', label: 'Einzelpreis (€)', type: 'number' },
  { key: 'gesamtpreis_pos_rech', label: 'Gesamtpreis Position (€)', type: 'number' },
  { key: 'nettobetrag_rech', label: 'Nettobetrag (€)', type: 'number' },
  { key: 'mwst_betrag_rech', label: 'MwSt.-Betrag (€)', type: 'number' },
  { key: 'bruttobetrag_rech', label: 'Bruttobetrag (€)', type: 'number' },
  { key: 'zahlungsstatus', label: 'Zahlungsstatus', type: 'lookup/select', options: [{ key: 'offen', label: 'Offen' }, { key: 'teilweise_bezahlt', label: 'Teilweise bezahlt' }, { key: 'bezahlt', label: 'Bezahlt' }, { key: 'ueberfaellig', label: 'Überfällig' }, { key: 'storniert', label: 'Storniert' }] },
  { key: 'zahlungseingang', label: 'Zahlungseingang', type: 'date/date' },
  { key: 'zahlungsbetrag', label: 'Eingegangener Betrag (€)', type: 'number' },
  { key: 'bankverbindung', label: 'Bankverbindung / IBAN', type: 'string/text' },
  { key: 'notizen_rechnung', label: 'Interne Notizen', type: 'string/textarea' },
  { key: 'rechnung_datei', label: 'Rechnungsdokument', type: 'file' },
];

const ENTITY_TABS = [
  { key: 'kunden', label: 'Kunden', pascal: 'Kunden' },
  { key: 'leistungen', label: 'Leistungen', pascal: 'Leistungen' },
  { key: 'zeiterfassung', label: 'Zeiterfassung', pascal: 'Zeiterfassung' },
  { key: 'angebote', label: 'Angebote', pascal: 'Angebote' },
  { key: 'rechnungen', label: 'Rechnungen', pascal: 'Rechnungen' },
] as const;

type EntityKey = typeof ENTITY_TABS[number]['key'];

export default function AdminPage() {
  const data = useDashboardData();
  const { loading, error, fetchAll } = data;

  const [activeTab, setActiveTab] = useState<EntityKey>('kunden');
  const [selectedIds, setSelectedIds] = useState<Record<EntityKey, Set<string>>>(() => ({
    'kunden': new Set(),
    'leistungen': new Set(),
    'zeiterfassung': new Set(),
    'angebote': new Set(),
    'rechnungen': new Set(),
  }));
  const [filters, setFilters] = useState<Record<EntityKey, Record<string, string>>>(() => ({
    'kunden': {},
    'leistungen': {},
    'zeiterfassung': {},
    'angebote': {},
    'rechnungen': {},
  }));
  const [showFilters, setShowFilters] = useState(false);
  const [dialogState, setDialogState] = useState<{ entity: EntityKey; record: any } | null>(null);
  const [createEntity, setCreateEntity] = useState<EntityKey | null>(null);
  const [deleteTargets, setDeleteTargets] = useState<{ entity: EntityKey; ids: string[] } | null>(null);
  const [bulkEditOpen, setBulkEditOpen] = useState<EntityKey | null>(null);
  const [viewState, setViewState] = useState<{ entity: EntityKey; record: any } | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [sortKey, setSortKey] = useState('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [search, setSearch] = useState('');

  const getRecords = useCallback((entity: EntityKey) => {
    switch (entity) {
      case 'kunden': return (data as any).kunden as Kunden[] ?? [];
      case 'leistungen': return (data as any).leistungen as Leistungen[] ?? [];
      case 'zeiterfassung': return (data as any).zeiterfassung as Zeiterfassung[] ?? [];
      case 'angebote': return (data as any).angebote as Angebote[] ?? [];
      case 'rechnungen': return (data as any).rechnungen as Rechnungen[] ?? [];
      default: return [];
    }
  }, [data]);

  const getLookupLists = useCallback((entity: EntityKey) => {
    const lists: Record<string, any[]> = {};
    switch (entity) {
      case 'zeiterfassung':
        lists.leistungenList = (data as any).leistungen ?? [];
        break;
      case 'angebote':
        lists.kundenList = (data as any).kunden ?? [];
        lists.leistungenList = (data as any).leistungen ?? [];
        break;
      case 'rechnungen':
        lists.angeboteList = (data as any).angebote ?? [];
        lists.kundenList = (data as any).kunden ?? [];
        lists.leistungenList = (data as any).leistungen ?? [];
        lists.zeiterfassungList = (data as any).zeiterfassung ?? [];
        break;
    }
    return lists;
  }, [data]);

  const getApplookupDisplay = useCallback((entity: EntityKey, fieldKey: string, url?: unknown) => {
    if (!url) return '—';
    const id = extractRecordId(url);
    if (!id) return '—';
    const lists = getLookupLists(entity);
    void fieldKey; // ensure used for noUnusedParameters
    if (entity === 'zeiterfassung' && fieldKey === 'leistung_ref') {
      const match = (lists.leistungenList ?? []).find((r: any) => r.record_id === id);
      return match?.fields.bezeichnung ?? '—';
    }
    if (entity === 'angebote' && fieldKey === 'kunde_ref') {
      const match = (lists.kundenList ?? []).find((r: any) => r.record_id === id);
      return match?.fields.vorname ?? '—';
    }
    if (entity === 'angebote' && fieldKey === 'leistungen_ref') {
      const match = (lists.leistungenList ?? []).find((r: any) => r.record_id === id);
      return match?.fields.bezeichnung ?? '—';
    }
    if (entity === 'rechnungen' && fieldKey === 'angebot_ref') {
      const match = (lists.angeboteList ?? []).find((r: any) => r.record_id === id);
      return match?.fields.angebotsnummer ?? '—';
    }
    if (entity === 'rechnungen' && fieldKey === 'kunde_ref') {
      const match = (lists.kundenList ?? []).find((r: any) => r.record_id === id);
      return match?.fields.vorname ?? '—';
    }
    if (entity === 'rechnungen' && fieldKey === 'leistung_rech_ref') {
      const match = (lists.leistungenList ?? []).find((r: any) => r.record_id === id);
      return match?.fields.bezeichnung ?? '—';
    }
    if (entity === 'rechnungen' && fieldKey === 'zeiterfassung_ref') {
      const match = (lists.zeiterfassungList ?? []).find((r: any) => r.record_id === id);
      return match?.fields.mitarbeiter_vorname ?? '—';
    }
    return String(url);
  }, [getLookupLists]);

  const getFieldMeta = useCallback((entity: EntityKey) => {
    switch (entity) {
      case 'kunden': return KUNDEN_FIELDS;
      case 'leistungen': return LEISTUNGEN_FIELDS;
      case 'zeiterfassung': return ZEITERFASSUNG_FIELDS;
      case 'angebote': return ANGEBOTE_FIELDS;
      case 'rechnungen': return RECHNUNGEN_FIELDS;
      default: return [];
    }
  }, []);

  const getFilteredRecords = useCallback((entity: EntityKey) => {
    const records = getRecords(entity);
    const s = search.toLowerCase();
    const searched = !s ? records : records.filter((r: any) => {
      return Object.values(r.fields).some((v: any) => {
        if (v == null) return false;
        if (Array.isArray(v)) return v.some((item: any) => typeof item === 'object' && item !== null && 'label' in item ? String((item as any).label).toLowerCase().includes(s) : String(item).toLowerCase().includes(s));
        if (typeof v === 'object' && 'label' in (v as any)) return String((v as any).label).toLowerCase().includes(s);
        return String(v).toLowerCase().includes(s);
      });
    });
    const entityFilters = filters[entity] ?? {};
    const fieldMeta = getFieldMeta(entity);
    return searched.filter((r: any) => {
      return fieldMeta.every((fm: any) => {
        const fv = entityFilters[fm.key];
        if (!fv || fv === '') return true;
        const val = r.fields?.[fm.key];
        if (fm.type === 'bool') {
          if (fv === 'true') return val === true;
          if (fv === 'false') return val !== true;
          return true;
        }
        if (fm.type === 'lookup/select' || fm.type === 'lookup/radio') {
          const label = val && typeof val === 'object' && 'label' in val ? val.label : '';
          return String(label).toLowerCase().includes(fv.toLowerCase());
        }
        if (fm.type.includes('multiplelookup')) {
          if (!Array.isArray(val)) return false;
          return val.some((item: any) => String(item?.label ?? '').toLowerCase().includes(fv.toLowerCase()));
        }
        if (fm.type.includes('applookup')) {
          const display = getApplookupDisplay(entity, fm.key, val);
          return String(display).toLowerCase().includes(fv.toLowerCase());
        }
        return String(val ?? '').toLowerCase().includes(fv.toLowerCase());
      });
    });
  }, [getRecords, filters, getFieldMeta, getApplookupDisplay, search]);

  function toggleSort(key: string) {
    if (sortKey === key) {
      if (sortDir === 'asc') setSortDir('desc');
      else { setSortKey(''); setSortDir('asc'); }
    } else { setSortKey(key); setSortDir('asc'); }
  }

  function sortRecords<T extends { fields: Record<string, any> }>(recs: T[]): T[] {
    if (!sortKey) return recs;
    return [...recs].sort((a, b) => {
      let va: any = a.fields[sortKey], vb: any = b.fields[sortKey];
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === 'object' && 'label' in va) va = va.label;
      if (typeof vb === 'object' && 'label' in vb) vb = vb.label;
      if (typeof va === 'number' && typeof vb === 'number') return sortDir === 'asc' ? va - vb : vb - va;
      return sortDir === 'asc' ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
    });
  }

  const toggleSelect = useCallback((entity: EntityKey, id: string) => {
    setSelectedIds(prev => {
      const next = { ...prev, [entity]: new Set(prev[entity]) };
      if (next[entity].has(id)) next[entity].delete(id);
      else next[entity].add(id);
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback((entity: EntityKey) => {
    const filtered = getFilteredRecords(entity);
    setSelectedIds(prev => {
      const allSelected = filtered.every((r: any) => prev[entity].has(r.record_id));
      const next = { ...prev, [entity]: new Set(prev[entity]) };
      if (allSelected) {
        filtered.forEach((r: any) => next[entity].delete(r.record_id));
      } else {
        filtered.forEach((r: any) => next[entity].add(r.record_id));
      }
      return next;
    });
  }, [getFilteredRecords]);

  const clearSelection = useCallback((entity: EntityKey) => {
    setSelectedIds(prev => ({ ...prev, [entity]: new Set() }));
  }, []);

  const getServiceMethods = useCallback((entity: EntityKey) => {
    switch (entity) {
      case 'kunden': return {
        create: (fields: any) => LivingAppsService.createKundenEntry(fields),
        update: (id: string, fields: any) => LivingAppsService.updateKundenEntry(id, fields),
        remove: (id: string) => LivingAppsService.deleteKundenEntry(id),
      };
      case 'leistungen': return {
        create: (fields: any) => LivingAppsService.createLeistungenEntry(fields),
        update: (id: string, fields: any) => LivingAppsService.updateLeistungenEntry(id, fields),
        remove: (id: string) => LivingAppsService.deleteLeistungenEntry(id),
      };
      case 'zeiterfassung': return {
        create: (fields: any) => LivingAppsService.createZeiterfassungEntry(fields),
        update: (id: string, fields: any) => LivingAppsService.updateZeiterfassungEntry(id, fields),
        remove: (id: string) => LivingAppsService.deleteZeiterfassungEntry(id),
      };
      case 'angebote': return {
        create: (fields: any) => LivingAppsService.createAngeboteEntry(fields),
        update: (id: string, fields: any) => LivingAppsService.updateAngeboteEntry(id, fields),
        remove: (id: string) => LivingAppsService.deleteAngeboteEntry(id),
      };
      case 'rechnungen': return {
        create: (fields: any) => LivingAppsService.createRechnungenEntry(fields),
        update: (id: string, fields: any) => LivingAppsService.updateRechnungenEntry(id, fields),
        remove: (id: string) => LivingAppsService.deleteRechnungenEntry(id),
      };
      default: return null;
    }
  }, []);

  async function handleCreate(entity: EntityKey, fields: any) {
    const svc = getServiceMethods(entity);
    if (!svc) return;
    await svc.create(fields);
    fetchAll();
    setCreateEntity(null);
  }

  async function handleUpdate(fields: any) {
    if (!dialogState) return;
    const svc = getServiceMethods(dialogState.entity);
    if (!svc) return;
    await svc.update(dialogState.record.record_id, fields);
    fetchAll();
    setDialogState(null);
  }

  async function handleBulkDelete() {
    if (!deleteTargets) return;
    const svc = getServiceMethods(deleteTargets.entity);
    if (!svc) return;
    setBulkLoading(true);
    try {
      for (const id of deleteTargets.ids) {
        await svc.remove(id);
      }
      clearSelection(deleteTargets.entity);
      fetchAll();
    } finally {
      setBulkLoading(false);
      setDeleteTargets(null);
    }
  }

  async function handleBulkClone() {
    const svc = getServiceMethods(activeTab);
    if (!svc) return;
    setBulkLoading(true);
    try {
      const records = getRecords(activeTab);
      const ids = Array.from(selectedIds[activeTab]);
      for (const id of ids) {
        const rec = records.find((r: any) => r.record_id === id);
        if (!rec) continue;
        const clean = cleanFieldsForApi(rec.fields, activeTab);
        await svc.create(clean as any);
      }
      clearSelection(activeTab);
      fetchAll();
    } finally {
      setBulkLoading(false);
    }
  }

  async function handleBulkEdit(fieldKey: string, value: any) {
    if (!bulkEditOpen) return;
    const svc = getServiceMethods(bulkEditOpen);
    if (!svc) return;
    setBulkLoading(true);
    try {
      const ids = Array.from(selectedIds[bulkEditOpen]);
      for (const id of ids) {
        await svc.update(id, { [fieldKey]: value });
      }
      clearSelection(bulkEditOpen);
      fetchAll();
    } finally {
      setBulkLoading(false);
      setBulkEditOpen(null);
    }
  }

  function updateFilter(entity: EntityKey, fieldKey: string, value: string) {
    setFilters(prev => ({
      ...prev,
      [entity]: { ...prev[entity], [fieldKey]: value },
    }));
  }

  function clearEntityFilters(entity: EntityKey) {
    setFilters(prev => ({ ...prev, [entity]: {} }));
  }

  const activeFilterCount = useMemo(() => {
    const f = filters[activeTab] ?? {};
    return Object.values(f).filter(v => v && v !== '').length;
  }, [filters, activeTab]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-4">
        <p className="text-destructive">{error.message}</p>
        <Button onClick={fetchAll}>Erneut versuchen</Button>
      </div>
    );
  }

  const filtered = getFilteredRecords(activeTab);
  const sel = selectedIds[activeTab];
  const allFiltered = filtered.every((r: any) => sel.has(r.record_id)) && filtered.length > 0;
  const fieldMeta = getFieldMeta(activeTab);

  return (
    <PageShell
      title="Verwaltung"
      subtitle="Alle Daten verwalten"
      action={
        <Button onClick={() => setCreateEntity(activeTab)} className="shrink-0">
          <IconPlus className="h-4 w-4 mr-2" /> Hinzufügen
        </Button>
      }
    >
      <div className="flex gap-2 flex-wrap">
        {ENTITY_TABS.map(tab => {
          const count = getRecords(tab.key).length;
          return (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key); setSearch(''); setSortKey(''); setSortDir('asc'); fetchAll(); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                activeTab === tab.key
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }`}
            >
              {tab.label}
              <Badge variant="secondary" className="ml-1 text-xs">{count}</Badge>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="relative w-full max-w-sm">
            <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Suchen..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowFilters(f => !f)} className="gap-2">
            <IconFilter className="h-4 w-4" />
            Filtern
            {activeFilterCount > 0 && (
              <Badge variant="secondary" className="ml-1">{activeFilterCount}</Badge>
            )}
          </Button>
          {activeFilterCount > 0 && (
            <Button variant="ghost" size="sm" onClick={() => clearEntityFilters(activeTab)}>
              Filter zurücksetzen
            </Button>
          )}
        </div>
        {sel.size > 0 && (
          <div className="flex items-center gap-2 flex-wrap bg-muted/60 rounded-lg px-3 py-1.5">
            <span className="text-sm font-medium">{sel.size} ausgewählt</span>
            <Button variant="outline" size="sm" onClick={() => setBulkEditOpen(activeTab)}>
              <IconPencil className="h-3.5 w-3.5 sm:mr-1" /> <span className="hidden sm:inline">Feld bearbeiten</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleBulkClone()}>
              <IconCopy className="h-3.5 w-3.5 sm:mr-1" /> <span className="hidden sm:inline">Kopieren</span>
            </Button>
            <Button variant="destructive" size="sm" onClick={() => setDeleteTargets({ entity: activeTab, ids: Array.from(sel) })}>
              <IconTrash className="h-3.5 w-3.5 sm:mr-1" /> <span className="hidden sm:inline">Ausgewählte löschen</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => clearSelection(activeTab)}>
              <IconX className="h-3.5 w-3.5 sm:mr-1" /> <span className="hidden sm:inline">Auswahl aufheben</span>
            </Button>
          </div>
        )}
      </div>

      {showFilters && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 p-4 rounded-lg border bg-muted/30">
          {fieldMeta.map((fm: any) => (
            <div key={fm.key} className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">{fm.label}</label>
              {fm.type === 'bool' ? (
                <Select value={filters[activeTab]?.[fm.key] ?? ''} onValueChange={v => updateFilter(activeTab, fm.key, v === 'all' ? '' : v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Alle" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alle</SelectItem>
                    <SelectItem value="true">Ja</SelectItem>
                    <SelectItem value="false">Nein</SelectItem>
                  </SelectContent>
                </Select>
              ) : fm.type === 'lookup/select' || fm.type === 'lookup/radio' ? (
                <Select value={filters[activeTab]?.[fm.key] ?? ''} onValueChange={v => updateFilter(activeTab, fm.key, v === 'all' ? '' : v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Alle" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alle</SelectItem>
                    {fm.options?.map((o: any) => (
                      <SelectItem key={o.key} value={o.label}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  className="h-8 text-xs"
                  placeholder="Filtern..."
                  value={filters[activeTab]?.[fm.key] ?? ''}
                  onChange={e => updateFilter(activeTab, fm.key, e.target.value)}
                />
              )}
            </div>
          ))}
        </div>
      )}

      <div className="rounded-[27px] bg-card shadow-lg overflow-x-auto">
        <Table className="[&_tbody_td]:px-6 [&_tbody_td]:py-2 [&_tbody_td]:text-base [&_tbody_td]:font-medium [&_tbody_tr:first-child_td]:pt-6 [&_tbody_tr:last-child_td]:pb-10">
          <TableHeader className="bg-secondary">
            <TableRow className="border-b border-input">
              <TableHead className="w-10 px-6">
                <Checkbox
                  checked={allFiltered}
                  onCheckedChange={() => toggleSelectAll(activeTab)}
                />
              </TableHead>
              {fieldMeta.map((fm: any) => (
                <TableHead key={fm.key} className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort(fm.key)}>
                  <span className="inline-flex items-center gap-1">
                    {fm.label}
                    {sortKey === fm.key ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                  </span>
                </TableHead>
              ))}
              <TableHead className="w-24 uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6">Aktionen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortRecords(filtered).map((record: any) => (
              <TableRow key={record.record_id} className={`transition-colors cursor-pointer ${sel.has(record.record_id) ? "bg-primary/5" : "hover:bg-muted/50"}`} onClick={(e) => { if ((e.target as HTMLElement).closest('button, [role="checkbox"]')) return; setViewState({ entity: activeTab, record }); }}>
                <TableCell>
                  <Checkbox
                    checked={sel.has(record.record_id)}
                    onCheckedChange={() => toggleSelect(activeTab, record.record_id)}
                  />
                </TableCell>
                {fieldMeta.map((fm: any) => {
                  const val = record.fields?.[fm.key];
                  if (fm.type === 'bool') {
                    return (
                      <TableCell key={fm.key}>
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                          val ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                        }`}>
                          {val ? 'Ja' : 'Nein'}
                        </span>
                      </TableCell>
                    );
                  }
                  if (fm.type === 'lookup/select' || fm.type === 'lookup/radio') {
                    return <TableCell key={fm.key}><span className="inline-flex items-center bg-secondary border border-[#bfdbfe] text-[#2563eb] rounded-[10px] px-2 py-1 text-sm font-medium">{val?.label ?? '—'}</span></TableCell>;
                  }
                  if (fm.type.includes('multiplelookup')) {
                    return <TableCell key={fm.key}>{Array.isArray(val) ? val.map((v: any) => v?.label ?? v).join(', ') : '—'}</TableCell>;
                  }
                  if (fm.type.includes('applookup')) {
                    return <TableCell key={fm.key}><span className="inline-flex items-center bg-secondary border border-[#bfdbfe] text-[#2563eb] rounded-[10px] px-2 py-1 text-sm font-medium">{getApplookupDisplay(activeTab, fm.key, val)}</span></TableCell>;
                  }
                  if (fm.type.includes('date')) {
                    return <TableCell key={fm.key} className="text-muted-foreground">{fmtDate(val)}</TableCell>;
                  }
                  if (fm.type.startsWith('file')) {
                    return (
                      <TableCell key={fm.key}>
                        {val ? (
                          <div className="relative h-8 w-8 rounded bg-muted overflow-hidden">
                            <img src={val} alt="" className="h-full w-full object-cover" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                          </div>
                        ) : '—'}
                      </TableCell>
                    );
                  }
                  if (fm.type === 'string/textarea') {
                    return <TableCell key={fm.key} className="max-w-xs"><span className="truncate block">{val ?? '—'}</span></TableCell>;
                  }
                  if (fm.type === 'geo') {
                    return (
                      <TableCell key={fm.key} className="max-w-[200px]">
                        <span className="truncate block" title={val ? `${val.lat}, ${val.long}` : undefined}>
                          {val?.info ?? (val ? `${val.lat?.toFixed(4)}, ${val.long?.toFixed(4)}` : '—')}
                        </span>
                      </TableCell>
                    );
                  }
                  return <TableCell key={fm.key}>{val ?? '—'}</TableCell>;
                })}
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => setDialogState({ entity: activeTab, record })}>
                      <IconPencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleteTargets({ entity: activeTab, ids: [record.record_id] })}>
                      <IconTrash className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={fieldMeta.length + 2} className="text-center py-16 text-muted-foreground">
                  Keine Ergebnisse gefunden.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {(createEntity === 'kunden' || dialogState?.entity === 'kunden') && (
        <KundenDialog
          open={createEntity === 'kunden' || dialogState?.entity === 'kunden'}
          onClose={() => { setCreateEntity(null); setDialogState(null); }}
          onSubmit={dialogState?.entity === 'kunden' ? handleUpdate : (fields: any) => handleCreate('kunden', fields)}
          defaultValues={dialogState?.entity === 'kunden' ? dialogState.record?.fields : undefined}
          enablePhotoScan={AI_PHOTO_SCAN['Kunden']}
          enablePhotoLocation={AI_PHOTO_LOCATION['Kunden']}
        />
      )}
      {(createEntity === 'leistungen' || dialogState?.entity === 'leistungen') && (
        <LeistungenDialog
          open={createEntity === 'leistungen' || dialogState?.entity === 'leistungen'}
          onClose={() => { setCreateEntity(null); setDialogState(null); }}
          onSubmit={dialogState?.entity === 'leistungen' ? handleUpdate : (fields: any) => handleCreate('leistungen', fields)}
          defaultValues={dialogState?.entity === 'leistungen' ? dialogState.record?.fields : undefined}
          enablePhotoScan={AI_PHOTO_SCAN['Leistungen']}
          enablePhotoLocation={AI_PHOTO_LOCATION['Leistungen']}
        />
      )}
      {(createEntity === 'zeiterfassung' || dialogState?.entity === 'zeiterfassung') && (
        <ZeiterfassungDialog
          open={createEntity === 'zeiterfassung' || dialogState?.entity === 'zeiterfassung'}
          onClose={() => { setCreateEntity(null); setDialogState(null); }}
          onSubmit={dialogState?.entity === 'zeiterfassung' ? handleUpdate : (fields: any) => handleCreate('zeiterfassung', fields)}
          defaultValues={dialogState?.entity === 'zeiterfassung' ? dialogState.record?.fields : undefined}
          leistungenList={(data as any).leistungen ?? []}
          enablePhotoScan={AI_PHOTO_SCAN['Zeiterfassung']}
          enablePhotoLocation={AI_PHOTO_LOCATION['Zeiterfassung']}
        />
      )}
      {(createEntity === 'angebote' || dialogState?.entity === 'angebote') && (
        <AngeboteDialog
          open={createEntity === 'angebote' || dialogState?.entity === 'angebote'}
          onClose={() => { setCreateEntity(null); setDialogState(null); }}
          onSubmit={dialogState?.entity === 'angebote' ? handleUpdate : (fields: any) => handleCreate('angebote', fields)}
          defaultValues={dialogState?.entity === 'angebote' ? dialogState.record?.fields : undefined}
          kundenList={(data as any).kunden ?? []}
          leistungenList={(data as any).leistungen ?? []}
          enablePhotoScan={AI_PHOTO_SCAN['Angebote']}
          enablePhotoLocation={AI_PHOTO_LOCATION['Angebote']}
        />
      )}
      {(createEntity === 'rechnungen' || dialogState?.entity === 'rechnungen') && (
        <RechnungenDialog
          open={createEntity === 'rechnungen' || dialogState?.entity === 'rechnungen'}
          onClose={() => { setCreateEntity(null); setDialogState(null); }}
          onSubmit={dialogState?.entity === 'rechnungen' ? handleUpdate : (fields: any) => handleCreate('rechnungen', fields)}
          defaultValues={dialogState?.entity === 'rechnungen' ? dialogState.record?.fields : undefined}
          angeboteList={(data as any).angebote ?? []}
          kundenList={(data as any).kunden ?? []}
          leistungenList={(data as any).leistungen ?? []}
          zeiterfassungList={(data as any).zeiterfassung ?? []}
          enablePhotoScan={AI_PHOTO_SCAN['Rechnungen']}
          enablePhotoLocation={AI_PHOTO_LOCATION['Rechnungen']}
        />
      )}
      {viewState?.entity === 'kunden' && (
        <KundenViewDialog
          open={viewState?.entity === 'kunden'}
          onClose={() => setViewState(null)}
          record={viewState?.record}
          onEdit={(r: any) => { setViewState(null); setDialogState({ entity: 'kunden', record: r }); }}
        />
      )}
      {viewState?.entity === 'leistungen' && (
        <LeistungenViewDialog
          open={viewState?.entity === 'leistungen'}
          onClose={() => setViewState(null)}
          record={viewState?.record}
          onEdit={(r: any) => { setViewState(null); setDialogState({ entity: 'leistungen', record: r }); }}
        />
      )}
      {viewState?.entity === 'zeiterfassung' && (
        <ZeiterfassungViewDialog
          open={viewState?.entity === 'zeiterfassung'}
          onClose={() => setViewState(null)}
          record={viewState?.record}
          onEdit={(r: any) => { setViewState(null); setDialogState({ entity: 'zeiterfassung', record: r }); }}
          leistungenList={(data as any).leistungen ?? []}
        />
      )}
      {viewState?.entity === 'angebote' && (
        <AngeboteViewDialog
          open={viewState?.entity === 'angebote'}
          onClose={() => setViewState(null)}
          record={viewState?.record}
          onEdit={(r: any) => { setViewState(null); setDialogState({ entity: 'angebote', record: r }); }}
          kundenList={(data as any).kunden ?? []}
          leistungenList={(data as any).leistungen ?? []}
        />
      )}
      {viewState?.entity === 'rechnungen' && (
        <RechnungenViewDialog
          open={viewState?.entity === 'rechnungen'}
          onClose={() => setViewState(null)}
          record={viewState?.record}
          onEdit={(r: any) => { setViewState(null); setDialogState({ entity: 'rechnungen', record: r }); }}
          angeboteList={(data as any).angebote ?? []}
          kundenList={(data as any).kunden ?? []}
          leistungenList={(data as any).leistungen ?? []}
          zeiterfassungList={(data as any).zeiterfassung ?? []}
        />
      )}

      <BulkEditDialog
        open={!!bulkEditOpen}
        onClose={() => setBulkEditOpen(null)}
        onApply={handleBulkEdit}
        fields={bulkEditOpen ? getFieldMeta(bulkEditOpen) : []}
        selectedCount={bulkEditOpen ? selectedIds[bulkEditOpen].size : 0}
        loading={bulkLoading}
        lookupLists={bulkEditOpen ? getLookupLists(bulkEditOpen) : {}}
      />

      <ConfirmDialog
        open={!!deleteTargets}
        onClose={() => setDeleteTargets(null)}
        onConfirm={handleBulkDelete}
        title="Ausgewählte löschen"
        description={`Sollen ${deleteTargets?.ids.length ?? 0} Einträge wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden.`}
      />
    </PageShell>
  );
}