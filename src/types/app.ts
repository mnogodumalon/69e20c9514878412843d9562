// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Kunden {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    vorname?: string;
    nachname?: string;
    firma?: string;
    strasse?: string;
    hausnummer?: string;
    plz?: string;
    ort?: string;
    email?: string;
    telefon?: string;
    notizen?: string;
  };
}

export interface Leistungen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    bezeichnung?: string;
    beschreibung?: string;
    einheit?: LookupValue;
    preis?: number;
    steuersatz?: LookupValue;
  };
}

export interface Zeiterfassung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    datum?: string; // Format: YYYY-MM-DD oder ISO String
    mitarbeiter_vorname?: string;
    mitarbeiter_nachname?: string;
    leistung_ref?: string; // applookup -> URL zu 'Leistungen' Record
    taetigkeit?: string;
    startzeit?: string; // Format: YYYY-MM-DD oder ISO String
    endzeit?: string; // Format: YYYY-MM-DD oder ISO String
    stunden?: number;
    stundensatz?: number;
    intern_notiz?: string;
  };
}

export interface Angebote {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    angebotsnummer?: string;
    angebotsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    gueltig_bis?: string; // Format: YYYY-MM-DD oder ISO String
    kunde_ref?: string; // applookup -> URL zu 'Kunden' Record
    betreff?: string;
    einleitung?: string;
    leistungen_ref?: string; // applookup -> URL zu 'Leistungen' Record
    pos_beschreibung?: string;
    menge?: number;
    einzelpreis?: number;
    gesamtpreis_pos?: number;
    nettobetrag?: number;
    mwst_betrag?: number;
    bruttobetrag?: number;
    angebot_status?: LookupValue;
    angebot_notizen?: string;
    angebot_datei?: string;
  };
}

export interface Rechnungen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    rechnungsnummer?: string;
    rechnungsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    faelligkeitsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    angebot_ref?: string; // applookup -> URL zu 'Angebote' Record
    kunde_ref?: string; // applookup -> URL zu 'Kunden' Record
    betreff_rechnung?: string;
    einleitung_rechnung?: string;
    leistung_rech_ref?: string; // applookup -> URL zu 'Leistungen' Record
    zeiterfassung_ref?: string; // applookup -> URL zu 'Zeiterfassung' Record
    pos_beschreibung_rech?: string;
    menge_rech?: number;
    einzelpreis_rech?: number;
    gesamtpreis_pos_rech?: number;
    nettobetrag_rech?: number;
    mwst_betrag_rech?: number;
    bruttobetrag_rech?: number;
    zahlungsstatus?: LookupValue;
    zahlungseingang?: string; // Format: YYYY-MM-DD oder ISO String
    zahlungsbetrag?: number;
    bankverbindung?: string;
    notizen_rechnung?: string;
    rechnung_datei?: string;
  };
}

export const APP_IDS = {
  KUNDEN: '69e20c716b9a795dd40978cb',
  LEISTUNGEN: '69e20c768488003bc52335da',
  ZEITERFASSUNG: '69e20c771d16d22d48769a0c',
  ANGEBOTE: '69e20c785a9260035df29827',
  RECHNUNGEN: '69e20c79d2aa6916faf9a8f1',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'leistungen': {
    einheit: [{ key: "pauschal", label: "Pauschal" }, { key: "stueck", label: "Stück" }, { key: "tag", label: "Tag" }, { key: "kilometer", label: "Kilometer" }, { key: "stunde", label: "Stunde" }],
    steuersatz: [{ key: "mwst_19", label: "19% MwSt." }, { key: "mwst_7", label: "7% MwSt." }, { key: "mwst_0", label: "0% (steuerfrei)" }],
  },
  'angebote': {
    angebot_status: [{ key: "entwurf", label: "Entwurf" }, { key: "versendet", label: "Versendet" }, { key: "angenommen", label: "Angenommen" }, { key: "abgelehnt", label: "Abgelehnt" }, { key: "abgelaufen", label: "Abgelaufen" }],
  },
  'rechnungen': {
    zahlungsstatus: [{ key: "offen", label: "Offen" }, { key: "teilweise_bezahlt", label: "Teilweise bezahlt" }, { key: "bezahlt", label: "Bezahlt" }, { key: "ueberfaellig", label: "Überfällig" }, { key: "storniert", label: "Storniert" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'kunden': {
    'vorname': 'string/text',
    'nachname': 'string/text',
    'firma': 'string/text',
    'strasse': 'string/text',
    'hausnummer': 'string/text',
    'plz': 'string/text',
    'ort': 'string/text',
    'email': 'string/email',
    'telefon': 'string/tel',
    'notizen': 'string/textarea',
  },
  'leistungen': {
    'bezeichnung': 'string/text',
    'beschreibung': 'string/textarea',
    'einheit': 'lookup/select',
    'preis': 'number',
    'steuersatz': 'lookup/select',
  },
  'zeiterfassung': {
    'datum': 'date/date',
    'mitarbeiter_vorname': 'string/text',
    'mitarbeiter_nachname': 'string/text',
    'leistung_ref': 'applookup/select',
    'taetigkeit': 'string/textarea',
    'startzeit': 'date/datetimeminute',
    'endzeit': 'date/datetimeminute',
    'stunden': 'number',
    'stundensatz': 'number',
    'intern_notiz': 'string/textarea',
  },
  'angebote': {
    'angebotsnummer': 'string/text',
    'angebotsdatum': 'date/date',
    'gueltig_bis': 'date/date',
    'kunde_ref': 'applookup/select',
    'betreff': 'string/text',
    'einleitung': 'string/textarea',
    'leistungen_ref': 'applookup/select',
    'pos_beschreibung': 'string/textarea',
    'menge': 'number',
    'einzelpreis': 'number',
    'gesamtpreis_pos': 'number',
    'nettobetrag': 'number',
    'mwst_betrag': 'number',
    'bruttobetrag': 'number',
    'angebot_status': 'lookup/select',
    'angebot_notizen': 'string/textarea',
    'angebot_datei': 'file',
  },
  'rechnungen': {
    'rechnungsnummer': 'string/text',
    'rechnungsdatum': 'date/date',
    'faelligkeitsdatum': 'date/date',
    'angebot_ref': 'applookup/select',
    'kunde_ref': 'applookup/select',
    'betreff_rechnung': 'string/text',
    'einleitung_rechnung': 'string/textarea',
    'leistung_rech_ref': 'applookup/select',
    'zeiterfassung_ref': 'applookup/select',
    'pos_beschreibung_rech': 'string/textarea',
    'menge_rech': 'number',
    'einzelpreis_rech': 'number',
    'gesamtpreis_pos_rech': 'number',
    'nettobetrag_rech': 'number',
    'mwst_betrag_rech': 'number',
    'bruttobetrag_rech': 'number',
    'zahlungsstatus': 'lookup/select',
    'zahlungseingang': 'date/date',
    'zahlungsbetrag': 'number',
    'bankverbindung': 'string/text',
    'notizen_rechnung': 'string/textarea',
    'rechnung_datei': 'file',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateKunden = StripLookup<Kunden['fields']>;
export type CreateLeistungen = StripLookup<Leistungen['fields']>;
export type CreateZeiterfassung = StripLookup<Zeiterfassung['fields']>;
export type CreateAngebote = StripLookup<Angebote['fields']>;
export type CreateRechnungen = StripLookup<Rechnungen['fields']>;