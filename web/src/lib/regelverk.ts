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
