import { MapPinned } from "lucide-react";

import { gnrBnr, type Eiendom } from "@/lib/adresse";

/**
 * Fast påminnelse under svaret når en eiendom er valgt. Dette er standardtekst fra appen,
 * ikke fra modellen, slik at kommunen alltid blir nevnt riktig – uten oppdiktet planinnhold.
 */
export function LokaleForhold({ eiendom }: { eiendom: Eiendom }) {
  const kommune = eiendom.kommunenavn
    ? `${eiendom.kommunenavn} kommune`
    : `kommunen (kommunenr. ${eiendom.kommunenummer})`;
  const matrikkel = gnrBnr(eiendom);
  return (
    <aside
      aria-label="Lokale forhold"
      className="rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-700"
    >
      <div className="flex items-start gap-2">
        <MapPinned className="mt-0.5 size-4 shrink-0 text-teal-700" aria-hidden />
        <p className="min-w-0">
          <span className="block font-semibold text-stone-900">Lokale forhold for {eiendom.adressetekst}</span>
          <span className="block text-xs text-stone-500">
            {kommune}
            {matrikkel && ` · ${matrikkel}`}
          </span>
        </p>
      </div>
      <p className="mt-1.5">
        Kravene over er nasjonale regler i TEK17 og SAK10. De må vurderes opp mot kommuneplanens arealdel,
        reguleringsplan og eventuelle andre planbestemmelser som gjelder eiendommen. Saksbehandlingsgebyret følger
        gebyrforskriften i {kommune}.
      </p>
      <p className="mt-1.5 text-xs text-stone-500">
        ByggKrav har ikke tilgang til planer eller gebyrsatser for eiendommen. Sjekk kommunens planinnsyn, eller kontakt{" "}
        {kommune}.
      </p>
    </aside>
  );
}
