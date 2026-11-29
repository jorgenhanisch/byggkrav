import { BookOpen, ExternalLink, FileText, ListChecks, Scale } from "lucide-react";

import type { Kilde } from "@/lib/regelverk";
import { RikTekst } from "./RikTekst";

type Props = {
  valgt: Kilde | null;
  /** Kilder som er sitert med [[id]] i siste svar, i rekkefølge. */
  siterte: Kilde[];
  /** Kilder som ble hentet til siste svar, men ikke sitert. */
  andre: Kilde[];
  onVelg: (kilde: Kilde) => void;
};

export function KildePanel({ valgt, siterte, andre, onVelg }: Props) {
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="valgt-kilde">
        <h2 id="valgt-kilde" className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wide text-stone-500 uppercase">
          <Scale className="size-4" aria-hidden />
          Valgt paragraf
        </h2>
        {valgt ? <KildeDetalj kilde={valgt} /> : <TomtValg harKilder={siterte.length + andre.length > 0} />}
      </section>

      <section aria-labelledby="brukte-kilder">
        <h2 id="brukte-kilder" className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wide text-stone-500 uppercase">
          <ListChecks className="size-4" aria-hidden />
          Kilder i siste svar
        </h2>
        {siterte.length + andre.length === 0 ? (
          <p className="text-sm text-stone-500">Ingen kilder ennå. Still et spørsmål for å hente relevante paragrafer.</p>
        ) : (
          <div className="space-y-4">
            {siterte.length > 0 && <KildeListe kilder={siterte} valgtId={valgt?.id} onVelg={onVelg} />}
            {andre.length > 0 && (
              <div>
                <p className="mb-2 text-xs text-stone-500">
                  Hentet, men ikke sitert i svaret ({andre.length})
                </p>
                <KildeListe kilder={andre} valgtId={valgt?.id} onVelg={onVelg} dempet />
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function KildeDetalj({ kilde }: { kilde: Kilde }) {
  return (
    <article className="rounded-xl border border-stone-200 bg-white shadow-sm">
      <header className="border-b border-stone-200 px-5 py-4">
        <p className="text-xs font-medium text-teal-800">{kilde.forskrift}</p>
        <h3 className="mt-0.5 text-lg leading-snug font-semibold text-stone-900">
          {kilde.paragraf} {kilde.tittel}
        </h3>
        <a
          href={kilde.kilde_url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-teal-800 underline decoration-teal-300 underline-offset-2 hover:decoration-teal-800"
        >
          Les på dibk.no
          <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </header>

      <div className="px-5 py-4">
        <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-stone-900">
          <FileText className="size-4 text-stone-500" aria-hidden />
          Forskriftstekst
        </h4>
        <div className="text-[15px] text-stone-800">
          <RikTekst tekst={kilde.lovtekst} />
        </div>
      </div>

      {kilde.veiledning && (
        <details open className="group border-t border-stone-200 bg-stone-50/70 px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-stone-900">
            <BookOpen className="size-4 text-stone-500" aria-hidden />
            Veiledning fra DiBK
            <span className="ml-auto text-xs font-normal text-stone-500 group-open:hidden">Vis</span>
            <span className="ml-auto hidden text-xs font-normal text-stone-500 group-open:inline">Skjul</span>
          </summary>
          <div className="mt-3 text-sm text-stone-700">
            <RikTekst tekst={kilde.veiledning} />
          </div>
        </details>
      )}
    </article>
  );
}

function KildeListe({
  kilder,
  valgtId,
  onVelg,
  dempet,
}: {
  kilder: Kilde[];
  valgtId?: string;
  onVelg: (k: Kilde) => void;
  dempet?: boolean;
}) {
  return (
    <ul className="space-y-1.5">
      {kilder.map((k) => {
        const aktiv = k.id === valgtId;
        return (
          <li key={k.id}>
            <button
              type="button"
              onClick={() => onVelg(k)}
              aria-current={aktiv}
              className={`flex w-full items-baseline gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-amber-500 ${
                aktiv
                  ? "border-teal-800 bg-teal-50"
                  : dempet
                    ? "border-transparent text-stone-600 hover:bg-stone-100"
                    : "border-stone-200 bg-white hover:border-teal-300"
              }`}
            >
              <span className="shrink-0 font-medium text-teal-900">
                {k.forskrift} {k.paragraf}
              </span>
              <span className="min-w-0 truncate">{k.tittel}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function TomtValg({ harKilder }: { harKilder: boolean }) {
  return (
    <div className="rounded-xl border border-dashed border-stone-300 px-5 py-8 text-center text-sm text-stone-500">
      <BookOpen className="mx-auto mb-2 size-6 text-stone-400" aria-hidden />
      {harKilder
        ? "Klikk på en kildehenvisning i svaret eller i listen under for å lese forskriftsteksten og veiledningen."
        : "Her vises forskriftstekst og veiledning for paragrafene svaret bygger på."}
    </div>
  );
}
