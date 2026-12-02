"use client";

import { ArrowRight, Landmark, MapPinned } from "lucide-react";

import type { Eiendom } from "@/lib/adresse";
import { AdresseSok } from "./AdresseSok";

type Props = {
  onVelgEiendom: (eiendom: Eiendom) => void;
  onUtenAdresse: () => void;
};

/** Første steg: velg eiendom via adressesøk, eller gå rett til samtalen uten adresse. */
export function Startskjerm({ onVelgEiendom, onUtenAdresse }: Props) {
  return (
    <main className="flex flex-1 justify-center px-4 py-8 sm:px-6 sm:py-14">
      <div className="w-full max-w-xl">
        <p className="text-xs font-semibold tracking-wide text-teal-800 uppercase">Steg 1 av 2</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
          Hvilke krav gjelder for byggejobben din?
        </h2>
        <p className="mt-2 text-stone-600">
          Velg eiendommen tiltaket gjelder, så tar ByggKrav med kommune og gnr/bnr når TEK17 og SAK10 vurderes. Du
          kan også starte uten adresse.
        </p>

        <section
          aria-labelledby="start-eiendom"
          className="mt-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
              <MapPinned className="size-5" aria-hidden />
            </div>
            <div className="min-w-0">
              <h3 id="start-eiendom" className="text-lg font-semibold text-stone-900">
                Start med eiendom / adresse
              </h3>
              <p className="text-sm text-stone-600">Søk i Kartverkets adresseregister.</p>
            </div>
          </div>

          <div className="mt-4">
            <AdresseSok onVelg={onVelgEiendom} autoFocus />
          </div>

          <p id="planoppslag" className="mt-4 flex items-start gap-2 text-xs text-stone-500">
            <Landmark className="mt-px size-3.5 shrink-0" aria-hidden />
            Adressen brukes til oppslag i kommunens planer og gebyrforskrift. ByggKrav har ikke tilgang til reguleringsplaner eller kommunale gebyrsatser.
          </p>
        </section>

        <div className="mt-5 flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
          <p className="text-sm text-stone-500">Har du et generelt spørsmål?</p>
          <button
            type="button"
            onClick={onUtenAdresse}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-800 shadow-sm hover:border-stone-400 hover:bg-stone-50 sm:w-auto"
          >
            Bruk tjenesten uten adresse
            <ArrowRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </main>
  );
}
