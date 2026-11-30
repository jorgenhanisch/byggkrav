"use client";

import { Check, Copy, Mail, Printer, Share2, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { delingstekst, epost, mailtoUrl, rapportTekst, smsUrl, type SvarForEksport } from "@/lib/eksport";

type Props = {
  /** Lager eksportgrunnlaget ved klikk (med dato for klikket). */
  lagSvar: () => SvarForEksport;
  onSkrivUt: () => void;
};

async function kopier(tekst: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(tekst);
    return true;
  } catch {
    // Reserve for eldre nettlesere / ikke-sikre kontekster
    try {
      const felt = document.createElement("textarea");
      felt.value = tekst;
      felt.setAttribute("readonly", "");
      felt.style.position = "fixed";
      felt.style.opacity = "0";
      document.body.appendChild(felt);
      felt.select();
      const ok = document.execCommand("copy");
      felt.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

const erMobil = () => window.matchMedia("(pointer: coarse)").matches;

/** Kompakte handlingsknapper under et ferdig assistentsvar. */
export function SvarHandlinger({ lagSvar, onSkrivUt }: Props) {
  const [bekreftelse, setBekreftelse] = useState<{ knapp: "kopier" | "del"; tekst: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const bekreft = (knapp: "kopier" | "del", tekst: string) => {
    setBekreftelse({ knapp, tekst });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setBekreftelse(null), 2200);
  };

  const onKopier = async () => {
    const ok = await kopier(rapportTekst(lagSvar()));
    bekreft("kopier", ok ? "Kopiert!" : "Kunne ikke kopiere");
  };

  const onEpost = () => {
    window.location.href = mailtoUrl(epost(lagSvar()));
  };

  const onDel = async () => {
    const tekst = delingstekst(lagSvar());
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "ByggKrav – veiledende vurdering", text: tekst });
        return;
      } catch (e) {
        // Brukeren avbrøt delingen – ikke gjør noe mer
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    if (erMobil()) {
      window.location.href = smsUrl(tekst);
      return;
    }
    const ok = await kopier(tekst);
    bekreft("del", ok ? "Kopiert for deling!" : "Kunne ikke kopiere");
  };

  const kopiert = bekreftelse?.knapp === "kopier" ? bekreftelse.tekst : null;
  const delt = bekreftelse?.knapp === "del" ? bekreftelse.tekst : null;

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-t border-stone-100 pt-3 print:hidden">
      <Knapp ikon={kopiert ? Check : Copy} onClick={onKopier} aktiv={!!kopiert}>
        {kopiert ?? "Kopier tekst"}
      </Knapp>
      <Knapp ikon={Mail} onClick={onEpost}>
        E-post
      </Knapp>
      <Knapp ikon={delt ? Check : Share2} onClick={onDel} aktiv={!!delt}>
        {delt ?? "Del / SMS"}
      </Knapp>
      <Knapp ikon={Printer} onClick={onSkrivUt}>
        Skriv ut / PDF
      </Knapp>
      <span className="sr-only" aria-live="polite">
        {bekreftelse?.tekst ?? ""}
      </span>
    </div>
  );
}

function Knapp({
  ikon: Ikon,
  onClick,
  aktiv,
  children,
}: {
  ikon: LucideIcon;
  onClick: () => void;
  aktiv?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
        aktiv
          ? "border-emerald-300 bg-emerald-50 text-emerald-800"
          : "border-stone-200 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50"
      }`}
    >
      <Ikon className="size-3.5" aria-hidden />
      {children}
    </button>
  );
}
