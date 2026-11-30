import type { UIMessage } from "ai";

import type { Eiendom } from "./adresse";

/** En paragraf hentet fra Supabase via match_regelverk. */
export type Kilde = {
  id: string;
  forskrift: string;
  paragraf: string;
  tittel: string;
  lovtekst: string;
  veiledning: string | null;
  kilde_url: string;
  similarity?: number;
};

export type SoknadspliktStatus = "ja" | "unntatt" | "avklares";
export type AnsvarsrettStatus = "ja" | "nei" | "avklares";

/**
 * Strukturert vurdering av søknadsplikt, laget av et eget modellkall i /api/chat.
 * Sendes bare når søknadsplikt er relevant for spørsmålet.
 */
export type Soknadsplikt = {
  status: SoknadspliktStatus;
  ansvarsrett: AnsvarsrettStatus | null;
  /** Kort begrunnelse med [[id]]-tagger. */
  begrunnelse: string;
  /** Tiltaksspesifikke forhold fra kildene som påvirker saksbehandling/gebyr, hver med [[id]]. */
  gebyrforhold: string[];
};

/**
 * Meldingstypen som /api/chat strømmer. I assistentmeldingen ligger:
 *   - `data-kilder`: de hentede paragrafene (alltid, før teksten)
 *   - `data-soknadsplikt`: søknadsplikt-vurderingen (bare når den er relevant)
 *   - `data-eiendom`: eiendommen svaret gjelder (bare når en eiendom var valgt)
 *
 *   const kilder = message.parts.find((p) => p.type === "data-kilder")?.data;
 */
export type RegelverkUIMessage = UIMessage<never, { kilder: Kilde[]; soknadsplikt: Soknadsplikt; eiendom: Eiendom }>;

/** Matcher ID-tagger i svaret, f.eks. [[tek17-11-14]]. */
export const ID_TAGG_RE = /\[\[([a-z0-9]+-\d+-\d+[a-z]?)\]\]/g;

/** Finner alle [[id]]-tagger i en tekst, i rekkefølge og uten duplikater. */
export function finnTagger(tekst: string): string[] {
  const ids: string[] = [];
  for (const m of tekst.matchAll(ID_TAGG_RE)) if (!ids.includes(m[1])) ids.push(m[1]);
  return ids;
}

/** Etiketter for søknadsplikt – brukes av kortet i appen og i eksport. */
export const SOKNADSPLIKT_TEKST: Record<SoknadspliktStatus, { etikett: string; undertekst: string }> = {
  ja: { etikett: "Søknadsplikt: Ja", undertekst: "Krever søknad og tillatelse fra kommunen" },
  unntatt: { etikett: "Søknadsplikt: Unntatt", undertekst: "Søknadsfritt – forutsatt at vilkårene er oppfylt" },
  avklares: {
    etikett: "Søknadsplikt: Må avklares",
    undertekst: "Avhenger av opplysninger som mangler – eller av kommunens vurdering",
  },
};

export const ANSVARSRETT_TEKST: Record<AnsvarsrettStatus, string> = {
  ja: "Krever ansvarlige foretak (ansvarsrett)",
  nei: "Kan forestås av tiltakshaver selv",
  avklares: "Krav om ansvarsrett må avklares",
};
