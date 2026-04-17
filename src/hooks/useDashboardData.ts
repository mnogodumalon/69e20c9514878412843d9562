import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Kunden, Leistungen, Zeiterfassung, Angebote, Rechnungen } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [kunden, setKunden] = useState<Kunden[]>([]);
  const [leistungen, setLeistungen] = useState<Leistungen[]>([]);
  const [zeiterfassung, setZeiterfassung] = useState<Zeiterfassung[]>([]);
  const [angebote, setAngebote] = useState<Angebote[]>([]);
  const [rechnungen, setRechnungen] = useState<Rechnungen[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [kundenData, leistungenData, zeiterfassungData, angeboteData, rechnungenData] = await Promise.all([
        LivingAppsService.getKunden(),
        LivingAppsService.getLeistungen(),
        LivingAppsService.getZeiterfassung(),
        LivingAppsService.getAngebote(),
        LivingAppsService.getRechnungen(),
      ]);
      setKunden(kundenData);
      setLeistungen(leistungenData);
      setZeiterfassung(zeiterfassungData);
      setAngebote(angeboteData);
      setRechnungen(rechnungenData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [kundenData, leistungenData, zeiterfassungData, angeboteData, rechnungenData] = await Promise.all([
          LivingAppsService.getKunden(),
          LivingAppsService.getLeistungen(),
          LivingAppsService.getZeiterfassung(),
          LivingAppsService.getAngebote(),
          LivingAppsService.getRechnungen(),
        ]);
        setKunden(kundenData);
        setLeistungen(leistungenData);
        setZeiterfassung(zeiterfassungData);
        setAngebote(angeboteData);
        setRechnungen(rechnungenData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const kundenMap = useMemo(() => {
    const m = new Map<string, Kunden>();
    kunden.forEach(r => m.set(r.record_id, r));
    return m;
  }, [kunden]);

  const leistungenMap = useMemo(() => {
    const m = new Map<string, Leistungen>();
    leistungen.forEach(r => m.set(r.record_id, r));
    return m;
  }, [leistungen]);

  const zeiterfassungMap = useMemo(() => {
    const m = new Map<string, Zeiterfassung>();
    zeiterfassung.forEach(r => m.set(r.record_id, r));
    return m;
  }, [zeiterfassung]);

  const angeboteMap = useMemo(() => {
    const m = new Map<string, Angebote>();
    angebote.forEach(r => m.set(r.record_id, r));
    return m;
  }, [angebote]);

  return { kunden, setKunden, leistungen, setLeistungen, zeiterfassung, setZeiterfassung, angebote, setAngebote, rechnungen, setRechnungen, loading, error, fetchAll, kundenMap, leistungenMap, zeiterfassungMap, angeboteMap };
}