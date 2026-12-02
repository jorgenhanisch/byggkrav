"use client";

import { MapPinned, MapPinOff, MapPinPlus, Pencil, X } from "lucide-react";
import { useState } from "react";

import { gnrBnr, type Eiendom } from "@/lib/adresse";
import { AdresseSok } from "./AdresseSok";

type Props = {
  eiendom: Eiendom | null;
  onEndre: (eiendom: Eiendom | null) => void;
};

/** Kompakt linje øverst i samtalen med aktiv eiendom, eller «Uten valgt adresse». */
export function EiendomLinje({ eiendom, onEndre }: Props) {
  const [sokApen, setSokApen] = useState(false);

  const velg = (e: Eiendom) => {
    onEndre(e);
    setSokApen(false);
  };

  const knapp =
    "inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900";

  const matrikkel = eiendom ? gnrBnr(eiendom) : null;

  return (
    <div id="adressline" className="border-b border-stone-200 px-4 py-2 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center gap-2.5">
          {eiendom ? (
            <>
              <MapPinned className="size-4 shrink-0 text-teal-700" aria-hidden />
              <p className="min-w-0 flex-1 truncate text-sm">
                <span className="sr-only">Valgt eiendom: </span>
                <span className="font-medium text-stone-900">{eiendom.adressetekst}</span>
                <span className="text-stone-500">
                  {eiendom.kommunenavn && ` · ${eiendom.kommunenavn} kommune`}
                  {matrikkel && ` · ${matrikkel}`}
                </span>
              </p>
              <button type="button" onClick={() => setSokApen((v) => !v)} aria-expanded={sokApen} className={knapp}>
                <Pencil className="size-3" aria-hidden />
                Bytt
              </button>
              <button
                type="button"
                onClick={() => {
                  onEndre(null);
                  setSokApen(false);
                }}
                className={knapp}
                aria-label="Fjern valgt adresse"
              >
                <X className="size-3.5" aria-hidden />
                <span className="hidden sm:inline">Fjern</span>
              </button>
            </>
          ) : (
            <>
              <MapPinOff className="size-4 shrink-0 text-stone-400" aria-hidden />
              <p className="min-w-0 flex-1 truncate text-sm text-stone-500">Uten valgt adresse</p>
              <button
                type="button"
                onClick={() => setSokApen((v) => !v)}
                aria-expanded={sokApen}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100"
              >
                <MapPinPlus className="size-3.5" aria-hidden />
                Legg til adresse
              </button>
            </>
          )}
        </div>

        {sokApen && (
          <div className="mt-2 pb-1">
            <AdresseSok onVelg={velg} autoFocus kompakt />
            <div className="mt-1.5 flex justify-end">
              <button type="button" onClick={() => setSokApen(false)} className={knapp}>
                Avbryt
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
