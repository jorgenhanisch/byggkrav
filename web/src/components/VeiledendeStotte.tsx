"use client";

import { Info, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

/**
 * «Veiledende støtte»-knapp i toppfeltet som viser/skjuler forbeholdet i en liten boks.
 * Lukkes med nytt klikk, Escape eller klikk utenfor.
 */
export function VeiledendeStotte() {
  const [apen, setApen] = useState(false);
  const boksId = useId();
  const rot = useRef<HTMLDivElement>(null);
  const knapp = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!apen) return;
    const vedKlikk = (e: PointerEvent) => {
      if (!rot.current?.contains(e.target as Node)) setApen(false);
    };
    const vedTast = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setApen(false);
        knapp.current?.focus();
      }
    };
    document.addEventListener("pointerdown", vedKlikk);
    document.addEventListener("keydown", vedTast);
    return () => {
      document.removeEventListener("pointerdown", vedKlikk);
      document.removeEventListener("keydown", vedTast);
    };
  }, [apen]);

  return (
    // Mobil: boksen plasseres mot toppfeltet (som har position: relative); fra sm: under knappen
    <div ref={rot} className="sm:relative print:hidden">
      <button
        ref={knapp}
        type="button"
        onClick={() => setApen((v) => !v)}
        aria-expanded={apen}
        aria-controls={boksId}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm whitespace-nowrap transition-colors ${
          apen
            ? "border-amber-300 bg-amber-100 text-amber-950"
            : "border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100"
        }`}
      >
        <Info className="size-3.5 shrink-0" aria-hidden />
        Veiledende støtte
      </button>

      <div
        id={boksId}
        role="region"
        aria-label="Forbehold"
        hidden={!apen}
        className="absolute inset-x-4 top-full z-30 mt-2 sm:inset-x-auto sm:right-0 sm:w-[22rem] rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 shadow-lg"
      >
        <div className="flex items-start justify-between gap-3">
          <p className="font-semibold">Veiledende støtte</p>
          <button
            type="button"
            onClick={() => {
              setApen(false);
              knapp.current?.focus();
            }}
            aria-label="Lukk forbeholdet"
            className="-mt-1 -mr-1 rounded-md p-1 text-amber-900/70 hover:bg-amber-100 hover:text-amber-950"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <p className="mt-1.5">
          ByggKrav bygger på TEK17 og SAK10 med DiBKs veiledning, og er ment som veiledende støtte. Verktøyet erstatter
          ikke juridisk eller faglig vurdering, kommunale arealplaner (kommuneplan og reguleringsplaner) eller kommunens
          vedtak.
        </p>
        <p className="mt-2 text-xs text-amber-900/80">
          Andre lover og eldre forskrifter er ikke dekket. Kommunen avgjør konkrete saker.
        </p>
      </div>
    </div>
  );
}
