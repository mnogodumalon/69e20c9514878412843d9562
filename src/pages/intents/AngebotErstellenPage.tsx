import { useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { useDashboardData } from '@/hooks/useDashboardData';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import type { Kunden, Leistungen } from '@/types/app';
import { KundenDialog } from '@/components/dialogs/KundenDialog';
import { LeistungenDialog } from '@/components/dialogs/LeistungenDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  IconPlus,
  IconTrash,
  IconUser,
  IconTools,
  IconFileText,
  IconCheck,
  IconLoader2,
  IconSearch,
  IconArrowRight,
  IconArrowLeft,
  IconExternalLink,
} from '@tabler/icons-react';

// ── Types ──────────────────────────────────────────────────────────────────────

interface SelectedPosition {
  leistung: Leistungen;
  menge: number;
}

interface AngebotConfig {
  angebotsnummer: string;
  angebotsdatum: string;
  gueltig_bis: string;
  betreff: string;
  einleitung: string;
  angebot_notizen: string;
  angebot_status: string;
}

// ── Constants ──────────────────────────────────────────────────────────────────

const STEPS = [
  { label: 'Kunde' },
  { label: 'Leistungen' },
  { label: 'Details' },
  { label: 'Zusammenfassung' },
];

const STATUS_OPTIONS = LOOKUP_OPTIONS['angebote']?.['angebot_status'] ?? [];

const TODAY = '2026-04-17';

// ── Helper ─────────────────────────────────────────────────────────────────────

function formatEuro(value: number): string {
  return value.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
}

// ── Main Component ─────────────────────────────────────────────────────────────

export default function AngebotErstellenPage() {
  const [searchParams] = useSearchParams();

  // Read initial step from URL (1-indexed → 0-indexed internally)
  const urlStepParam = parseInt(searchParams.get('step') ?? '1', 10);
  const initialStep = Number.isFinite(urlStepParam) && urlStepParam >= 1 && urlStepParam <= 4
    ? urlStepParam
    : 1;

  const [currentStep, setCurrentStep] = useState(initialStep);

  // Data
  const { kunden, leistungen, loading, error, fetchAll } = useDashboardData();

  // Step 1: Kunde
  const [selectedKunde, setSelectedKunde] = useState<Kunden | null>(null);
  const [kundenDialogOpen, setKundenDialogOpen] = useState(false);

  // Step 2: Leistungen
  const [positionen, setPositionen] = useState<SelectedPosition[]>([]);
  const [leistungSearch, setLeistungSearch] = useState('');
  const [leistungenDialogOpen, setLeistungenDialogOpen] = useState(false);

  // Step 3: Konfiguration
  const [config, setConfig] = useState<AngebotConfig>({
    angebotsnummer: '',
    angebotsdatum: TODAY,
    gueltig_bis: '',
    betreff: '',
    einleitung: '',
    angebot_notizen: '',
    angebot_status: 'entwurf',
  });

  // Step 4: Speichern
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedAngebotsnummer, setSavedAngebotsnummer] = useState<string | null>(null);

  // ── Computed values ──────────────────────────────────────────────────────────

  const nettobetrag = positionen.reduce(
    (sum, p) => sum + (p.menge * (p.leistung.fields.preis ?? 0)),
    0
  );
  const mwstBetrag = nettobetrag * 0.19;
  const bruttobetrag = nettobetrag + mwstBetrag;

  // ── Handlers ─────────────────────────────────────────────────────────────────

  const handleKundeSelect = useCallback((id: string) => {
    const kunde = kunden.find(k => k.record_id === id) ?? null;
    setSelectedKunde(kunde);
    setCurrentStep(2);
  }, [kunden]);

  const handleKundeCreated = useCallback(async (fields: Kunden['fields']) => {
    await LivingAppsService.createKundenEntry(fields);
    await fetchAll();
  }, [fetchAll]);

  const handleAddPosition = useCallback((leistung: Leistungen) => {
    setPositionen(prev => {
      if (prev.some(p => p.leistung.record_id === leistung.record_id)) return prev;
      return [...prev, { leistung, menge: 1 }];
    });
  }, []);

  const handleRemovePosition = useCallback((leistungId: string) => {
    setPositionen(prev => prev.filter(p => p.leistung.record_id !== leistungId));
  }, []);

  const handleMengeChange = useCallback((leistungId: string, menge: number) => {
    setPositionen(prev =>
      prev.map(p =>
        p.leistung.record_id === leistungId
          ? { ...p, menge: Math.max(0.01, menge) }
          : p
      )
    );
  }, []);

  const handleLeistungCreated = useCallback(async (fields: Leistungen['fields']) => {
    await LivingAppsService.createLeistungenEntry(fields);
    await fetchAll();
  }, [fetchAll]);

  const handleConfigChange = useCallback(<K extends keyof AngebotConfig>(
    key: K,
    value: AngebotConfig[K]
  ) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  }, []);

  const handleSave = useCallback(async () => {
    if (!selectedKunde) return;
    setSaving(true);
    setSaveError(null);

    try {
      const kundeUrl = createRecordUrl(APP_IDS.KUNDEN, selectedKunde.record_id);
      const sharedFields = {
        angebotsnummer: config.angebotsnummer,
        angebotsdatum: config.angebotsdatum,
        gueltig_bis: config.gueltig_bis,
        kunde_ref: kundeUrl,
        betreff: config.betreff,
        einleitung: config.einleitung,
        nettobetrag,
        mwst_betrag: mwstBetrag,
        bruttobetrag,
        angebot_status: config.angebot_status,
        angebot_notizen: config.angebot_notizen,
      };

      await Promise.all(
        positionen.map(pos => {
          const leistungUrl = createRecordUrl(APP_IDS.LEISTUNGEN, pos.leistung.record_id);
          const gesamtpreis = pos.menge * (pos.leistung.fields.preis ?? 0);
          return LivingAppsService.createAngeboteEntry({
            ...sharedFields,
            leistungen_ref: leistungUrl,
            menge: pos.menge,
            einzelpreis: pos.leistung.fields.preis ?? 0,
            gesamtpreis_pos: gesamtpreis,
          });
        })
      );

      setSavedAngebotsnummer(config.angebotsnummer);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unbekannter Fehler beim Speichern.');
    } finally {
      setSaving(false);
    }
  }, [selectedKunde, config, positionen, nettobetrag, mwstBetrag, bruttobetrag]);

  // ── Validation ────────────────────────────────────────────────────────────────

  const step3Valid =
    config.angebotsnummer.trim() !== '' &&
    config.angebotsdatum !== '' &&
    config.gueltig_bis !== '' &&
    config.betreff.trim() !== '';

  // ── Filtered leistungen for step 2 ───────────────────────────────────────────

  const filteredLeistungen = leistungen.filter(l => {
    if (!leistungSearch) return true;
    const q = leistungSearch.toLowerCase();
    return (
      (l.fields.bezeichnung ?? '').toLowerCase().includes(q) ||
      (l.fields.beschreibung ?? '').toLowerCase().includes(q)
    );
  });

  // ── Render: success state ─────────────────────────────────────────────────────

  if (savedAngebotsnummer !== null) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <a
            href="#/"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-2"
          >
            <IconArrowLeft size={14} className="shrink-0" />
            Zurück zum Dashboard
          </a>
          <h1 className="text-2xl font-bold tracking-tight">Angebot erstellen</h1>
        </div>
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
            <IconCheck size={32} className="text-green-600" stroke={2.5} />
          </div>
          <div className="text-center">
            <h2 className="text-xl font-bold text-foreground">Angebot erstellt!</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Angebot <span className="font-semibold text-foreground">{savedAngebotsnummer}</span> wurde erfolgreich gespeichert.
            </p>
          </div>
          <div className="flex gap-3 mt-2 flex-wrap justify-center">
            <Button
              variant="outline"
              onClick={() => {
                setCurrentStep(1);
                setSelectedKunde(null);
                setPositionen([]);
                setConfig({
                  angebotsnummer: '',
                  angebotsdatum: TODAY,
                  gueltig_bis: '',
                  betreff: '',
                  einleitung: '',
                  angebot_notizen: '',
                  angebot_status: 'entwurf',
                });
                setSavedAngebotsnummer(null);
              }}
            >
              Neues Angebot erstellen
            </Button>
            <Button asChild>
              <a href="#/angebote">
                <IconExternalLink size={16} className="mr-2" />
                Zum Angebot
              </a>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ── Render: wizard ────────────────────────────────────────────────────────────

  return (
    <IntentWizardShell
      title="Angebot erstellen"
      subtitle="Erstelle ein neues Angebot in vier Schritten."
      steps={STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* ── Step 1: Kunde auswählen ──────────────────────────────────────────── */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Kunde auswählen</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Wähle einen bestehenden Kunden aus oder lege einen neuen an.
            </p>
          </div>

          <EntitySelectStep
            items={kunden.map(k => ({
              id: k.record_id,
              title: [k.fields.vorname, k.fields.nachname].filter(Boolean).join(' ') || '(kein Name)',
              subtitle: k.fields.firma ?? k.fields.ort ?? undefined,
              stats: k.fields.email
                ? [{ label: 'E-Mail', value: k.fields.email }]
                : undefined,
              icon: <IconUser size={18} className="text-primary" />,
            }))}
            onSelect={handleKundeSelect}
            searchPlaceholder="Kunden suchen..."
            emptyText="Keine Kunden gefunden. Lege jetzt einen neuen an."
            emptyIcon={<IconUser size={32} />}
            createLabel="Neuen Kunden anlegen"
            onCreateNew={() => setKundenDialogOpen(true)}
            createDialog={
              <KundenDialog
                open={kundenDialogOpen}
                onClose={() => setKundenDialogOpen(false)}
                onSubmit={async (fields) => {
                  await handleKundeCreated(fields);
                  setKundenDialogOpen(false);
                }}
                defaultValues={undefined}
                enablePhotoScan={false}
                enablePhotoLocation={false}
              />
            }
          />
        </div>
      )}

      {/* ── Step 2: Leistungen auswählen ─────────────────────────────────────── */}
      {currentStep === 2 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Leistungen auswählen</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Füge eine oder mehrere Leistungen hinzu und lege die Menge fest.
            </p>
          </div>

          {/* Running total */}
          {positionen.length > 0 && (
            <div className="rounded-xl border bg-primary/5 p-4 flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">Nettobetrag (gesamt)</span>
              <span className="text-xl font-bold text-primary">{formatEuro(nettobetrag)}</span>
            </div>
          )}

          {/* Selected positions */}
          {positionen.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Ausgewählte Positionen
              </p>
              {positionen.map(pos => (
                <div
                  key={pos.leistung.record_id}
                  className="flex items-center gap-3 p-3 rounded-xl border bg-card overflow-hidden"
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{pos.leistung.fields.bezeichnung ?? '–'}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatEuro(pos.leistung.fields.preis ?? 0)} /{' '}
                      {typeof pos.leistung.fields.einheit === 'object' && pos.leistung.fields.einheit !== null
                        ? (pos.leistung.fields.einheit as { label: string }).label
                        : (pos.leistung.fields.einheit ?? '–')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Input
                      type="number"
                      min={0.01}
                      step={0.01}
                      value={pos.menge}
                      onChange={e => handleMengeChange(pos.leistung.record_id, parseFloat(e.target.value) || 1)}
                      className="w-20 text-right"
                    />
                    <span className="text-xs text-muted-foreground w-14 text-right font-medium">
                      {formatEuro(pos.menge * (pos.leistung.fields.preis ?? 0))}
                    </span>
                    <button
                      onClick={() => handleRemovePosition(pos.leistung.record_id)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      aria-label="Position entfernen"
                    >
                      <IconTrash size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Leistungen catalog */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Leistungskatalog
            </p>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <IconSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Leistungen suchen..."
                  value={leistungSearch}
                  onChange={e => setLeistungSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Button variant="outline" onClick={() => setLeistungenDialogOpen(true)} className="shrink-0 gap-1.5">
                <IconPlus size={15} />
                Neue Leistung
              </Button>
            </div>

            <LeistungenDialog
              open={leistungenDialogOpen}
              onClose={() => setLeistungenDialogOpen(false)}
              onSubmit={async (fields) => {
                await handleLeistungCreated(fields);
                setLeistungenDialogOpen(false);
              }}
              defaultValues={undefined}
              enablePhotoScan={false}
              enablePhotoLocation={false}
            />

            {filteredLeistungen.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground">
                <IconTools size={32} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">Keine Leistungen gefunden.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredLeistungen.map(l => {
                  const isAdded = positionen.some(p => p.leistung.record_id === l.record_id);
                  const einheitLabel =
                    typeof l.fields.einheit === 'object' && l.fields.einheit !== null
                      ? (l.fields.einheit as { label: string }).label
                      : (l.fields.einheit ?? '–');
                  return (
                    <div
                      key={l.record_id}
                      className={`flex items-center gap-3 p-3 rounded-xl border bg-card overflow-hidden transition-colors ${
                        isAdded ? 'border-primary/40 bg-primary/5' : ''
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{l.fields.bezeichnung ?? '–'}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {formatEuro(l.fields.preis ?? 0)} / {einheitLabel}
                          {l.fields.beschreibung ? ` · ${l.fields.beschreibung}` : ''}
                        </p>
                      </div>
                      <Button
                        variant={isAdded ? 'secondary' : 'outline'}
                        size="sm"
                        onClick={() => {
                          if (isAdded) {
                            handleRemovePosition(l.record_id);
                          } else {
                            handleAddPosition(l);
                          }
                        }}
                        className="shrink-0 gap-1.5"
                      >
                        {isAdded ? (
                          <>
                            <IconCheck size={14} />
                            Hinzugefügt
                          </>
                        ) : (
                          <>
                            <IconPlus size={14} />
                            Hinzufügen
                          </>
                        )}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Navigation */}
          <div className="flex justify-between pt-2">
            <Button variant="outline" onClick={() => setCurrentStep(1)}>
              <IconArrowLeft size={16} className="mr-2" />
              Zurück
            </Button>
            <Button
              onClick={() => setCurrentStep(3)}
              disabled={positionen.length === 0}
            >
              Weiter
              <IconArrowRight size={16} className="ml-2" />
            </Button>
          </div>
        </div>
      )}

      {/* ── Step 3: Angebot konfigurieren ────────────────────────────────────── */}
      {currentStep === 3 && (
        <div className="space-y-6">
          <div>
            <h2 className="text-lg font-semibold">Angebot konfigurieren</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Fülle die Angebotsdetails aus. Pflichtfelder sind markiert.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Angebotsnummer */}
            <div className="space-y-1.5">
              <Label htmlFor="angebotsnummer">
                Angebotsnummer <span className="text-destructive">*</span>
              </Label>
              <Input
                id="angebotsnummer"
                value={config.angebotsnummer}
                onChange={e => handleConfigChange('angebotsnummer', e.target.value)}
                placeholder="z.B. ANG-2026-001"
              />
            </div>

            {/* Status */}
            <div className="space-y-1.5">
              <Label htmlFor="angebot_status">Status</Label>
              <Select
                value={config.angebot_status}
                onValueChange={val => handleConfigChange('angebot_status', val)}
              >
                <SelectTrigger id="angebot_status">
                  <SelectValue placeholder="Status wählen" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map(opt => (
                    <SelectItem key={opt.key} value={opt.key}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Angebotsdatum */}
            <div className="space-y-1.5">
              <Label htmlFor="angebotsdatum">
                Angebotsdatum <span className="text-destructive">*</span>
              </Label>
              <Input
                id="angebotsdatum"
                type="date"
                value={config.angebotsdatum}
                onChange={e => handleConfigChange('angebotsdatum', e.target.value)}
              />
            </div>

            {/* Gültig bis */}
            <div className="space-y-1.5">
              <Label htmlFor="gueltig_bis">
                Gültig bis <span className="text-destructive">*</span>
              </Label>
              <Input
                id="gueltig_bis"
                type="date"
                value={config.gueltig_bis}
                onChange={e => handleConfigChange('gueltig_bis', e.target.value)}
              />
            </div>

            {/* Betreff */}
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="betreff">
                Betreff <span className="text-destructive">*</span>
              </Label>
              <Input
                id="betreff"
                value={config.betreff}
                onChange={e => handleConfigChange('betreff', e.target.value)}
                placeholder="Kurzbezeichnung des Angebots"
              />
            </div>

            {/* Einleitung */}
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="einleitung">Einleitung</Label>
              <Textarea
                id="einleitung"
                value={config.einleitung}
                onChange={e => handleConfigChange('einleitung', e.target.value)}
                placeholder="Einleitungstext für das Angebot..."
                rows={3}
              />
            </div>

            {/* Notizen */}
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="angebot_notizen">Notizen</Label>
              <Textarea
                id="angebot_notizen"
                value={config.angebot_notizen}
                onChange={e => handleConfigChange('angebot_notizen', e.target.value)}
                placeholder="Interne Notizen zum Angebot..."
                rows={3}
              />
            </div>
          </div>

          {/* Summary panel */}
          <div className="rounded-xl border bg-muted/30 p-4 space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Zusammenfassung
            </p>
            {selectedKunde && (
              <div className="flex items-center gap-2 text-sm">
                <IconUser size={15} className="text-muted-foreground shrink-0" />
                <span className="font-medium">
                  {[selectedKunde.fields.vorname, selectedKunde.fields.nachname].filter(Boolean).join(' ')}
                </span>
                {selectedKunde.fields.firma && (
                  <span className="text-muted-foreground">· {selectedKunde.fields.firma}</span>
                )}
              </div>
            )}
            <div className="flex items-center gap-2 text-sm">
              <IconTools size={15} className="text-muted-foreground shrink-0" />
              <span>{positionen.length} Position(en)</span>
              <span className="ml-auto font-semibold">{formatEuro(nettobetrag)}</span>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex justify-between pt-2">
            <Button variant="outline" onClick={() => setCurrentStep(2)}>
              <IconArrowLeft size={16} className="mr-2" />
              Zurück
            </Button>
            <Button onClick={() => setCurrentStep(4)} disabled={!step3Valid}>
              Weiter
              <IconArrowRight size={16} className="ml-2" />
            </Button>
          </div>
        </div>
      )}

      {/* ── Step 4: Zusammenfassung & Speichern ──────────────────────────────── */}
      {currentStep === 4 && (
        <div className="space-y-6">
          <div>
            <h2 className="text-lg font-semibold">Zusammenfassung & Speichern</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Überprüfe alle Angaben und erstelle das Angebot.
            </p>
          </div>

          {/* Kunde */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="px-4 py-3 border-b bg-muted/30">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Kunde</p>
            </div>
            <div className="p-4 space-y-1">
              {selectedKunde && (
                <>
                  <p className="font-semibold text-sm">
                    {[selectedKunde.fields.vorname, selectedKunde.fields.nachname].filter(Boolean).join(' ') || '–'}
                  </p>
                  {selectedKunde.fields.firma && (
                    <p className="text-sm text-muted-foreground">{selectedKunde.fields.firma}</p>
                  )}
                  {selectedKunde.fields.email && (
                    <p className="text-sm text-muted-foreground">{selectedKunde.fields.email}</p>
                  )}
                  {selectedKunde.fields.ort && (
                    <p className="text-sm text-muted-foreground">{selectedKunde.fields.ort}</p>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Angebotsdaten */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="px-4 py-3 border-b bg-muted/30">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Angebotsdetails</p>
            </div>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-muted-foreground">Angebotsnummer</p>
                <p className="text-sm font-medium">{config.angebotsnummer || '–'}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Status</p>
                <p className="text-sm font-medium">
                  {STATUS_OPTIONS.find(o => o.key === config.angebot_status)?.label ?? config.angebot_status}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Angebotsdatum</p>
                <p className="text-sm font-medium">{config.angebotsdatum || '–'}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Gültig bis</p>
                <p className="text-sm font-medium">{config.gueltig_bis || '–'}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-muted-foreground">Betreff</p>
                <p className="text-sm font-medium">{config.betreff || '–'}</p>
              </div>
              {config.einleitung && (
                <div className="sm:col-span-2">
                  <p className="text-xs text-muted-foreground">Einleitung</p>
                  <p className="text-sm">{config.einleitung}</p>
                </div>
              )}
              {config.angebot_notizen && (
                <div className="sm:col-span-2">
                  <p className="text-xs text-muted-foreground">Notizen</p>
                  <p className="text-sm">{config.angebot_notizen}</p>
                </div>
              )}
            </div>
          </div>

          {/* Positionen */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="px-4 py-3 border-b bg-muted/30">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Positionen ({positionen.length})
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-xs text-muted-foreground">
                    <th className="text-left px-4 py-2 font-medium">Bezeichnung</th>
                    <th className="text-right px-4 py-2 font-medium">Menge</th>
                    <th className="text-right px-4 py-2 font-medium">Einzelpreis</th>
                    <th className="text-right px-4 py-2 font-medium">Gesamt</th>
                  </tr>
                </thead>
                <tbody>
                  {positionen.map(pos => {
                    const einheitLabel =
                      typeof pos.leistung.fields.einheit === 'object' && pos.leistung.fields.einheit !== null
                        ? (pos.leistung.fields.einheit as { label: string }).label
                        : (pos.leistung.fields.einheit ?? '');
                    return (
                      <tr key={pos.leistung.record_id} className="border-b last:border-0">
                        <td className="px-4 py-2">
                          <p className="font-medium truncate max-w-[200px]">
                            {pos.leistung.fields.bezeichnung ?? '–'}
                          </p>
                          {einheitLabel && (
                            <p className="text-xs text-muted-foreground">{einheitLabel}</p>
                          )}
                        </td>
                        <td className="px-4 py-2 text-right">{pos.menge}</td>
                        <td className="px-4 py-2 text-right">{formatEuro(pos.leistung.fields.preis ?? 0)}</td>
                        <td className="px-4 py-2 text-right font-medium">
                          {formatEuro(pos.menge * (pos.leistung.fields.preis ?? 0))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {/* Totals */}
            <div className="border-t px-4 py-3 space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Nettobetrag</span>
                <span className="font-medium">{formatEuro(nettobetrag)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">MwSt. (19%)</span>
                <span className="font-medium">{formatEuro(mwstBetrag)}</span>
              </div>
              <div className="flex justify-between text-base font-bold border-t pt-1.5 mt-1">
                <span>Bruttobetrag</span>
                <span>{formatEuro(bruttobetrag)}</span>
              </div>
            </div>
          </div>

          {/* Error */}
          {saveError && (
            <div className="rounded-xl bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
              {saveError}
            </div>
          )}

          {/* Navigation */}
          <div className="flex justify-between pt-2">
            <Button variant="outline" onClick={() => setCurrentStep(3)} disabled={saving}>
              <IconArrowLeft size={16} className="mr-2" />
              Zurück
            </Button>
            <Button onClick={handleSave} disabled={saving} className="gap-2">
              {saving ? (
                <>
                  <IconLoader2 size={16} className="animate-spin" />
                  Wird gespeichert...
                </>
              ) : (
                <>
                  <IconFileText size={16} />
                  Angebot erstellen
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
