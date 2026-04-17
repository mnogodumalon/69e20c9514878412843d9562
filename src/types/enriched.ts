import type { Angebote, Rechnungen, Zeiterfassung } from './app';

export type EnrichedZeiterfassung = Zeiterfassung & {
  leistung_refName: string;
};

export type EnrichedAngebote = Angebote & {
  kunde_refName: string;
  leistungen_refName: string;
};

export type EnrichedRechnungen = Rechnungen & {
  angebot_refName: string;
  kunde_refName: string;
  leistung_rech_refName: string;
  zeiterfassung_refName: string;
};
