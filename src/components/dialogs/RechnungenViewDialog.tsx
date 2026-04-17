import type { Rechnungen, Angebote, Kunden, Leistungen, Zeiterfassung } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { IconPencil, IconFileText } from '@tabler/icons-react';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';

function formatDate(d?: string) {
  if (!d) return '—';
  try { return format(parseISO(d), 'dd.MM.yyyy', { locale: de }); } catch { return d; }
}

interface RechnungenViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: Rechnungen | null;
  onEdit: (record: Rechnungen) => void;
  angeboteList: Angebote[];
  kundenList: Kunden[];
  leistungenList: Leistungen[];
  zeiterfassungList: Zeiterfassung[];
}

export function RechnungenViewDialog({ open, onClose, record, onEdit, angeboteList, kundenList, leistungenList, zeiterfassungList }: RechnungenViewDialogProps) {
  function getAngeboteDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return angeboteList.find(r => r.record_id === id)?.fields.angebotsnummer ?? '—';
  }

  function getKundenDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return kundenList.find(r => r.record_id === id)?.fields.vorname ?? '—';
  }

  function getLeistungenDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return leistungenList.find(r => r.record_id === id)?.fields.bezeichnung ?? '—';
  }

  function getZeiterfassungDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return zeiterfassungList.find(r => r.record_id === id)?.fields.mitarbeiter_vorname ?? '—';
  }

  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Rechnungen anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Rechnungsnummer</Label>
            <p className="text-sm">{record.fields.rechnungsnummer ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Rechnungsdatum</Label>
            <p className="text-sm">{formatDate(record.fields.rechnungsdatum)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Fälligkeitsdatum</Label>
            <p className="text-sm">{formatDate(record.fields.faelligkeitsdatum)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Bezugnahme auf Angebot</Label>
            <p className="text-sm">{getAngeboteDisplayName(record.fields.angebot_ref)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Kunde</Label>
            <p className="text-sm">{getKundenDisplayName(record.fields.kunde_ref)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Betreff</Label>
            <p className="text-sm">{record.fields.betreff_rechnung ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Einleitungstext</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.einleitung_rechnung ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Leistung (Position)</Label>
            <p className="text-sm">{getLeistungenDisplayName(record.fields.leistung_rech_ref)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Zeiterfassungseintrag</Label>
            <p className="text-sm">{getZeiterfassungDisplayName(record.fields.zeiterfassung_ref)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Positionsbeschreibung</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.pos_beschreibung_rech ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Menge</Label>
            <p className="text-sm">{record.fields.menge_rech ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Einzelpreis (€)</Label>
            <p className="text-sm">{record.fields.einzelpreis_rech ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Gesamtpreis Position (€)</Label>
            <p className="text-sm">{record.fields.gesamtpreis_pos_rech ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Nettobetrag (€)</Label>
            <p className="text-sm">{record.fields.nettobetrag_rech ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">MwSt.-Betrag (€)</Label>
            <p className="text-sm">{record.fields.mwst_betrag_rech ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Bruttobetrag (€)</Label>
            <p className="text-sm">{record.fields.bruttobetrag_rech ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Zahlungsstatus</Label>
            <Badge variant="secondary">{record.fields.zahlungsstatus?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Zahlungseingang</Label>
            <p className="text-sm">{formatDate(record.fields.zahlungseingang)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Eingegangener Betrag (€)</Label>
            <p className="text-sm">{record.fields.zahlungsbetrag ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Bankverbindung / IBAN</Label>
            <p className="text-sm">{record.fields.bankverbindung ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Interne Notizen</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.notizen_rechnung ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Rechnungsdokument</Label>
            {record.fields.rechnung_datei ? (
              <div className="relative w-full rounded-lg bg-muted overflow-hidden border">
                <img src={record.fields.rechnung_datei} alt="" className="w-full h-auto object-contain" />
              </div>
            ) : <p className="text-sm text-muted-foreground">—</p>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}