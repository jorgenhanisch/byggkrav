"use client";

import {
  ChevronDown,
  CircleCheck,
  CircleQuestionMark,
  FileExclamationPoint,
  HardHat,
  Landmark,
  User,
  type LucideIcon,
} from "lucide-react";
import { useId, useState } from "react";

import {
  ANSVARSRETT_TEKST,
  SOKNADSPLIKT_TEKST,
  type AnsvarsrettStatus,
  type Kilde,
  type Soknadsplikt,
  type SoknadspliktStatus,
} from "@/lib/regelverk";
import { RikTekst } from "./RikTekst";

type KildeProps = {
  kilder: Kilde[];
  valgtId?: string | null;
  onVelgKilde?: (kilde: Kilde) => void;
  strommer?: boolean;
};

const STATUS: Record<
  SoknadspliktStatus,
  {
    etikett: string;
    undertekst: string;
    ikon: LucideIcon;
    ramme: string;
    topp: string;
    ikonFarge: string;
    fokus: string;
  }
> = {
  ja: {
    ...SOKNADSPLIKT_TEKST.ja,
    ikon: FileExclamationPoint,
    ramme: "border-rose-300",
    topp: "bg-rose-50 text-rose-950 hover:bg-rose-100",
    ikonFarge: "bg-rose-600 text-white",
    fokus: "focus-visible:ring-rose-500",
  },
  unntatt: {
    ...SOKNADSPLIKT_TEKST.unntatt,
    ikon: CircleCheck,
    ramme: "border-emerald-300",
    topp: "bg-emerald-50 text-emerald-950 hover:bg-emerald-100",
    ikonFarge: "bg-emerald-600 text-white",
    fokus: "focus-visible:ring-emerald-500",
  },
  avklares: {
    ...SOKNADSPLIKT_TEKST.avklares,
    ikon: CircleQuestionMark,
    ramme: "border-amber-300",
    topp: "bg-amber-50 text-amber-950 hover:bg-amber-100",
    ikonFarge: "bg-amber-500 text-stone-950",
    fokus: "focus-visible:ring-amber-500",
  },
};

const ANSVARSRETT: Record<AnsvarsrettStatus, { tekst: string; ikon: LucideIcon }> = {
  ja: { tekst: ANSVARSRETT_TEKST.ja, ikon: HardHat },
  nei: { tekst: ANSVARSRETT_TEKST.nei, ikon: User },
  avklares: { tekst: ANSVARSRETT_TEKST.avklares, ikon: CircleQuestionMark },
};

/**
 * Søknadsplikt som foldbar seksjon: bare statusen vises som utgangspunkt, og et klikk på
 * headeren viser begrunnelse, ansvarsrett og gebyrboks. Utskriftsrapporten viser alltid alt.
 */
export function SoknadspliktKort({ vurdering, ...kildeProps }: KildeProps & { vurdering: Soknadsplikt }) {
  const { status, ansvarsrett, begrunnelse, gebyrforhold } = vurdering;
  const [apen, setApen] = useState(false);
  const innholdId = useId();
  const s = STATUS[status];
  const Ikon = s.ikon;
  const a = ansvarsrett ? ANSVARSRETT[ansvarsrett] : null;

  return (
    <section aria-label={s.etikett} className={`overflow-hidden rounded-xl border-2 ${s.ramme}`}>
      <header>
        <button
          type="button"
          onClick={() => setApen((v) => !v)}
          aria-expanded={apen}
          aria-controls={innholdId}
          className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset ${s.topp} ${s.fokus}`}
        >
          <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${s.ikonFarge}`}>
            <Ikon className="size-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base leading-tight font-bold">{s.etikett}</span>
            <span className="block text-xs opacity-80">{s.undertekst}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-[13px] font-medium opacity-80 print:hidden">
            {apen ? "Skjul" : "Les mer"}
            <ChevronDown
              className={`size-4 transition-transform duration-200 motion-reduce:transition-none ${apen ? "rotate-180" : ""}`}
              aria-hidden
            />
          </span>
        </button>
      </header>

      {/* Animert høyde via grid-rader. Lukket: invisible (skifter først når animasjonen er ferdig) og
          inert, så innholdet ikke kan nås med tastatur, skjermleser eller søk i siden.
          Ved utskrift vises innholdet alltid. */}
      <div
        id={innholdId}
        inert={!apen}
        className={`grid transition-[grid-template-rows,visibility] duration-200 ease-out motion-reduce:transition-none print:visible print:grid-rows-[1fr] print:transition-none ${apen ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]"}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="space-y-3 border-t border-black/5 bg-white px-4 py-3">
            {a && (
              <p className="inline-flex items-center gap-1.5 rounded-md bg-stone-100 px-2 py-1 text-xs font-medium text-stone-700">
                <a.ikon className="size-3.5" aria-hidden />
                {a.tekst}
              </p>
            )}
            {begrunnelse && (
              <div className="text-[15px]">
                <RikTekst tekst={begrunnelse} {...kildeProps} />
              </div>
            )}
            <GebyrBoks status={status} forhold={gebyrforhold} {...kildeProps} />
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Fast forklaring om kommunalt saksbehandlingsgebyr, pluss tiltaksspesifikke forhold fra vurderingen. Teksten er skrevet av appen,
 * ikke av modellen, fordi plan- og bygningsloven § 33-1 ikke er blant kildene.
 */
export function GebyrBoks({
  status,
  forhold,
  ...kildeProps
}: KildeProps & { status: SoknadspliktStatus; forhold: string[] }) {
  return (
    <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-4 py-3 text-sm text-sky-950">
      <p className="mb-1.5 flex items-center gap-1.5 font-semibold">
        <Landmark className="size-4" aria-hidden />
        Kommunalt gebyr
      </p>

      {status === "unntatt" ? (
        <p>
          Søknadsfrie tiltak behandles ikke av kommunen, og utløser derfor normalt ikke saksbehandlingsgebyr. Krever
          tiltaket likevel dispensasjon (f.eks. fra reguleringsplan), kan kommunen ta gebyr for det etter sin
          gebyrforskrift.
        </p>
      ) : (
        <div className="space-y-2">
          <p>
            Det finnes <strong className="font-semibold">ingen fast nasjonal kronegrense</strong> for byggesaksgebyr.
            Etter plan- og bygningsloven § 33-1 fastsetter hver kommune gebyrene i sin egen gebyrforskrift, og gebyrene
            kan ikke overstige kommunens nødvendige kostnader for saksbehandlingen (<em>selvkostprinsippet</em>).
          </p>
          <p>Hva du faktisk betaler, avhenger av kommunens satser og blant annet:</p>
          <ul className="list-disc space-y-0.5 pl-5 marker:text-sky-400">
            <li>tiltakstype og areal</li>
            <li>om tiltaket krever ansvarsrett (søknad med eller uten ansvarlig foretak)</li>
            <li>forhåndskonferanse</li>
            <li>eventuelle dispensasjoner</li>
          </ul>
          <p className="text-sky-900/80">Sjekk gebyrregulativet på kommunens nettside for gjeldende satser.</p>
        </div>
      )}

      {forhold.length > 0 && (
        <div className="mt-3 border-t border-sky-200 pt-3">
          <p className="mb-1 text-xs font-medium text-sky-900/80">For dette tiltaket (fra kildene)</p>
          <RikTekst tekst={forhold.map((f) => `- ${f}`).join("\n")} {...kildeProps} />
        </div>
      )}

      <p className="mt-2 text-[11px] text-sky-900/60">
        Den generelle gebyrteksten er standardinformasjon fra ByggKrav, ikke hentet fra TEK17/SAK10.
      </p>
    </div>
  );
}
