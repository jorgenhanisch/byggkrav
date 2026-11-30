import {
  ANSVARSFRASKRIVELSE,
  datoTekst,
  eiendomTekst,
  erstattTagger,
  gebyrTekst,
  referanse,
  siterteKilder,
  type SvarForEksport,
} from "@/lib/eksport";
import { ANSVARSRETT_TEKST, SOKNADSPLIKT_TEKST } from "@/lib/regelverk";
import { RikTekst } from "./RikTekst";

const STATUSFARGE = {
  ja: "border-rose-400 bg-rose-50",
  unntatt: "border-emerald-400 bg-emerald-50",
  avklares: "border-amber-400 bg-amber-50",
} as const;

/**
 * Ren A4-rapport for ett assistentsvar. Skjult på skjerm, vist ved utskrift (print:block).
 * [[id]]-tagger er erstattet med lesbare referanser, og kildene listes med lenke til dibk.no.
 */
export function Utskriftsrapport({ svar }: { svar: SvarForEksport }) {
  const s = svar.soknadsplikt;
  const siterte = siterteKilder(svar);
  const ren = (t: string) => erstattTagger(t, svar.kilder);
  const kommune = svar.eiendom?.kommunenavn ? `${svar.eiendom.kommunenavn} kommune` : "kommunen";

  return (
    <article className="utskrift hidden text-[10.5pt] leading-relaxed text-black print:block">
      <header className="mb-5 flex items-end justify-between border-b-2 border-teal-800 pb-2">
        <div>
          <p className="text-[18pt] leading-none font-bold">
            Bygg<span className="text-amber-600">Krav</span>
          </p>
          <p className="mt-1 text-[9pt] text-stone-600">Veiledende vurdering etter TEK17 og SAK10</p>
        </div>
        <p className="text-right text-[9pt] text-stone-600">{datoTekst(svar.dato)}</p>
      </header>

      <dl className="mb-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[10pt]">
        <dt className="font-semibold">Eiendom</dt>
        <dd>{svar.eiendom ? eiendomTekst(svar.eiendom) : "Ikke valgt"}</dd>
        <dt className="font-semibold">Spørsmål</dt>
        <dd className="whitespace-pre-wrap">{svar.sporsmal.trim()}</dd>
      </dl>

      {s && (
        <section className={`seksjon mb-5 rounded border-l-4 px-4 py-3 ${STATUSFARGE[s.status]}`}>
          <h2 className="text-[12pt] font-bold">{SOKNADSPLIKT_TEKST[s.status].etikett}</h2>
          <p className="text-[9.5pt] text-stone-700">{SOKNADSPLIKT_TEKST[s.status].undertekst}</p>
          {s.ansvarsrett && <p className="mt-1.5 text-[9.5pt] font-medium">{ANSVARSRETT_TEKST[s.ansvarsrett]}</p>}
          {s.begrunnelse && <p className="mt-1.5">{ren(s.begrunnelse)}</p>}
          {s.gebyrforhold.length > 0 && (
            <ul className="mt-1.5 list-disc pl-5">
              {s.gebyrforhold.map((g, i) => (
                <li key={i}>{ren(g)}</li>
              ))}
            </ul>
          )}
          <p className="mt-2 border-t border-black/10 pt-2 text-[9.5pt]">
            <strong>Kommunalt gebyr:</strong> {gebyrTekst(s)}
          </p>
        </section>
      )}

      <section className="mb-5">
        <h2 className="mb-2 border-b border-stone-300 pb-1 text-[12pt] font-bold">Vurdering</h2>
        <RikTekst tekst={ren(svar.tekst)} />
      </section>

      {svar.eiendom && (
        <section className="seksjon mb-5">
          <h2 className="mb-1 text-[11pt] font-bold">Lokale forhold</h2>
          <p>
            Kravene over er nasjonale regler. De må vurderes opp mot kommuneplanens arealdel, reguleringsplan og andre
            planbestemmelser for eiendommen. Gebyret følger gebyrforskriften i {kommune}.
          </p>
        </section>
      )}

      {siterte.length > 0 && (
        <section className="seksjon mb-5">
          <h2 className="mb-2 border-b border-stone-300 pb-1 text-[12pt] font-bold">Kildeoversikt</h2>
          <ol className="space-y-1.5 text-[9.5pt]">
            {siterte.map((k) => (
              <li key={k.id} className="grid grid-cols-[7.5rem_1fr] gap-2">
                <span className="font-semibold">{referanse(k)}</span>
                <span>
                  {k.tittel}
                  <br />
                  <span className="text-[8.5pt] break-all text-stone-600">{k.kilde_url}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <footer className="seksjon mt-6 border-t border-stone-300 pt-2 text-[8.5pt] text-stone-600">
        <p>
          <strong>Forbehold:</strong> {ANSVARSFRASKRIVELSE}
        </p>
      </footer>
    </article>
  );
}
