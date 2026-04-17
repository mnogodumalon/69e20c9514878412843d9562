import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Kunden, Zeiterfassung, Angebote } from '@/types/app';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { useDashboardData } from '@/hooks/useDashboardData';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { StatusBadge } from '@/components/StatusBadge';
import { KundenDialog } from '@/components/dialogs/KundenDialog';
import { ZeiterfassungDialog } from '@/components/dialogs/ZeiterfassungDialog';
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
import { Checkbox } from '@/components/ui/checkbox';
import {
  IconUser,
  IconFileInvoice,
  IconClock,
  IconCircleCheck,
  IconPlus,
  IconArrowRight,
  IconArrowLeft,
  IconLoader2,
  IconAlertCircle,
} from '@tabler/icons-react';

const STEPS = [
  { label: 'Kunde' },
  { label: 'Angebot' },
  { label: 'Zeiterfassung' },
  { label: 'Rechnungsdaten' },
];

const zahlungsstatusOptions = LOOKUP_OPTIONS['rechnungen']?.['zahlungsstatus'] ?? [];

export default function RechnungErstellenPage() {
  const [searchParams] = useSearchParams();

  // Wizard step (1-indexed)
  const initialStep = (() => {
    const p = parseInt(searchParams.get('step') ?? '', 10);
    if (p >= 1 && p <= 4) return p;
    return 1;
  })();
  const [currentStep, setCurrentStep] = useState(initialStep);

  // Data
  const { kunden, leistungen, zeiterfassung, angebote, fetchAll, loading, error } = useDashboardData();

  // Selections
  const [selectedKunde, setSelectedKunde] = useState<Kunden | null>(null);
  const [selectedAngebot, setSelectedAngebot] = useState<Angebote | null>(null);
  const [angebotSkipped, setAngebotSkipped] = useState(false);
  const [selectedZeitIds, setSelectedZeitIds] = useState<Set<string>>(new Set());

  // Dialog states
  const [kundenDialogOpen, setKundenDialogOpen] = useState(false);
  const [zeitDialogOpen, setZeitDialogOpen] = useState(false);

  // Step 4 form fields
  const [rechnungsnummer, setRechnungsnummer] = useState('');
  const [rechnungsdatum, setRechnungsdatum] = useState('2026-04-17');
  const [faelligkeitsdatum, setFaelligkeitsdatum] = useState('');
  const [betreffRechnung, setBetreffRechnung] = useState('');
  const [einleitungRechnung, setEinleitungRechnung] = useState('');
  const [posBeschreibung, setPosBeschreibung] = useState('');
  const [mengeRech, setMengeRech] = useState<string>('');
  const [einzelpreisRech, setEinzelpreisRech] = useState<string>('');
  const [nettobetragRech, setNettobetragRech] = useState<string>('');
  const [zahlungsstatus, setZahlungsstatus] = useState('offen');
  const [bankverbindung, setBankverbindung] = useState('');
  const [notizenRechnung, setNotizenRechnung] = useState('');

  // Submit state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdRechnungId, setCreatedRechnungId] = useState<string | null>(null);

  // Pre-fill from URL param
  useEffect(() => {
    const kundeId = searchParams.get('kundeId');
    if (kundeId && kunden.length > 0 && !selectedKunde) {
      const found = kunden.find(k => k.record_id === kundeId);
      if (found) setSelectedKunde(found);
    }
  }, [searchParams, kunden, selectedKunde]);

  // Derived calculations
  const mengeNum = parseFloat(mengeRech) || 0;
  const einzelpreisNum = parseFloat(einzelpreisRech) || 0;
  const gesamtpreisPos = parseFloat((mengeNum * einzelpreisNum).toFixed(2));
  const nettobetragNum = parseFloat(nettobetragRech) || gesamtpreisPos;
  const mwstBetrag = parseFloat((nettobetragNum * 0.19).toFixed(2));
  const bruttobetrag = parseFloat((nettobetragNum + mwstBetrag).toFixed(2));

  // Auto-update nettobetrag when gesamtpreis changes (only if user hasn't manually set it)
  useEffect(() => {
    if (mengeRech && einzelpreisRech && !nettobetragRech) {
      setNettobetragRech(String(gesamtpreisPos));
    }
  }, [mengeRech, einzelpreisRech, gesamtpreisPos, nettobetragRech]);

  // Selected time entries
  const selectedZeitEntries = useMemo(
    () => zeiterfassung.filter(z => selectedZeitIds.has(z.record_id)),
    [zeiterfassung, selectedZeitIds]
  );
  const totalStunden = useMemo(
    () => selectedZeitEntries.reduce((sum, z) => sum + (z.fields.stunden ?? 0), 0),
    [selectedZeitEntries]
  );
  const totalZeitBetrag = useMemo(
    () => selectedZeitEntries.reduce((sum, z) => sum + (z.fields.stunden ?? 0) * (z.fields.stundensatz ?? 0), 0),
    [selectedZeitEntries]
  );

  // Filtered angebote for selected customer
  const filteredAngebote = useMemo(() => {
    if (!selectedKunde) return angebote;
    return angebote.filter(a => {
      const kundeId = extractRecordId(a.fields.kunde_ref);
      return kundeId === selectedKunde.record_id;
    });
  }, [angebote, selectedKunde]);

  const handleSubmit = async () => {
    if (!selectedKunde) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const firstZeitId = selectedZeitIds.size > 0 ? [...selectedZeitIds][0] : undefined;
      const fields: Record<string, unknown> = {
        rechnungsnummer: rechnungsnummer || undefined,
        rechnungsdatum: rechnungsdatum || undefined,
        faelligkeitsdatum: faelligkeitsdatum || undefined,
        kunde_ref: createRecordUrl(APP_IDS.KUNDEN, selectedKunde.record_id),
        betreff_rechnung: betreffRechnung || undefined,
        einleitung_rechnung: einleitungRechnung || undefined,
        pos_beschreibung_rech: posBeschreibung || undefined,
        menge_rech: mengeNum || undefined,
        einzelpreis_rech: einzelpreisNum || undefined,
        gesamtpreis_pos_rech: gesamtpreisPos || undefined,
        nettobetrag_rech: nettobetragNum || undefined,
        mwst_betrag_rech: mwstBetrag || undefined,
        bruttobetrag_rech: bruttobetrag || undefined,
        zahlungsstatus: zahlungsstatus,
        bankverbindung: bankverbindung || undefined,
        notizen_rechnung: notizenRechnung || undefined,
      };
      if (selectedAngebot) {
        fields.angebot_ref = createRecordUrl(APP_IDS.ANGEBOTE, selectedAngebot.record_id);
      }
      if (firstZeitId) {
        fields.zeiterfassung_ref = createRecordUrl(APP_IDS.ZEITERFASSUNG, firstZeitId);
      }
      const result = await LivingAppsService.createRechnungenEntry(fields as Parameters<typeof LivingAppsService.createRechnungenEntry>[0]);
      const entries = Object.entries(result ?? {});
      const newId = entries.length > 0 ? entries[0][0] : null;
      setCreatedRechnungId(newId);
      await fetchAll();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Fehler beim Erstellen der Rechnung.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleZeit = (id: string) => {
    setSelectedZeitIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const formatCurrency = (val: number) =>
    val.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });

  const formatDate = (d?: string) => {
    if (!d) return '—';
    const date = new Date(d);
    return date.toLocaleDateString('de-DE');
  };

  // --- RENDER HELPERS ---

  const renderStep1 = () => (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-1">Kunden auswählen</h2>
        <p className="text-sm text-muted-foreground">Wähle den Kunden aus, für den du die Rechnung erstellen möchtest.</p>
      </div>
      <EntitySelectStep
        items={kunden.map(k => ({
          id: k.record_id,
          title: [k.fields.vorname, k.fields.nachname].filter(Boolean).join(' ') || '(Kein Name)',
          subtitle: k.fields.firma || k.fields.ort,
          stats: k.fields.email ? [{ label: 'E-Mail', value: k.fields.email }] : [],
          icon: <IconUser size={18} className="text-primary" />,
        }))}
        onSelect={(id) => {
          const found = kunden.find(k => k.record_id === id) ?? null;
          setSelectedKunde(found);
          setSelectedAngebot(null);
          setAngebotSkipped(false);
          setCurrentStep(2);
        }}
        searchPlaceholder="Kunden suchen..."
        emptyIcon={<IconUser size={32} />}
        emptyText="Keine Kunden gefunden. Erstelle zuerst einen neuen Kunden."
        createLabel="Neuen Kunden erstellen"
        onCreateNew={() => setKundenDialogOpen(true)}
        createDialog={
          <KundenDialog
            open={kundenDialogOpen}
            onClose={() => setKundenDialogOpen(false)}
            onSubmit={async (fields) => {
              await LivingAppsService.createKundenEntry(fields);
              await fetchAll();
              setKundenDialogOpen(false);
            }}
            defaultValues={undefined}
            enablePhotoScan={false}
            enablePhotoLocation={false}
          />
        }
      />
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-1">Angebot verknüpfen</h2>
        <p className="text-sm text-muted-foreground">
          Verknüpfe optional ein bestehendes Angebot von{' '}
          <span className="font-medium text-foreground">
            {[selectedKunde?.fields.vorname, selectedKunde?.fields.nachname].filter(Boolean).join(' ')}
          </span>{' '}
          mit dieser Rechnung.
        </p>
      </div>

      <Button
        variant="outline"
        className="w-full"
        onClick={() => {
          setSelectedAngebot(null);
          setAngebotSkipped(true);
          setCurrentStep(3);
        }}
      >
        Kein Angebot verknüpfen — direkt weiter
      </Button>

      {filteredAngebote.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground border rounded-xl">
          <IconFileInvoice size={32} className="mx-auto mb-2 opacity-40" />
          <p className="text-sm">Keine Angebote für diesen Kunden gefunden.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredAngebote.map(a => (
            <button
              key={a.record_id}
              onClick={() => {
                setSelectedAngebot(a);
                setAngebotSkipped(false);
                setCurrentStep(3);
              }}
              className="w-full text-left flex items-start gap-3 p-4 rounded-xl border bg-card hover:bg-accent hover:border-primary/30 transition-colors group overflow-hidden"
            >
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                <IconFileInvoice size={18} className="text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-sm group-hover:text-primary transition-colors truncate">
                    {a.fields.angebotsnummer ?? '—'} {a.fields.betreff ? `· ${a.fields.betreff}` : ''}
                  </span>
                  {a.fields.angebot_status && (
                    <StatusBadge statusKey={a.fields.angebot_status.key} label={a.fields.angebot_status.label} />
                  )}
                </div>
                <div className="flex gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                  {a.fields.angebotsdatum && (
                    <span>Datum: <span className="text-foreground font-medium">{formatDate(a.fields.angebotsdatum)}</span></span>
                  )}
                  {a.fields.bruttobetrag != null && (
                    <span>Brutto: <span className="text-foreground font-medium">{formatCurrency(a.fields.bruttobetrag)}</span></span>
                  )}
                </div>
              </div>
              <IconArrowRight size={16} className="text-muted-foreground shrink-0 group-hover:text-primary transition-colors mt-2" />
            </button>
          ))}
        </div>
      )}

      <div className="pt-2">
        <Button variant="ghost" size="sm" onClick={() => setCurrentStep(1)} className="gap-1.5">
          <IconArrowLeft size={14} /> Zurück
        </Button>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-1">Zeiterfassungseinträge auswählen</h2>
        <p className="text-sm text-muted-foreground">Wähle die Zeiterfassungseinträge aus, die auf der Rechnung erscheinen sollen.</p>
      </div>

      {/* Running totals */}
      {selectedZeitIds.size > 0 && (
        <div className="flex gap-3 flex-wrap p-3 rounded-xl bg-primary/5 border border-primary/20">
          <div className="text-sm">
            <span className="text-muted-foreground">Ausgewählt: </span>
            <span className="font-semibold text-foreground">{selectedZeitIds.size} Einträge</span>
          </div>
          <div className="text-sm">
            <span className="text-muted-foreground">Stunden: </span>
            <span className="font-semibold text-foreground">{totalStunden.toFixed(2)} h</span>
          </div>
          <div className="text-sm">
            <span className="text-muted-foreground">Betrag: </span>
            <span className="font-semibold text-foreground">{formatCurrency(totalZeitBetrag)}</span>
          </div>
        </div>
      )}

      {/* "Neue Zeiterfassung" button + dialog */}
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={() => setZeitDialogOpen(true)} className="gap-1.5">
          <IconPlus size={15} /> Neue Zeiterfassung
        </Button>
        <ZeiterfassungDialog
          open={zeitDialogOpen}
          onClose={() => setZeitDialogOpen(false)}
          onSubmit={async (fields) => {
            await LivingAppsService.createZeiterfassungEntry(fields);
            await fetchAll();
            setZeitDialogOpen(false);
          }}
          defaultValues={undefined}
          leistungenList={leistungen}
          enablePhotoScan={false}
          enablePhotoLocation={false}
        />
      </div>

      {zeiterfassung.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground border rounded-xl">
          <IconClock size={32} className="mx-auto mb-2 opacity-40" />
          <p className="text-sm">Keine Zeiterfassungseinträge gefunden.</p>
        </div>
      ) : (
        <div className="space-y-2 overflow-x-auto">
          {zeiterfassung.map(z => {
            const checked = selectedZeitIds.has(z.record_id);
            const betrag = (z.fields.stunden ?? 0) * (z.fields.stundensatz ?? 0);
            return (
              <label
                key={z.record_id}
                className={`flex items-start gap-3 p-4 rounded-xl border bg-card cursor-pointer transition-colors overflow-hidden ${
                  checked ? 'border-primary/40 bg-primary/5' : 'hover:bg-accent hover:border-primary/20'
                }`}
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={() => toggleZeit(z.record_id)}
                  className="mt-0.5 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-sm truncate">
                      {[z.fields.mitarbeiter_vorname, z.fields.mitarbeiter_nachname].filter(Boolean).join(' ') || '(Unbekannt)'}
                    </span>
                    {z.fields.datum && (
                      <span className="text-xs text-muted-foreground">{formatDate(z.fields.datum)}</span>
                    )}
                  </div>
                  {z.fields.taetigkeit && (
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{z.fields.taetigkeit}</p>
                  )}
                  <div className="flex gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                    {z.fields.stunden != null && (
                      <span>{z.fields.stunden} h</span>
                    )}
                    {z.fields.stundensatz != null && (
                      <span>× {formatCurrency(z.fields.stundensatz)}/h</span>
                    )}
                    {betrag > 0 && (
                      <span className="font-medium text-foreground">= {formatCurrency(betrag)}</span>
                    )}
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <Button variant="ghost" size="sm" onClick={() => setCurrentStep(2)} className="gap-1.5">
          <IconArrowLeft size={14} /> Zurück
        </Button>
        <Button onClick={() => setCurrentStep(4)} className="gap-1.5">
          Weiter <IconArrowRight size={15} />
        </Button>
      </div>
    </div>
  );

  const renderStep4 = () => {
    if (createdRechnungId) {
      return (
        <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-green-100 flex items-center justify-center">
            <IconCircleCheck size={28} className="text-green-600" />
          </div>
          <div>
            <h2 className="text-xl font-bold mb-1">Rechnung erstellt!</h2>
            <p className="text-sm text-muted-foreground max-w-sm">
              Die Rechnung wurde erfolgreich angelegt.
            </p>
          </div>
          <div className="flex gap-3 flex-wrap justify-center">
            <a href={`#/rechnungen`}>
              <Button variant="outline">Alle Rechnungen</Button>
            </a>
            <Button
              onClick={() => {
                setCreatedRechnungId(null);
                setCurrentStep(1);
                setSelectedKunde(null);
                setSelectedAngebot(null);
                setAngebotSkipped(false);
                setSelectedZeitIds(new Set());
                setRechnungsnummer('');
                setRechnungsdatum('2026-04-17');
                setFaelligkeitsdatum('');
                setBetreffRechnung('');
                setEinleitungRechnung('');
                setPosBeschreibung('');
                setMengeRech('');
                setEinzelpreisRech('');
                setNettobetragRech('');
                setZahlungsstatus('offen');
                setBankverbindung('');
                setNotizenRechnung('');
              }}
            >
              Neue Rechnung erstellen
            </Button>
          </div>
        </div>
      );
    }

    const kundeLabel = selectedKunde
      ? [selectedKunde.fields.vorname, selectedKunde.fields.nachname].filter(Boolean).join(' ') ||
        selectedKunde.fields.firma ||
        '—'
      : '—';

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold mb-1">Rechnungsdaten eingeben</h2>
          <p className="text-sm text-muted-foreground">Fülle die Rechnungsdetails aus und speichere die Rechnung.</p>
        </div>

        {/* Summary panel */}
        <div className="rounded-xl border bg-muted/40 p-4 space-y-2">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Zusammenfassung</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Kunde</p>
              <p className="font-medium truncate">{kundeLabel}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Angebot</p>
              <p className="font-medium truncate">
                {selectedAngebot
                  ? (selectedAngebot.fields.angebotsnummer ?? selectedAngebot.fields.betreff ?? 'Verknüpft')
                  : angebotSkipped
                  ? 'Kein Angebot'
                  : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Zeiterfassung</p>
              <p className="font-medium">
                {selectedZeitIds.size > 0
                  ? `${selectedZeitIds.size} Einträge · ${totalStunden.toFixed(2)} h · ${formatCurrency(totalZeitBetrag)}`
                  : 'Keine ausgewählt'}
              </p>
            </div>
          </div>
        </div>

        {/* Form fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="rechnungsnummer">Rechnungsnummer *</Label>
            <Input
              id="rechnungsnummer"
              value={rechnungsnummer}
              onChange={e => setRechnungsnummer(e.target.value)}
              placeholder="z. B. RE-2026-001"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rechnungsdatum">Rechnungsdatum *</Label>
            <Input
              id="rechnungsdatum"
              type="date"
              value={rechnungsdatum}
              onChange={e => setRechnungsdatum(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="faelligkeitsdatum">Fälligkeitsdatum *</Label>
            <Input
              id="faelligkeitsdatum"
              type="date"
              value={faelligkeitsdatum}
              onChange={e => setFaelligkeitsdatum(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="betreff_rechnung">Betreff *</Label>
            <Input
              id="betreff_rechnung"
              value={betreffRechnung}
              onChange={e => setBetreffRechnung(e.target.value)}
              placeholder="Betreff der Rechnung"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="einleitung_rechnung">Einleitung</Label>
            <Textarea
              id="einleitung_rechnung"
              value={einleitungRechnung}
              onChange={e => setEinleitungRechnung(e.target.value)}
              placeholder="Einleitungstext für die Rechnung..."
              rows={3}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="pos_beschreibung_rech">Positionsbeschreibung</Label>
            <Textarea
              id="pos_beschreibung_rech"
              value={posBeschreibung}
              onChange={e => setPosBeschreibung(e.target.value)}
              placeholder="Beschreibung der Leistungsposition..."
              rows={2}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="menge_rech">Menge</Label>
            <Input
              id="menge_rech"
              type="number"
              value={mengeRech}
              onChange={e => setMengeRech(e.target.value)}
              placeholder="0"
              min="0"
              step="0.01"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="einzelpreis_rech">Einzelpreis (€)</Label>
            <Input
              id="einzelpreis_rech"
              type="number"
              value={einzelpreisRech}
              onChange={e => setEinzelpreisRech(e.target.value)}
              placeholder="0.00"
              min="0"
              step="0.01"
            />
          </div>

          {/* Calculated gesamtpreis */}
          {mengeNum > 0 && einzelpreisNum > 0 && (
            <div className="sm:col-span-2">
              <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50 text-sm">
                <span className="text-muted-foreground">Gesamtpreis Position:</span>
                <span className="font-semibold">{formatCurrency(gesamtpreisPos)}</span>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="nettobetrag_rech">Nettobetrag (€)</Label>
            <Input
              id="nettobetrag_rech"
              type="number"
              value={nettobetragRech}
              onChange={e => setNettobetragRech(e.target.value)}
              placeholder="0.00"
              min="0"
              step="0.01"
            />
          </div>

          {/* MwSt and Brutto preview */}
          {nettobetragNum > 0 && (
            <div className="space-y-1 self-end">
              <div className="text-xs text-muted-foreground flex justify-between">
                <span>MwSt. 19 %:</span>
                <span className="font-medium text-foreground">{formatCurrency(mwstBetrag)}</span>
              </div>
              <div className="text-sm font-semibold flex justify-between border-t pt-1">
                <span>Brutto:</span>
                <span>{formatCurrency(bruttobetrag)}</span>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="zahlungsstatus">Zahlungsstatus</Label>
            <Select value={zahlungsstatus} onValueChange={setZahlungsstatus}>
              <SelectTrigger id="zahlungsstatus">
                <SelectValue placeholder="Status wählen..." />
              </SelectTrigger>
              <SelectContent>
                {zahlungsstatusOptions.map(opt => (
                  <SelectItem key={opt.key} value={opt.key}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bankverbindung">Bankverbindung</Label>
            <Input
              id="bankverbindung"
              value={bankverbindung}
              onChange={e => setBankverbindung(e.target.value)}
              placeholder="IBAN / Kontoinhaber..."
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="notizen_rechnung">Notizen</Label>
            <Textarea
              id="notizen_rechnung"
              value={notizenRechnung}
              onChange={e => setNotizenRechnung(e.target.value)}
              placeholder="Interne Notizen zur Rechnung..."
              rows={2}
            />
          </div>
        </div>

        {submitError && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
            <IconAlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <Button variant="ghost" size="sm" onClick={() => setCurrentStep(3)} className="gap-1.5" disabled={submitting}>
            <IconArrowLeft size={14} /> Zurück
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={submitting || !rechnungsnummer || !rechnungsdatum || !faelligkeitsdatum || !betreffRechnung}
            className="gap-1.5"
          >
            {submitting ? (
              <>
                <IconLoader2 size={15} className="animate-spin" /> Wird erstellt...
              </>
            ) : (
              <>
                <IconCircleCheck size={15} /> Rechnung erstellen
              </>
            )}
          </Button>
        </div>
      </div>
    );
  };

  return (
    <IntentWizardShell
      title="Rechnung erstellen"
      subtitle="Erstelle eine neue Rechnung in wenigen Schritten."
      steps={STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {currentStep === 1 && renderStep1()}
      {currentStep === 2 && renderStep2()}
      {currentStep === 3 && renderStep3()}
      {currentStep === 4 && renderStep4()}
    </IntentWizardShell>
  );
}
