import {
  CircleCheck,
  CircleQuestionMark,
  FileExclamationPoint,
  HardHat,
  Landmark,
  User,
  type LucideIcon,
} from "lucide-react";

import type { AnsvarsrettStatus, Kilde, Soknadsplikt, SoknadspliktStatus } from "@/lib/regelverk";
import { RikTekst } from "./RikTekst";

type KildeProps = {
  kilder: Kilde[];
  valgtId?: string | null;
  onVelgKilde?: (kilde: Kilde) => void;
  strommer?: boolean;
};

const STATUS: Record<
  SoknadspliktStatus,
  { etikett: string; undertekst: string; ikon: LucideIcon; ramme: string; topp: string; ikonFarge: string }
> = {
  ja: {
    etikett: "Søknadsplikt: Ja",
    undertekst: "Krever søknad og tillatelse fra kommunen",
    ikon: FileExclamationPoint,
    ramme: "border-rose-300",
    topp: "bg-rose-50 text-rose-950",
    ikonFarge: "bg-rose-600 text-white",
  },
  unntatt: {
    etikett: "Søknadsplikt: Unntatt",
    undertekst: "Søknadsfritt – forutsatt at vilkårene er oppfylt",
    ikon: CircleCheck,
    ramme: "border-emerald-300",
    topp: "bg-emerald-50 text-emerald-950",
    ikonFarge: "bg-emerald-600 text-white",
  },
  avklares: {
    etikett: "Søknadsplikt: Må avklares",
    undertekst: "Avhenger av opplysninger som mangler – eller av kommunens vurdering",
    ikon: CircleQuestionMark,
    ramme: "border-amber-300",
    topp: "bg-amber-50 text-amber-950",
    ikonFarge: "bg-amber-500 text-stone-950",
  },
};

const ANSVARSRETT: Record<AnsvarsrettStatus, { tekst: string; ikon: LucideIcon }> = {
  ja: { tekst: "Krever ansvarlige foretak (ansvarsrett)", ikon: HardHat },
  nei: { tekst: "Kan forestås av tiltakshaver selv", ikon: User },
  avklares: { tekst: "Krav om ansvarsrett må avklares", ikon: CircleQuestionMark },
};

export function SoknadspliktKort({ vurdering, ...kildeProps }: KildeProps & { vurdering: Soknadsplikt }) {
  const { status, ansvarsrett, begrunnelse, gebyrforhold } = vurdering;
  const s = STATUS[status];
  const Ikon = s.ikon;
  const a = ansvarsrett ? ANSVARSRETT[ansvarsrett] : null;

  return (
    <section aria-label={s.etikett} className={`overflow-hidden rounded-xl border-2 ${s.ramme}`}>
      <header className={`flex items-center gap-3 px-4 py-3 ${s.topp}`}>
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${s.ikonFarge}`}>
          <Ikon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-base leading-tight font-bold">{s.etikett}</p>
          <p className="text-xs opacity-80">{s.undertekst}</p>
        </div>
      </header>

      <div className="space-y-3 bg-white px-4 py-3">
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
    </section>
  );
}

/**
 * Fast forklaring om kommunalt saksbehandlingsgebyr, pluss tiltaksspesifikke forhold fra vurderingen. Teksten er skrevet av appen,
 * ikke av modellen, fordi plan- og bygningsloven § 33-1 ikke er blant kildene.
 */
export function GebyrBoks({ status, forhold, ...kildeProps }: KildeProps & { status: SoknadspliktStatus; forhold: string[] }) {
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
            Etter plan- og bygningsloven § 33-1 fastsetter hver kommune gebyrene i sin egen gebyrforskrift, og
            gebyrene kan ikke overstige kommunens nødvendige kostnader for saksbehandlingen (
            <em>selvkostprinsippet</em>).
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

      <p className="mt-2 text-[11px] text-sky-900/60">Den generelle gebyrteksten er standardinformasjon fra ByggKrav, ikke hentet fra TEK17/SAK10.</p>
    </div>
  );
}
