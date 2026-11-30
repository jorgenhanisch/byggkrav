/**
 * Gjør et assistentsvar om til rene eksportformater: full rapport (utklippstavle/utskrift),
 * e-post (mailto:) og kort delingstekst (SMS / navigator.share).
 *
 * Ingen rå [[id]]-tagger slipper ut: de erstattes med lesbare referanser som «(TEK17 § 11-14)».
 */

import { gnrBnr, type Eiendom } from "./adresse";
import { ANSVARSRETT_TEKST, finnTagger, SOKNADSPLIKT_TEKST, type Kilde, type Soknadsplikt } from "./regelverk";

export type SvarForEksport = {
  sporsmal: string;
  /** Modellsvaret med [[id]]-tagger og enkel markdown. */
  tekst: string;
  kilder: Kilde[];
  soknadsplikt?: Soknadsplikt;
  eiendom?: Eiendom;
  dato: Date;
};

export const ANSVARSFRASKRIVELSE =
  "ByggKrav gir veiledende støtte basert på TEK17 og SAK10 med DiBKs veiledning. Svaret erstatter ikke juridisk eller faglig vurdering, og dekker ikke kommunale reguleringsplaner, andre lover eller eldre forskrifter. Kommunen avgjør konkrete saker.";

const FORBEHOLD_KORT =
  "Veiledende – erstatter ikke juridisk eller faglig vurdering. Sjekk reguleringsplan og kommunens gebyrforskrift. Kommunen avgjør konkrete saker.";

/** Standardtekst om kommunalt gebyr (samme innhold som gebyrboksen i appen). */
export function gebyrTekst(s: Soknadsplikt): string {
  return s.status === "unntatt"
    ? "Søknadsfrie tiltak utløser normalt ikke saksbehandlingsgebyr. Krever tiltaket dispensasjon, kan kommunen ta gebyr etter sin gebyrforskrift."
    : "Det finnes ingen fast nasjonal kronegrense. Etter plan- og bygningsloven § 33-1 fastsetter kommunen gebyret i sin gebyrforskrift etter selvkostprinsippet. Gebyret avhenger blant annet av tiltakstype og areal, ansvarsrett, forhåndskonferanse og dispensasjoner.";
}

// ---------------------------------------------------------------------------
// Grunnleggende tekstbehandling

/** «TEK17 § 11-14» */
export function referanse(k: Pick<Kilde, "forskrift" | "paragraf">): string {
  return `${k.forskrift} ${k.paragraf}`;
}

/** En eller flere tagger etter hverandre, ev. skilt med komma/semikolon: «krav [[a]] [[b]].», «krav [[a]], [[b]]». */
const TAGGREKKE_RE = /[ \t]*\[\[[^\]\s]+\]\](?:[ \t]*[,;]?[ \t]*\[\[[^\]\s]+\]\])*/g;
const TAGG_RE = /\[\[([^\]\s]+)\]\]/g;

/**
 * Erstatter [[id]]-tagger med «(TEK17 § 11-13, TEK17 § 11-14)». Ukjente id-er fjernes.
 * Med `fjern: true` fjernes taggene helt (for korte oppsummeringer).
 */
export function erstattTagger(tekst: string, kilder: Kilde[], { fjern = false } = {}): string {
  const kart = new Map(kilder.map((k) => [k.id, k]));
  return tekst.replace(TAGGREKKE_RE, (rekke) => {
    if (fjern) return "";
    const refs = [...rekke.matchAll(TAGG_RE)]
      .map((m) => kart.get(m[1]))
      .filter((k): k is Kilde => !!k)
      .map(referanse);
    const unike = [...new Set(refs)];
    return unike.length ? ` (${unike.join(", ")})` : "";
  });
}

/** Enkel markdown → ren tekst: overskrifter i versaler, «•» for punkter, uten **fet**. */
export function tilRenTekst(markdown: string): string {
  return markdown
    .split("\n")
    .map((l) => {
      const linje = l.trim();
      const h = linje.match(/^#{1,4}\s+(.*)$/);
      if (h) return `\n${h[1].replace(/\*\*/g, "").toLocaleUpperCase("nb")}`;
      return linje.replace(/^[-*]\s+/, "• ").replace(/\*\*([^*]+)\*\*/g, "$1");
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Kutter ved ordgrense og legger til «…». */
export function kort(tekst: string, maks: number): string {
  const t = tekst.replace(/\s+/g, " ").trim();
  if (t.length <= maks) return t;
  let kuttet = t.slice(0, maks - 1);
  const mellomrom = kuttet.lastIndexOf(" ");
  if (mellomrom > maks * 0.6) kuttet = kuttet.slice(0, mellomrom);
  // Ikke kutt midt i en parentes, f.eks. en referanse som «(TEK17 § 11-14)»
  const apen = kuttet.lastIndexOf("(");
  if (apen > kuttet.lastIndexOf(")") && apen > maks * 0.4) kuttet = kuttet.slice(0, apen);
  return `${kuttet.replace(/[\s,;:.–-]+$/, "")}…`;
}

/** Første setning (eller kuttet tekst). */
function forsteSetning(tekst: string, maks: number): string {
  const t = tekst.replace(/\s+/g, " ").trim();
  const m = t.match(/^.+?[.!?](?=\s|$)/);
  return kort(m ? m[0] : t, maks);
}

export function datoTekst(d: Date): string {
  const dato = new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "long", year: "numeric" }).format(d);
  const tid = new Intl.DateTimeFormat("nb-NO", { hour: "2-digit", minute: "2-digit" }).format(d);
  return `${dato} kl. ${tid}`;
}

// ---------------------------------------------------------------------------
// Felles byggesteiner

/** Paragrafene svaret faktisk siterer (søknadsplikt først, deretter teksten), i rekkefølge. */
export function siterteKilder(svar: Pick<SvarForEksport, "tekst" | "kilder" | "soknadsplikt">): Kilde[] {
  const s = svar.soknadsplikt;
  const ids = finnTagger([s?.begrunnelse, ...(s?.gebyrforhold ?? []), svar.tekst].filter(Boolean).join("\n"));
  return ids.map((id) => svar.kilder.find((k) => k.id === id)).filter((k): k is Kilde => !!k);
}

/** «Karl Johans gate 22, 0026 Oslo · Oslo kommune · gnr. 207 / bnr. 100» */
export function eiendomTekst(e: Eiendom): string {
  const sted = [e.postnummer, e.poststed].filter(Boolean).join(" ");
  return [
    sted ? `${e.adressetekst}, ${sted}` : e.adressetekst,
    e.kommunenavn ? `${e.kommunenavn} kommune` : `kommunenr. ${e.kommunenummer}`,
    gnrBnr(e),
  ]
    .filter(Boolean)
    .join(" · ");
}

/** «Søknadsplikt: Unntatt – Søknadsfritt – forutsatt at vilkårene er oppfylt» */
export function soknadspliktLinje(s: Soknadsplikt): string {
  const t = SOKNADSPLIKT_TEKST[s.status];
  return `${t.etikett} – ${t.undertekst}`;
}

/** Punktene i svaret (lister), som ren tekst med referanser. */
function punkterFra(svar: SvarForEksport): string[] {
  return svar.tekst
    .split("\n")
    .map((l) => l.trim().match(/^(?:[-*•]|\d+[.)])\s+(.*)$/)?.[1])
    .filter((p): p is string => !!p)
    .map((p) =>
      erstattTagger(p, svar.kilder)
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .trim(),
    );
}

/** Avsnitt som ikke er overskrifter eller listepunkter, uten tagger. */
function avsnittFra(svar: SvarForEksport): string[] {
  return svar.tekst
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter((b) => b && !/^(#{1,4}\s|[-*•]\s|\d+[.)]\s)/.test(b))
    .map((b) => erstattTagger(b, svar.kilder, { fjern: true }).replace(/\*\*([^*]+)\*\*/g, "$1"));
}

// ---------------------------------------------------------------------------
// 1) Full rapport

export function rapportTekst(svar: SvarForEksport): string {
  const deler: string[] = [];
  const s = svar.soknadsplikt;

  deler.push(`BYGGKRAV – VEILEDENDE VURDERING\nDato: ${datoTekst(svar.dato)}`);
  deler.push(`Eiendom: ${svar.eiendom ? eiendomTekst(svar.eiendom) : "Ikke valgt"}`);
  deler.push(`SPØRSMÅL\n${svar.sporsmal.trim()}`);

  if (s) {
    const linjer = [soknadspliktLinje(s)];
    if (s.ansvarsrett) linjer.push(ANSVARSRETT_TEKST[s.ansvarsrett]);
    if (s.begrunnelse) linjer.push(erstattTagger(s.begrunnelse, svar.kilder));
    if (s.gebyrforhold.length) {
      linjer.push("", "Forhold som påvirker saksbehandlingen (fra kildene):");
      linjer.push(...s.gebyrforhold.map((g) => `• ${erstattTagger(g, svar.kilder)}`));
    }
    linjer.push("", `Kommunalt gebyr: ${gebyrTekst(s)}`);
    deler.push(`SØKNADSPLIKT\n${linjer.join("\n")}`);
  }

  deler.push(`SVAR\n${tilRenTekst(erstattTagger(svar.tekst, svar.kilder))}`);

  if (svar.eiendom) {
    const kommune = svar.eiendom.kommunenavn ? `${svar.eiendom.kommunenavn} kommune` : "kommunen";
    deler.push(
      `LOKALE FORHOLD\nKravene over er nasjonale regler. De må vurderes opp mot kommuneplanens arealdel, reguleringsplan og andre planbestemmelser for eiendommen. Gebyret følger gebyrforskriften i ${kommune}.`,
    );
  }

  const siterte = siterteKilder(svar);
  if (siterte.length) {
    deler.push(
      `SITERTE PARAGRAFER\n${siterte.map((k) => `• ${referanse(k)} ${k.tittel}\n  ${k.kilde_url}`).join("\n")}`,
    );
  }

  deler.push(`FORBEHOLD\n${ANSVARSFRASKRIVELSE}`);
  return deler.join("\n\n");
}

// ---------------------------------------------------------------------------
// 2) E-post

/** Grense for brødteksten, slik at mailto:-lenken fungerer i de fleste e-postklienter. */
export const EPOST_MAKS_TEGN = 1600;

export function epost(svar: SvarForEksport): { emne: string; brodtekst: string } {
  const s = svar.soknadsplikt;
  const emne = `ByggKrav: ${kort(svar.sporsmal, 70)}${svar.eiendom ? ` (${svar.eiendom.adressetekst})` : ""}`;

  const topp: string[] = [`ByggKrav – veiledende vurdering, ${datoTekst(svar.dato)}`];
  if (svar.eiendom) topp.push(`Eiendom: ${eiendomTekst(svar.eiendom)}`);
  topp.push("", `Spørsmål: ${kort(svar.sporsmal, 240)}`);
  if (s) {
    topp.push("", soknadspliktLinje(s));
    if (s.ansvarsrett) topp.push(ANSVARSRETT_TEKST[s.ansvarsrett]);
    if (s.begrunnelse) topp.push(kort(erstattTagger(s.begrunnelse, svar.kilder), 320));
  }

  const siterte = siterteKilder(svar);
  const bunn: string[] = [];
  if (siterte.length) bunn.push(`Siterte paragrafer: ${siterte.map(referanse).join(", ")}`);
  bunn.push("Les paragrafene på dibk.no/regelverk.", "", `Forbehold: ${FORBEHOLD_KORT}`);

  // Fyll på med hovedpunkter så langt plassen rekker
  const punkter = punkterFra(svar);
  const sporsmal = punkter.length > 0 && punkter.filter((p) => /\?\s*(\(|$)/.test(p)).length > punkter.length / 2;
  const kandidater = punkter.length ? punkter : avsnittFra(svar).map((a) => forsteSetning(a, 200));
  const overskrift = sporsmal ? "Oppklarende spørsmål fra ByggKrav:" : "Hovedpunkter:";

  const sett = (midt: string[]) => [...topp, ...(midt.length ? ["", overskrift, ...midt] : []), "", ...bunn].join("\n");

  const valgt: string[] = [];
  for (const p of kandidater) {
    const neste = [...valgt, `• ${kort(p, 220)}`];
    if (sett(neste).length > EPOST_MAKS_TEGN) break;
    valgt.push(neste[neste.length - 1]);
  }
  if (valgt.length < kandidater.length && sett([...valgt, "• …"]).length <= EPOST_MAKS_TEGN) {
    valgt.push("• … (se hele svaret i ByggKrav)");
  }

  let brodtekst = sett(valgt);
  if (brodtekst.length > EPOST_MAKS_TEGN) brodtekst = `${brodtekst.slice(0, EPOST_MAKS_TEGN - 1)}…`;
  return { emne, brodtekst };
}

export function mailtoUrl({ emne, brodtekst }: { emne: string; brodtekst: string }): string {
  // RFC 6068: linjeskift som CRLF
  return `mailto:?subject=${encodeURIComponent(emne)}&body=${encodeURIComponent(brodtekst.replace(/\r?\n/g, "\r\n"))}`;
}

// ---------------------------------------------------------------------------
// 3) Kort delingstekst (SMS / navigator.share)

export function delingstekst(svar: SvarForEksport): string {
  const s = svar.soknadsplikt;
  const linjer: string[] = [];
  linjer.push(
    svar.eiendom
      ? `ByggKrav (veiledende) – ${svar.eiendom.adressetekst}, ${svar.eiendom.kommunenavn || svar.eiendom.poststed}`
      : "ByggKrav (veiledende)",
  );
  linjer.push(`Spørsmål: ${kort(svar.sporsmal, 110)}`);

  if (s) linjer.push(SOKNADSPLIKT_TEKST[s.status].etikett);

  const oppsummering = s?.begrunnelse
    ? erstattTagger(s.begrunnelse, svar.kilder, { fjern: true })
    : (avsnittFra(svar)[0] ?? punkterFra(svar)[0] ?? "");
  if (oppsummering) linjer.push(forsteSetning(erstattTagger(oppsummering, svar.kilder, { fjern: true }), 180));

  const refs = siterteKilder(svar).map(referanse);
  if (refs.length) linjer.push(`Kilder: ${kort(refs.join(", "), 120)}`);
  linjer.push("Kommunen avgjør konkrete saker.");
  return linjer.join("\n");
}

export function smsUrl(tekst: string): string {
  // «sms:?&body=» fungerer på både iOS og Android
  return `sms:?&body=${encodeURIComponent(tekst)}`;
}
