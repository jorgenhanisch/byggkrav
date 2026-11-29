"use client";

import { LoaderCircle, MapPin, Search, TriangleExclamationPoint } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { gnrBnr, MIN_SOKELENGDE, type AdresseSvar, type Eiendom } from "@/lib/adresse";

const DEBOUNCE_MS = 300;

type Tilstand =
  | { type: "tom" }
  | { type: "laster" }
  | { type: "treff"; adresser: Eiendom[] }
  | { type: "feil"; melding: string };

type Props = {
  onVelg: (eiendom: Eiendom) => void;
  autoFocus?: boolean;
  /** Tettere variant for bruk inne i samtalevisningen. */
  kompakt?: boolean;
};

async function hentAdresser(sok: string, signal: AbortSignal): Promise<AdresseSvar> {
  const res = await fetch(`/api/adresse?sok=${encodeURIComponent(sok)}`, { signal });
  // /api/adresse svarer med { adresser, feil? } også ved feil
  const data = (await res.json().catch(() => null)) as AdresseSvar | null;
  if (!data || !Array.isArray(data.adresser)) {
    return { adresser: [], feil: "Adressesøket er utilgjengelig akkurat nå." };
  }
  return data;
}

/** Søkefelt mot /api/adresse med debounce, søkeknapp og klikkbare treff. */
export function AdresseSok({ onVelg, autoFocus, kompakt }: Props) {
  const [sok, setSok] = useState("");
  const [tilstand, setTilstand] = useState<Tilstand>({ type: "tom" });
  const [aktiv, setAktiv] = useState(-1);
  const [forsok, setForsok] = useState(0);
  const listeId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const q = sok.trim();
  const forKort = q.length < MIN_SOKELENGDE;

  // Debounced søk. Forrige forespørsel avbrytes når brukeren skriver videre.
  useEffect(() => {
    if (forKort) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setTilstand({ type: "laster" });
      try {
        const svar = await hentAdresser(q, ctrl.signal);
        setAktiv(-1);
        setTilstand(svar.feil ? { type: "feil", melding: svar.feil } : { type: "treff", adresser: svar.adresser });
      } catch {
        if (!ctrl.signal.aborted) setTilstand({ type: "feil", melding: "Fikk ikke kontakt med adressesøket." });
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, forKort, forsok]);

  const vis: Tilstand = forKort ? { type: "tom" } : tilstand;
  const treff = vis.type === "treff" ? vis.adresser : [];

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (aktiv >= 0 && treff[aktiv]) return onVelg(treff[aktiv]);
    if (treff.length === 1) return onVelg(treff[0]);
    if (!forKort) setForsok((n) => n + 1); // søk på nytt umiddelbart
    inputRef.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (treff.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAktiv((i) => (i + 1) % treff.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAktiv((i) => (i <= 0 ? treff.length - 1 : i - 1));
    } else if (e.key === "Escape") {
      setAktiv(-1);
    }
  };

  return (
    <div>
      <form onSubmit={onSubmit} role="search" className="flex gap-2">
        <label htmlFor={`${listeId}-input`} className="sr-only">
          Søk etter adresse
        </label>
        <div className="relative min-w-0 flex-1">
          <MapPin
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400"
            aria-hidden
          />
          <input
            ref={inputRef}
            id={`${listeId}-input`}
            type="text"
            inputMode="search"
            autoComplete="off"
            autoFocus={autoFocus}
            value={sok}
            onChange={(e) => setSok(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="F.eks. Storgata 1, Oslo"
            role="combobox"
            aria-expanded={treff.length > 0}
            aria-controls={`${listeId}-liste`}
            aria-activedescendant={aktiv >= 0 ? `${listeId}-${aktiv}` : undefined}
            className={`w-full rounded-xl border border-stone-300 bg-white pr-3 pl-9 text-[15px] placeholder:text-stone-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none ${kompakt ? "py-2" : "py-3"}`}
          />
        </div>
        <button
          type="submit"
          disabled={forKort}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-teal-800 px-4 text-sm font-medium text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400 ${kompakt ? "py-2" : "py-3"}`}
        >
          {vis.type === "laster" ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
          ) : (
            <Search className="size-4" aria-hidden />
          )}
          Søk
        </button>
      </form>

      <div aria-live="polite" className="mt-2">
        {vis.type === "tom" && q.length > 0 && (
          <p className="px-1 text-xs text-stone-500">Skriv minst {MIN_SOKELENGDE} tegn for å søke.</p>
        )}
        {vis.type === "laster" && (
          <p className="flex items-center gap-2 px-1 text-sm text-stone-500">
            <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
            Søker i Kartverkets adresseregister …
          </p>
        )}
        {vis.type === "feil" && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <TriangleExclamationPoint className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p className="flex-1">
              {vis.melding} Du kan prøve igjen, eller bruke tjenesten uten adresse.
            </p>
            <button
              type="button"
              onClick={() => setForsok((n) => n + 1)}
              className="shrink-0 rounded-md border border-amber-300 bg-white px-2 py-0.5 text-xs font-medium hover:bg-amber-100"
            >
              Prøv igjen
            </button>
          </div>
        )}
        {vis.type === "treff" && treff.length === 0 && (
          <p className="px-1 text-sm text-stone-500">Fant ingen adresser. Sjekk stavemåten, eller legg til poststed.</p>
        )}
      </div>

      {treff.length > 0 && (
        <ul
          id={`${listeId}-liste`}
          role="listbox"
          aria-label="Adressetreff"
          className="divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200 bg-white"
        >
          {treff.map((a, i) => {
            const matrikkel = gnrBnr(a);
            return (
              <li key={`${a.kommunenummer}-${a.adressetekst}-${a.postnummer}-${i}`} role="presentation">
                <button
                  type="button"
                  id={`${listeId}-${i}`}
                  role="option"
                  aria-selected={i === aktiv}
                  onClick={() => onVelg(a)}
                  onMouseEnter={() => setAktiv(i)}
                  className={`flex w-full items-start gap-3 px-3.5 py-2.5 text-left ${i === aktiv ? "bg-teal-50" : "hover:bg-stone-50"}`}
                >
                  <MapPin className="mt-0.5 size-4 shrink-0 text-teal-700" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium text-stone-900">{a.adressetekst}</span>
                    <span className="block truncate text-xs text-stone-500">
                      {[a.postnummer, a.poststed].filter(Boolean).join(" ")}
                      {a.kommunenavn && ` · ${a.kommunenavn} kommune`}
                    </span>
                  </span>
                  {matrikkel && (
                    <span className="mt-0.5 shrink-0 rounded bg-stone-100 px-1.5 py-0.5 text-[11px] whitespace-nowrap text-stone-600 tabular-nums">
                      {matrikkel}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
