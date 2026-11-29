/**
 * Adresseoppslag mot Kartverkets åpne Adresse-API (Geonorge).
 * https://ws.geonorge.no/adresser/v1/
 *
 * Typene og hjelpefunksjonene brukes både i klienten og på serveren.
 * `sokAdresser` kalles bare fra /api/adresse.
 */

const ADRESSE_API = "https://ws.geonorge.no/adresser/v1/sok";
const TREFF_PER_SIDE = 6;
const TIMEOUT_MS = 5000;

/** Minste antall tegn før vi søker. */
export const MIN_SOKELENGDE = 3;

/** En valgt eiendom/adresse, slik den vises i appen og sendes til /api/chat. */
export type Eiendom = {
  adressetekst: string;
  postnummer: string;
  poststed: string;
  kommunenummer: string;
  kommunenavn: string;
  gardsnummer: number | null;
  bruksnummer: number | null;
  lat: number | null;
  lon: number | null;
};

export type AdresseSvar = {
  adresser: Eiendom[];
  /** Brukervennlig feilmelding når oppslaget mislyktes. */
  feil?: string;
};

/** Det vi bruker fra Kartverkets svar. */
type KartverketAdresse = {
  adressetekst?: string | null;
  postnummer?: string | null;
  poststed?: string | null;
  kommunenummer?: string | null;
  kommunenavn?: string | null;
  gardsnummer?: number | null;
  bruksnummer?: number | null;
  representasjonspunkt?: { lat?: number | null; lon?: number | null } | null;
};

/** «SARPSBORG» → «Sarpsborg», «NORD-AURDAL» → «Nord-Aurdal», «OS I ØSTERDALEN» → «Os i Østerdalen». */
export function stedsnavn(navn: string): string {
  const smaa = new Set(["i", "og", "på"]);
  return navn
    .toLocaleLowerCase("nb")
    .split(" ")
    .map((ord, i) =>
      i > 0 && smaa.has(ord)
        ? ord
        : ord
            .split("-")
            .map((d) => (d ? d[0].toLocaleUpperCase("nb") + d.slice(1) : d))
            .join("-"),
    )
    .join(" ");
}

/** «gnr. 1 / bnr. 388», eller null hvis matrikkeldata mangler. */
export function gnrBnr(e: Pick<Eiendom, "gardsnummer" | "bruksnummer">): string | null {
  if (e.gardsnummer == null || e.bruksnummer == null) return null;
  return `gnr. ${e.gardsnummer} / bnr. ${e.bruksnummer}`;
}

const tall = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
/** Enlinjet, trimmet tekst uten vinkelparenteser (verdiene havner i modellkonteksten). */
const tekst = (v: unknown, maks = 120): string =>
  typeof v === "string" ? v.replace(/[<>\r\n\t]/g, " ").replace(/\s+/g, " ").trim().slice(0, maks) : "";

function fraKartverket(a: KartverketAdresse): Eiendom | null {
  const adressetekst = tekst(a.adressetekst);
  const kommunenummer = tekst(a.kommunenummer, 4);
  if (!adressetekst || !kommunenummer) return null;
  return {
    adressetekst,
    postnummer: tekst(a.postnummer, 4),
    poststed: stedsnavn(tekst(a.poststed)),
    kommunenummer,
    kommunenavn: stedsnavn(tekst(a.kommunenavn)),
    gardsnummer: tall(a.gardsnummer),
    bruksnummer: tall(a.bruksnummer),
    lat: tall(a.representasjonspunkt?.lat),
    lon: tall(a.representasjonspunkt?.lon),
  };
}

async function hentFraKartverket(sok: string, fuzzy: boolean, signal: AbortSignal): Promise<Eiendom[]> {
  const url = new URL(ADRESSE_API);
  url.searchParams.set("sok", sok);
  url.searchParams.set("treffPerSide", String(TREFF_PER_SIDE));
  if (fuzzy) url.searchParams.set("fuzzy", "true");

  const res = await fetch(url, { headers: { Accept: "application/json" }, signal, cache: "no-store" });
  if (!res.ok) throw new Error(`Kartverket svarte ${res.status}`);
  const data = (await res.json()) as { adresser?: unknown };
  const rader = Array.isArray(data.adresser) ? (data.adresser as KartverketAdresse[]) : [];
  return rader.map(fraKartverket).filter((a): a is Eiendom => a !== null);
}

/**
 * Søker etter adresser hos Kartverket. Kaster aldri: feil (nettverk, timeout,
 * uventet svar) gir en tom liste med `feil` satt.
 *
 * Først et prefikssøk («karl johans gate 2*»), som gir treff mens brukeren skriver.
 * Gir det ingen treff, prøves et fuzzy-søk som tåler skrivefeil.
 */
export async function sokAdresser(sok: string): Promise<AdresseSvar> {
  // Kartverket tolker komma og jokertegn selv; vi normaliserer til ord separert med mellomrom.
  const q = sok.replace(/[,*?]/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
  if (q.length < MIN_SOKELENGDE) return { adresser: [] };

  // Én felles tidsfrist for begge forsøkene
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    const prefiks = await hentFraKartverket(`${q}*`, false, signal);
    if (prefiks.length > 0) return { adresser: prefiks };
    return { adresser: await hentFraKartverket(q, true, signal) };
  } catch (e) {
    const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    console.error("[adresse] Oppslag feilet:", timeout ? "timeout" : e);
    return {
      adresser: [],
      feil: timeout ? "Adressesøket svarte ikke i tide. Prøv igjen." : "Adressesøket er utilgjengelig akkurat nå.",
    };
  }
}

/**
 * Validerer et eiendomsobjekt fra en forespørsel (f.eks. body til /api/chat).
 * Returnerer null hvis det mangler eller er ugyldig.
 */
export function lesEiendom(v: unknown): Eiendom | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const adressetekst = tekst(o.adressetekst);
  const kommunenummer = tekst(o.kommunenummer, 4);
  if (!adressetekst || !/^\d{4}$/.test(kommunenummer)) return null;
  return {
    adressetekst,
    postnummer: tekst(o.postnummer, 4),
    poststed: tekst(o.poststed, 60),
    kommunenummer,
    kommunenavn: tekst(o.kommunenavn, 60),
    gardsnummer: tall(o.gardsnummer),
    bruksnummer: tall(o.bruksnummer),
    lat: tall(o.lat),
    lon: tall(o.lon),
  };
}
