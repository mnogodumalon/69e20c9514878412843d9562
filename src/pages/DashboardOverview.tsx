import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichAngebote, enrichRechnungen } from '@/lib/enrich';
import type { EnrichedAngebote, EnrichedRechnungen } from '@/types/enriched';
import type { Rechnungen, Angebote } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate, formatCurrency } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { RechnungenDialog } from '@/components/dialogs/RechnungenDialog';
import { AngeboteDialog } from '@/components/dialogs/AngeboteDialog';
import { AI_PHOTO_SCAN } from '@/config/ai-features';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconReceipt, IconClock,
  IconFileInvoice, IconCurrencyEuro, IconAlertTriangle, IconUsers,
  IconChevronRight, IconFileText,
} from '@tabler/icons-react';

const APPGROUP_ID = '69e20c9514878412843d9562';
const REPAIR_ENDPOINT = '/claude/build/repair';

// Zahlungsstatus-Konfiguration
const ZAHLUNGS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  offen:             { label: 'Offen',             color: 'text-blue-600',   bg: 'bg-blue-50 border-blue-200' },
  teilweise_bezahlt: { label: 'Teilw. bezahlt',    color: 'text-amber-600',  bg: 'bg-amber-50 border-amber-200' },
  bezahlt:           { label: 'Bezahlt',           color: 'text-green-600',  bg: 'bg-green-50 border-green-200' },
  ueberfaellig:      { label: 'Überfällig',        color: 'text-red-600',    bg: 'bg-red-50 border-red-200' },
  storniert:         { label: 'Storniert',         color: 'text-gray-500',   bg: 'bg-gray-50 border-gray-200' },
};

const ANGEBOT_CONFIG: Record<string, { label: string; color: string }> = {
  entwurf:    { label: 'Entwurf',    color: 'text-gray-500' },
  versendet:  { label: 'Versendet',  color: 'text-blue-600' },
  angenommen: { label: 'Angenommen', color: 'text-green-600' },
  abgelehnt:  { label: 'Abgelehnt', color: 'text-red-600' },
  abgelaufen: { label: 'Abgelaufen', color: 'text-orange-600' },
};

export default function DashboardOverview() {
  const {
    kunden, leistungen, zeiterfassung, angebote, rechnungen,
    kundenMap, leistungenMap, zeiterfassungMap, angeboteMap,
    loading, error, fetchAll,
  } = useDashboardData();

  // Dialog state
  const [rechnungDialogOpen, setRechnungDialogOpen] = useState(false);
  const [angebotDialogOpen, setAngebotDialogOpen] = useState(false);
  const [editRechnung, setEditRechnung] = useState<EnrichedRechnungen | null>(null);
  const [editAngebot, setEditAngebot] = useState<EnrichedAngebote | null>(null);
  const [deleteRechnungTarget, setDeleteRechnungTarget] = useState<Rechnungen | null>(null);
  const [deleteAngebotTarget, setDeleteAngebotTarget] = useState<Angebote | null>(null);
  const [activeTab, setActiveTab] = useState<'rechnungen' | 'angebote'>('rechnungen');
  const [statusFilter, setStatusFilter] = useState<string>('alle');

  // Enrichment
  const enrichedAngebote = enrichAngebote(angebote, { kundenMap, leistungenMap });
  const enrichedRechnungen = enrichRechnungen(rechnungen, { angeboteMap, kundenMap, leistungenMap, zeiterfassungMap });

  // KPIs — alle hooks VOR early returns
  const kpis = useMemo(() => {
    const offene = enrichedRechnungen.filter(r => r.fields.zahlungsstatus?.key === 'offen');
    const ueberfaellige = enrichedRechnungen.filter(r => r.fields.zahlungsstatus?.key === 'ueberfaellig');
    const bezahltDiesemMonat = enrichedRechnungen.filter(r => {
      if (r.fields.zahlungsstatus?.key !== 'bezahlt') return false;
      const d = r.fields.zahlungseingang;
      if (!d) return false;
      const now = new Date();
      const paid = new Date(d);
      return paid.getFullYear() === now.getFullYear() && paid.getMonth() === now.getMonth();
    });
    const offenSumme = offene.reduce((s, r) => s + (r.fields.bruttobetrag_rech ?? 0), 0);
    const ueberfaelligSumme = ueberfaellige.reduce((s, r) => s + (r.fields.bruttobetrag_rech ?? 0), 0);
    const einnahmenMonat = bezahltDiesemMonat.reduce((s, r) => s + (r.fields.zahlungsbetrag ?? r.fields.bruttobetrag_rech ?? 0), 0);
    const offeneAngebote = enrichedAngebote.filter(a => ['entwurf', 'versendet'].includes(a.fields.angebot_status?.key ?? ''));
    return { offene, ueberfaellige, offenSumme, ueberfaelligSumme, einnahmenMonat, offeneAngebote, bezahltDiesemMonat };
  }, [enrichedRechnungen, enrichedAngebote]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  // Gefilterte Listen
  const filteredRechnungen = statusFilter === 'alle'
    ? enrichedRechnungen
    : enrichedRechnungen.filter(r => (r.fields.zahlungsstatus?.key ?? 'offen') === statusFilter);

  const filteredAngebote = statusFilter === 'alle'
    ? enrichedAngebote
    : enrichedAngebote.filter(a => (a.fields.angebot_status?.key ?? 'entwurf') === statusFilter);

  const handleDeleteRechnung = async () => {
    if (!deleteRechnungTarget) return;
    await LivingAppsService.deleteRechnungenEntry(deleteRechnungTarget.record_id);
    setDeleteRechnungTarget(null);
    fetchAll();
  };

  const handleDeleteAngebot = async () => {
    if (!deleteAngebotTarget) return;
    await LivingAppsService.deleteAngeboteEntry(deleteAngebotTarget.record_id);
    setDeleteAngebotTarget(null);
    fetchAll();
  };

  return (
    <div className="space-y-6">
      {/* Workflow-Schnellzugriff */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a href="#/intents/angebot-erstellen" className="flex items-center gap-4 bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow no-underline">
          <div className="flex-shrink-0 p-2 bg-primary/10 rounded-lg">
            <IconFileText size={22} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-foreground truncate">Angebot erstellen</p>
            <p className="text-sm text-muted-foreground truncate">Kunde wählen, Leistungen hinzufügen und Angebot speichern</p>
          </div>
          <IconChevronRight size={18} className="flex-shrink-0 text-muted-foreground" />
        </a>
        <a href="#/intents/rechnung-erstellen" className="flex items-center gap-4 bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow no-underline">
          <div className="flex-shrink-0 p-2 bg-primary/10 rounded-lg">
            <IconReceipt size={22} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-foreground truncate">Rechnung erstellen</p>
            <p className="text-sm text-muted-foreground truncate">Angebot und Zeiterfassung verknüpfen und Rechnung ausstellen</p>
          </div>
          <IconChevronRight size={18} className="flex-shrink-0 text-muted-foreground" />
        </a>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Übersicht</h1>
          <p className="text-sm text-muted-foreground">{kunden.length} Kunden · {rechnungen.length} Rechnungen · {angebote.length} Angebote</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button size="sm" variant="outline" onClick={() => { setEditAngebot(null); setAngebotDialogOpen(true); }}>
            <IconPlus size={16} className="shrink-0 mr-1" />Angebot
          </Button>
          <Button size="sm" onClick={() => { setEditRechnung(null); setRechnungDialogOpen(true); }}>
            <IconPlus size={16} className="shrink-0 mr-1" />Rechnung
          </Button>
        </div>
      </div>

      {/* KPI-Karten */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Offen"
          value={formatCurrency(kpis.offenSumme)}
          description={`${kpis.offene.length} Rechnung${kpis.offene.length !== 1 ? 'en' : ''}`}
          icon={<IconCurrencyEuro size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Überfällig"
          value={formatCurrency(kpis.ueberfaelligSumme)}
          description={`${kpis.ueberfaellige.length} Rechnung${kpis.ueberfaellige.length !== 1 ? 'en' : ''}`}
          icon={<IconAlertTriangle size={18} className="text-red-500" />}
        />
        <StatCard
          title="Einnahmen (Monat)"
          value={formatCurrency(kpis.einnahmenMonat)}
          description={`${kpis.bezahltDiesemMonat.length} bezahlt`}
          icon={<IconReceipt size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Offene Angebote"
          value={String(kpis.offeneAngebote.length)}
          description={`von ${angebote.length} gesamt`}
          icon={<IconFileInvoice size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Tab-Leiste */}
      <div className="flex gap-1 border-b border-border">
        <button
          onClick={() => { setActiveTab('rechnungen'); setStatusFilter('alle'); }}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === 'rechnungen' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
        >
          <IconReceipt size={14} className="inline mr-1.5 shrink-0" />Rechnungen
        </button>
        <button
          onClick={() => { setActiveTab('angebote'); setStatusFilter('alle'); }}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === 'angebote' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
        >
          <IconFileInvoice size={14} className="inline mr-1.5 shrink-0" />Angebote
        </button>
      </div>

      {/* Statusfilter */}
      <div className="flex gap-2 flex-wrap">
        {activeTab === 'rechnungen' ? (
          <>
            {['alle', 'offen', 'ueberfaellig', 'teilweise_bezahlt', 'bezahlt', 'storniert'].map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                  statusFilter === s
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-muted-foreground border-border hover:border-primary/50'
                }`}
              >
                {s === 'alle' ? 'Alle' : (ZAHLUNGS_CONFIG[s]?.label ?? s)}
                {s !== 'alle' && (
                  <span className="ml-1.5 opacity-70">
                    {enrichedRechnungen.filter(r => (r.fields.zahlungsstatus?.key ?? 'offen') === s).length}
                  </span>
                )}
              </button>
            ))}
          </>
        ) : (
          <>
            {['alle', 'entwurf', 'versendet', 'angenommen', 'abgelehnt', 'abgelaufen'].map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                  statusFilter === s
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-muted-foreground border-border hover:border-primary/50'
                }`}
              >
                {s === 'alle' ? 'Alle' : (ANGEBOT_CONFIG[s]?.label ?? s)}
                {s !== 'alle' && (
                  <span className="ml-1.5 opacity-70">
                    {enrichedAngebote.filter(a => (a.fields.angebot_status?.key ?? 'entwurf') === s).length}
                  </span>
                )}
              </button>
            ))}
          </>
        )}
      </div>

      {/* Rechnungen-Liste */}
      {activeTab === 'rechnungen' && (
        <div className="space-y-2">
          {filteredRechnungen.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
              <IconReceipt size={48} className="text-muted-foreground" stroke={1.5} />
              <div>
                <p className="font-medium text-foreground">Keine Rechnungen</p>
                <p className="text-sm text-muted-foreground">Erstelle deine erste Rechnung</p>
              </div>
              <Button size="sm" onClick={() => { setEditRechnung(null); setRechnungDialogOpen(true); }}>
                <IconPlus size={16} className="mr-1" />Rechnung erstellen
              </Button>
            </div>
          ) : (
            filteredRechnungen
              .sort((a, b) => (b.fields.rechnungsdatum ?? '').localeCompare(a.fields.rechnungsdatum ?? ''))
              .map(r => {
                const status = r.fields.zahlungsstatus?.key ?? 'offen';
                const cfg = ZAHLUNGS_CONFIG[status] ?? ZAHLUNGS_CONFIG.offen;
                const isUeberfaellig = status === 'ueberfaellig';
                return (
                  <div
                    key={r.record_id}
                    className={`flex items-center gap-3 p-4 rounded-2xl border bg-card transition-shadow hover:shadow-sm ${isUeberfaellig ? 'border-red-200' : 'border-border'}`}
                  >
                    {/* Status-Indikator */}
                    <div className={`w-1.5 h-10 rounded-full shrink-0 ${isUeberfaellig ? 'bg-red-500' : status === 'bezahlt' ? 'bg-green-500' : status === 'offen' ? 'bg-blue-500' : 'bg-amber-500'}`} />

                    {/* Hauptinfo */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-foreground truncate">
                          {r.fields.rechnungsnummer ?? 'Ohne Nr.'}
                        </span>
                        <Badge variant="outline" className={`text-xs shrink-0 ${cfg.color} border-current`}>
                          {cfg.label}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground truncate">
                        {r.kunde_refName || 'Kein Kunde'} · {r.fields.betreff_rechnung ?? '—'}
                      </p>
                      <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <IconClock size={12} className="shrink-0" />
                          {formatDate(r.fields.rechnungsdatum)}
                        </span>
                        {r.fields.faelligkeitsdatum && (
                          <span className={`text-xs flex items-center gap-1 ${isUeberfaellig ? 'text-red-500 font-medium' : 'text-muted-foreground'}`}>
                            Fällig: {formatDate(r.fields.faelligkeitsdatum)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Betrag */}
                    <div className="text-right shrink-0">
                      <p className="font-bold text-foreground">{formatCurrency(r.fields.bruttobetrag_rech)}</p>
                      {r.fields.nettobetrag_rech != null && (
                        <p className="text-xs text-muted-foreground">netto {formatCurrency(r.fields.nettobetrag_rech)}</p>
                      )}
                    </div>

                    {/* Aktionen */}
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => { setEditRechnung(r); setRechnungDialogOpen(true); }}
                      >
                        <IconPencil size={15} />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => setDeleteRechnungTarget(r)}
                      >
                        <IconTrash size={15} />
                      </Button>
                    </div>
                  </div>
                );
              })
          )}
        </div>
      )}

      {/* Angebote-Liste */}
      {activeTab === 'angebote' && (
        <div className="space-y-2">
          {filteredAngebote.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
              <IconFileInvoice size={48} className="text-muted-foreground" stroke={1.5} />
              <div>
                <p className="font-medium text-foreground">Keine Angebote</p>
                <p className="text-sm text-muted-foreground">Erstelle dein erstes Angebot</p>
              </div>
              <Button size="sm" onClick={() => { setEditAngebot(null); setAngebotDialogOpen(true); }}>
                <IconPlus size={16} className="mr-1" />Angebot erstellen
              </Button>
            </div>
          ) : (
            filteredAngebote
              .sort((a, b) => (b.fields.angebotsdatum ?? '').localeCompare(a.fields.angebotsdatum ?? ''))
              .map(a => {
                const status = a.fields.angebot_status?.key ?? 'entwurf';
                const cfg = ANGEBOT_CONFIG[status] ?? ANGEBOT_CONFIG.entwurf;
                return (
                  <div
                    key={a.record_id}
                    className="flex items-center gap-3 p-4 rounded-2xl border bg-card border-border transition-shadow hover:shadow-sm"
                  >
                    <div className={`w-1.5 h-10 rounded-full shrink-0 ${status === 'angenommen' ? 'bg-green-500' : status === 'abgelehnt' ? 'bg-red-500' : status === 'versendet' ? 'bg-blue-500' : 'bg-gray-300'}`} />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-foreground truncate">
                          {a.fields.angebotsnummer ?? 'Ohne Nr.'}
                        </span>
                        <span className={`text-xs font-medium shrink-0 ${cfg.color}`}>{cfg.label}</span>
                      </div>
                      <p className="text-sm text-muted-foreground truncate">
                        {a.kunde_refName || 'Kein Kunde'} · {a.fields.betreff ?? '—'}
                      </p>
                      <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <IconClock size={12} className="shrink-0" />
                          {formatDate(a.fields.angebotsdatum)}
                        </span>
                        {a.fields.gueltig_bis && (
                          <span className="text-xs text-muted-foreground">
                            Gültig bis: {formatDate(a.fields.gueltig_bis)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-bold text-foreground">{formatCurrency(a.fields.bruttobetrag)}</p>
                      {a.fields.nettobetrag != null && (
                        <p className="text-xs text-muted-foreground">netto {formatCurrency(a.fields.nettobetrag)}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => { setEditAngebot(a); setAngebotDialogOpen(true); }}
                      >
                        <IconPencil size={15} />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => setDeleteAngebotTarget(a)}
                      >
                        <IconTrash size={15} />
                      </Button>
                    </div>
                  </div>
                );
              })
          )}
        </div>
      )}

      {/* Schnellübersicht unten: Kunden + Zeiterfassung */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
        <div className="rounded-2xl border border-border bg-card p-4 space-y-3 overflow-hidden">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <IconUsers size={16} className="text-muted-foreground shrink-0" />Kunden
            </h3>
            <span className="text-xs text-muted-foreground">{kunden.length} gesamt</span>
          </div>
          {kunden.slice(0, 5).map(k => (
            <div key={k.record_id} className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <span className="text-xs font-bold text-primary">
                  {(k.fields.vorname?.[0] ?? k.fields.firma?.[0] ?? '?').toUpperCase()}
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">
                  {[k.fields.vorname, k.fields.nachname].filter(Boolean).join(' ') || k.fields.firma || '—'}
                </p>
                {k.fields.firma && k.fields.vorname && (
                  <p className="text-xs text-muted-foreground truncate">{k.fields.firma}</p>
                )}
              </div>
            </div>
          ))}
          {kunden.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">Noch keine Kunden</p>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 space-y-3 overflow-hidden">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <IconClock size={16} className="text-muted-foreground shrink-0" />Zeiterfassung
            </h3>
            <span className="text-xs text-muted-foreground">
              {zeiterfassung.reduce((s, z) => s + (z.fields.stunden ?? 0), 0).toFixed(1)} h gesamt
            </span>
          </div>
          {zeiterfassung.slice(0, 5).map(z => (
            <div key={z.record_id} className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-full bg-indigo-50 flex items-center justify-center shrink-0">
                <IconClock size={13} className="text-indigo-500" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">
                  {[z.fields.mitarbeiter_vorname, z.fields.mitarbeiter_nachname].filter(Boolean).join(' ') || '—'}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {z.fields.taetigkeit ?? '—'} · {formatDate(z.fields.datum)}
                </p>
              </div>
              <span className="text-sm font-semibold text-foreground shrink-0">
                {z.fields.stunden != null ? `${z.fields.stunden}h` : '—'}
              </span>
            </div>
          ))}
          {zeiterfassung.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">Noch keine Einträge</p>
          )}
        </div>
      </div>

      {/* Dialoge */}
      <RechnungenDialog
        open={rechnungDialogOpen}
        onClose={() => { setRechnungDialogOpen(false); setEditRechnung(null); }}
        onSubmit={async (fields) => {
          if (editRechnung) {
            await LivingAppsService.updateRechnungenEntry(editRechnung.record_id, fields);
          } else {
            await LivingAppsService.createRechnungenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editRechnung?.fields}
        kundenList={kunden}
        angeboteList={angebote}
        leistungenList={leistungen}
        zeiterfassungList={zeiterfassung}
        enablePhotoScan={AI_PHOTO_SCAN['Rechnungen']}
      />

      <AngeboteDialog
        open={angebotDialogOpen}
        onClose={() => { setAngebotDialogOpen(false); setEditAngebot(null); }}
        onSubmit={async (fields) => {
          if (editAngebot) {
            await LivingAppsService.updateAngeboteEntry(editAngebot.record_id, fields);
          } else {
            await LivingAppsService.createAngeboteEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editAngebot?.fields}
        kundenList={kunden}
        leistungenList={leistungen}
        enablePhotoScan={AI_PHOTO_SCAN['Angebote']}
      />

      <ConfirmDialog
        open={!!deleteRechnungTarget}
        title="Rechnung löschen"
        description={`Möchtest du die Rechnung "${deleteRechnungTarget?.fields.rechnungsnummer ?? ''}" wirklich löschen?`}
        onConfirm={handleDeleteRechnung}
        onClose={() => setDeleteRechnungTarget(null)}
      />

      <ConfirmDialog
        open={!!deleteAngebotTarget}
        title="Angebot löschen"
        description={`Möchtest du das Angebot "${deleteAngebotTarget?.fields.angebotsnummer ?? ''}" wirklich löschen?`}
        onConfirm={handleDeleteAngebot}
        onClose={() => setDeleteAngebotTarget(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
