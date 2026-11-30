"use client";

import { useChat } from "@ai-sdk/react";
import { HardHat, LoaderCircle, RotateCcw, SendHorizontal, Square, TriangleExclamationPoint } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";

import type { Eiendom } from "@/lib/adresse";
import type { SvarForEksport } from "@/lib/eksport";
import { finnTagger, type Kilde, type RegelverkUIMessage, type Soknadsplikt } from "@/lib/regelverk";
import { EiendomLinje } from "./EiendomLinje";
import { Startskjerm } from "./Startskjerm";
import { Hurtigeksempler } from "./Hurtigeksempler";
import { KildePanel } from "./KildePanel";
import { AssistentSvar } from "./AssistentSvar";
import { SvarHandlinger } from "./SvarHandlinger";
import { Utskriftsrapport } from "./Utskriftsrapport";
import { VeiledendeStotte } from "./VeiledendeStotte";

function kilderFra(melding: RegelverkUIMessage): Kilde[] {
  for (const del of melding.parts) {
    if (del.type === "data-kilder") return del.data;
  }
  return [];
}

function tekstFra(melding: RegelverkUIMessage): string {
  return melding.parts.map((d) => (d.type === "text" ? d.text : "")).join("");
}

function eiendomFra(melding: RegelverkUIMessage): Eiendom | undefined {
  for (const del of melding.parts) {
    if (del.type === "data-eiendom") return del.data;
  }
  return undefined;
}

function soknadspliktFra(melding: RegelverkUIMessage): Soknadsplikt | undefined {
  for (const del of melding.parts) {
    if (del.type === "data-soknadsplikt") return del.data;
  }
  return undefined;
}

/** All tekst som kan inneholde [[id]]-tagger: søknadsplikt-kortet først, deretter svaret. */
function taggbarTekst(melding: RegelverkUIMessage): string {
  const s = soknadspliktFra(melding);
  return [s?.begrunnelse, ...(s?.gebyrforhold ?? []), tekstFra(melding)].filter(Boolean).join("\n");
}

/** Brukerens spørsmål som et assistentsvar besvarer (nærmeste brukermelding før det). */
function sporsmalFor(messages: RegelverkUIMessage[], indeks: number): string {
  for (let i = indeks - 1; i >= 0; i--) {
    if (messages[i].role === "user") return tekstFra(messages[i]);
  }
  return "";
}

function svarForEksport(messages: RegelverkUIMessage[], indeks: number, dato: Date): SvarForEksport {
  const m = messages[indeks];
  return {
    sporsmal: sporsmalFor(messages, indeks),
    tekst: tekstFra(m),
    kilder: kilderFra(m),
    soknadsplikt: soknadspliktFra(m),
    eiendom: eiendomFra(m),
    dato,
  };
}

export function ByggKravApp() {
  const { messages, sendMessage, status, stop, error, regenerate, setMessages } = useChat<RegelverkUIMessage>();
  const [input, setInput] = useState("");
  const [valgt, setValgt] = useState<Kilde | null>(null);
  // Steg 1 (startskjerm) er ferdig når brukeren har valgt eiendom eller gått videre uten adresse
  const [startet, setStartet] = useState(false);
  const [eiendom, setEiendom] = useState<Eiendom | null>(null);

  // Utskrift: hvilket svar som skrives ut (null = siste ferdige) og tidspunktet i rapporten
  const [utskriftId, setUtskriftId] = useState<string | null>(null);
  // Settes først ved klikk eller «beforeprint» (Cache Components tillater ikke new Date() ved prerendering)
  const [utskriftDato, setUtskriftDato] = useState<Date | null>(null);
  // Sann mens window.print() kjører fra «Skriv ut / PDF»-knappen
  const utskriftFraKnapp = useRef(false);

  const chatSlutt = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  const opptatt = status === "submitted" || status === "streaming";

  // Kilder fra siste assistentsvar: sitert (i rekkefølge) og øvrige hentede
  const { siterte, andre } = useMemo(() => {
    const siste = [...messages].reverse().find((m) => m.role === "assistant");
    if (!siste) return { siterte: [], andre: [] };
    const kilder = kilderFra(siste);
    const ids = finnTagger(taggbarTekst(siste));
    const siterte = ids.map((id) => kilder.find((k) => k.id === id)).filter((k): k is Kilde => !!k);
    const andre = kilder.filter((k) => !ids.includes(k.id));
    return { siterte, andre };
  }, [messages]);

  useEffect(() => {
    chatSlutt.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, status]);

  // Ferdig svar = har tekst og strømmer ikke lenger
  const erFerdig = (i: number) =>
    messages[i]?.role === "assistant" && !!tekstFra(messages[i]) && !(opptatt && i === messages.length - 1);

  // Svaret som vises i utskriftsrapporten: det valgte, ellers siste ferdige (også for Ctrl/Cmd+P)
  const rapport = useMemo(() => {
    if (!utskriftDato) return null;
    let indeks = utskriftId ? messages.findIndex((m) => m.id === utskriftId) : -1;
    if (indeks < 0) {
      for (let i = messages.length - 1; i >= 0; i--) {
        if (messages[i].role === "assistant" && tekstFra(messages[i]) && !(opptatt && i === messages.length - 1)) {
          indeks = i;
          break;
        }
      }
    }
    return indeks >= 0 ? svarForEksport(messages, indeks, utskriftDato) : null;
  }, [messages, utskriftId, utskriftDato, opptatt]);

  // Ctrl/Cmd+P: nettleseren sender «beforeprint» som en egen hendelse, utenfor Reacts rendring, så
  // flushSync er trygt her. Det trengs fordi rapporten må være i DOM-en før nettleseren tar
  // utskriftsbildet; en utsatt oppdatering (microtask/setTimeout) kommer for sent.
  // Når utskriften startes fra knappen, er state allerede oppdatert i skrivUt, og vi hopper over.
  useEffect(() => {
    const før = () => {
      if (utskriftFraKnapp.current) return;
      flushSync(() => setUtskriftDato(new Date()));
    };
    const etter = () => setUtskriftId(null);
    window.addEventListener("beforeprint", før);
    window.addEventListener("afterprint", etter);
    return () => {
      window.removeEventListener("beforeprint", før);
      window.removeEventListener("afterprint", etter);
    };
  }, []);

  // «Skriv ut / PDF»: render rapporten for valgt svar synkront i klikkhåndtereren, og åpne
  // utskriftsdialogen derfra – ikke fra en effekt. window.print() sender «beforeprint» synkront,
  // og fra en effekt ville det skjedd mens React fortsatt er i commit-fasen.
  const skrivUt = (id: string) => {
    flushSync(() => {
      setUtskriftId(id);
      setUtskriftDato(new Date());
    });
    utskriftFraKnapp.current = true;
    try {
      window.print();
    } finally {
      utskriftFraKnapp.current = false;
    }
  };

  // Valgt eiendom sendes med hver forespørsel til /api/chat
  const body = () => (eiendom ? { eiendom } : {});

  const send = (tekst: string) => {
    const t = tekst.trim();
    if (!t || opptatt) return;
    sendMessage({ text: t }, { body: body() });
    setInput("");
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(input);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send(input);
    }
  };

  const velgKilde = (kilde: Kilde) => {
    setValgt(kilde);
    // På mobil ligger kildepanelet under chatten – rull dit
    if (window.matchMedia("(max-width: 1023px)").matches) {
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Ny samtale beholder valgt eiendom
  const nyttSporsmal = () => {
    stop();
    setMessages([]);
    setValgt(null);
    setInput("");
  };

  const tilStart = () => {
    nyttSporsmal();
    setEiendom(null);
    setStartet(false);
  };

  const visStart = !startet && messages.length === 0;

  return (
    <>
      <div
        className={`flex min-h-dvh flex-col bg-stone-100 text-stone-900 lg:h-dvh ${rapport && !visStart ? "print:hidden" : ""}`}
      >
        {/* Topplinje */}
        <header className="border-b border-stone-200 bg-white">
          <h1 className="sr-only">ByggKrav – krav i TEK17 og SAK10</h1>
          <div className="relative flex items-center gap-3 px-4 py-3 sm:px-6">
            <button
              type="button"
              onClick={tilStart}
              disabled={visStart}
              aria-label="ByggKrav – til startsiden"
              className="flex min-w-0 items-center gap-3 rounded-lg text-left disabled:cursor-default"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-800 text-white">
                <HardHat className="size-5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-lg leading-tight font-bold tracking-tight">
                  Bygg<span className="text-amber-600">Krav</span>
                </span>
                <span className="block truncate text-xs text-stone-500">
                  Oppslagsverk og sjekklister for TEK17 og SAK10
                </span>
              </span>
            </button>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {/* Forbeholdet ligger bak denne knappen (vises alltid, også på startskjermen) */}
              <VeiledendeStotte />
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={nyttSporsmal}
                  aria-label="Ny samtale"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-sm whitespace-nowrap text-stone-700 hover:bg-stone-50"
                >
                  <RotateCcw className="size-3.5" aria-hidden />
                  <span className="hidden sm:inline">Ny samtale</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {visStart ? (
          <Startskjerm
            onVelgEiendom={(e) => {
              setEiendom(e);
              setStartet(true);
            }}
            onUtenAdresse={() => setStartet(true)}
          />
        ) : (
          <main className="grid flex-1 grid-cols-[minmax(0,1fr)] lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            {/* Venstre: chat */}
            <section aria-label="Samtale" className="flex min-w-0 flex-col lg:min-h-0 lg:border-r lg:border-stone-200">
              <EiendomLinje eiendom={eiendom} onEndre={setEiendom} />
              <div className="flex-1 px-4 py-6 sm:px-6 lg:overflow-y-auto">
                <div className="mx-auto max-w-2xl space-y-6">
                  {messages.length === 0 ? (
                    <Velkommen onVelg={send} />
                  ) : (
                    messages.map((m, i) => {
                      const tekst = tekstFra(m);
                      if (m.role === "user") {
                        return (
                          <div key={m.id} className="flex justify-end">
                            <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-teal-800 px-4 py-2.5 text-[15px] whitespace-pre-wrap text-white">
                              {tekst}
                            </p>
                          </div>
                        );
                      }
                      const strommer = status === "streaming" && i === messages.length - 1;
                      const soknadsplikt = soknadspliktFra(m);
                      return (
                        <div
                          key={m.id}
                          className="rounded-2xl rounded-bl-sm border border-stone-200 bg-white px-5 py-4 text-[15px] text-stone-800 shadow-sm"
                        >
                          {tekst || soknadsplikt ? (
                            <AssistentSvar
                              tekst={tekst}
                              kilder={kilderFra(m)}
                              soknadsplikt={soknadsplikt}
                              eiendom={eiendomFra(m)}
                              valgtId={valgt?.id}
                              onVelgKilde={velgKilde}
                              strommer={strommer}
                            />
                          ) : (
                            <Henter />
                          )}
                          {erFerdig(i) && (
                            <div className="mt-4">
                              <SvarHandlinger
                                lagSvar={() => svarForEksport(messages, i, new Date())}
                                onSkrivUt={() => skrivUt(m.id)}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}

                  {status === "submitted" && messages[messages.length - 1]?.role === "user" && (
                    <div className="rounded-2xl rounded-bl-sm border border-stone-200 bg-white px-5 py-4 shadow-sm">
                      <Henter />
                    </div>
                  )}

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
                    >
                      <TriangleExclamationPoint className="mt-0.5 size-4 shrink-0" aria-hidden />
                      <div className="flex-1">
                        <p className="font-medium">Noe gikk galt under henting av svaret.</p>
                        <p className="mt-0.5 text-red-800/80">Sjekk tilkoblingen og prøv igjen.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => regenerate({ body: body() })}
                        className="rounded-md border border-red-300 bg-white px-2.5 py-1 text-xs font-medium hover:bg-red-100"
                      >
                        Prøv igjen
                      </button>
                    </div>
                  )}
                  <div ref={chatSlutt} />
                </div>
              </div>

              {/* Inndata */}
              <div className="border-t border-stone-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
                <div className="mx-auto max-w-2xl space-y-2.5">
                  {messages.length > 0 && <Hurtigeksempler onVelg={send} deaktivert={opptatt} kompakt />}
                  <form onSubmit={onSubmit} className="flex items-end gap-2">
                    <label htmlFor="sporsmal" className="sr-only">
                      Beskriv byggejobben eller still et spørsmål
                    </label>
                    <textarea
                      id="sporsmal"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={onKeyDown}
                      rows={2}
                      placeholder="Beskriv byggejobben, f.eks. «Kan jeg innrede loftet til soverom?»"
                      className="max-h-40 min-h-[3rem] flex-1 resize-y rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-[15px] placeholder:text-stone-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
                    />
                    {opptatt ? (
                      <button
                        type="button"
                        onClick={() => stop()}
                        aria-label="Stopp svaret"
                        className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-stone-800 text-white hover:bg-stone-700"
                      >
                        <Square className="size-4 fill-current" aria-hidden />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={!input.trim()}
                        aria-label="Send spørsmål"
                        className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-stone-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400"
                      >
                        <SendHorizontal className="size-5" aria-hidden />
                      </button>
                    )}
                  </form>
                  <p className="text-center text-[11px] text-stone-500">
                    Enter sender · Shift+Enter gir ny linje · Svarene er veiledende og må kontrolleres mot kildene
                  </p>
                </div>
              </div>
            </section>

            {/* Høyre: kilder */}
            <aside
              ref={panelRef}
              aria-label="Kilder"
              className="min-w-0 scroll-mt-4 border-t border-stone-200 bg-stone-50 px-4 py-6 sm:px-6 lg:min-h-0 lg:overflow-y-auto lg:border-t-0"
            >
              <KildePanel valgt={valgt} siterte={siterte} andre={andre} onVelg={velgKilde} />
            </aside>
          </main>
        )}
      </div>
      {rapport && !visStart && <Utskriftsrapport svar={rapport} />}
    </>
  );
}

function Velkommen({ onVelg }: { onVelg: (sporsmal: string) => void }) {
  return (
    <div className="py-4">
      <h2 className="text-2xl font-bold tracking-tight text-stone-900">Hvilke krav gjelder for byggejobben din?</h2>
      <p className="mt-2 max-w-xl text-stone-600">
        Beskriv tiltaket, så finner ByggKrav de relevante paragrafene i TEK17 og SAK10 og lager en sjekkliste. Hvert
        krav har en kildehenvisning du kan klikke på for å lese forskriftsteksten og DiBKs veiledning.
      </p>
      <p className="mt-6 mb-3 text-xs font-semibold tracking-wide text-stone-500 uppercase">Prøv et eksempel</p>
      <Hurtigeksempler onVelg={onVelg} />
    </div>
  );
}

function Henter() {
  return (
    <p className="flex items-center gap-2 text-sm text-stone-500">
      <LoaderCircle className="size-4 animate-spin" aria-hidden />
      Søker i TEK17 og SAK10 …
    </p>
  );
}
