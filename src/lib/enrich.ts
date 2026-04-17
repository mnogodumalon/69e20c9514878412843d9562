import type { EnrichedAngebote, EnrichedRechnungen, EnrichedZeiterfassung } from '@/types/enriched';
import type { Angebote, Kunden, Leistungen, Rechnungen, Zeiterfassung } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface ZeiterfassungMaps {
  leistungenMap: Map<string, Leistungen>;
}

export function enrichZeiterfassung(
  zeiterfassung: Zeiterfassung[],
  maps: ZeiterfassungMaps
): EnrichedZeiterfassung[] {
  return zeiterfassung.map(r => ({
    ...r,
    leistung_refName: resolveDisplay(r.fields.leistung_ref, maps.leistungenMap, 'bezeichnung'),
  }));
}

interface AngeboteMaps {
  kundenMap: Map<string, Kunden>;
  leistungenMap: Map<string, Leistungen>;
}

export function enrichAngebote(
  angebote: Angebote[],
  maps: AngeboteMaps
): EnrichedAngebote[] {
  return angebote.map(r => ({
    ...r,
    kunde_refName: resolveDisplay(r.fields.kunde_ref, maps.kundenMap, 'vorname', 'nachname'),
    leistungen_refName: resolveDisplay(r.fields.leistungen_ref, maps.leistungenMap, 'bezeichnung'),
  }));
}

interface RechnungenMaps {
  angeboteMap: Map<string, Angebote>;
  kundenMap: Map<string, Kunden>;
  leistungenMap: Map<string, Leistungen>;
  zeiterfassungMap: Map<string, Zeiterfassung>;
}

export function enrichRechnungen(
  rechnungen: Rechnungen[],
  maps: RechnungenMaps
): EnrichedRechnungen[] {
  return rechnungen.map(r => ({
    ...r,
    angebot_refName: resolveDisplay(r.fields.angebot_ref, maps.angeboteMap, 'angebotsnummer'),
    kunde_refName: resolveDisplay(r.fields.kunde_ref, maps.kundenMap, 'vorname', 'nachname'),
    leistung_rech_refName: resolveDisplay(r.fields.leistung_rech_ref, maps.leistungenMap, 'bezeichnung'),
    zeiterfassung_refName: resolveDisplay(r.fields.zeiterfassung_ref, maps.zeiterfassungMap, 'mitarbeiter_vorname'),
  }));
}
