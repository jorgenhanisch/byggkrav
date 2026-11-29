import type { ReactNode } from "react";

import type { Kilde } from "@/lib/regelverk";
import { KildeBadge } from "./KildeBadge";

/**
 * Enkel tekstformattering for modellsvar, lovtekst og veiledning:
 * overskrifter (#), punktlister (-, *, 1.), **fet**, tabeller (rader med " | ")
 * og – når `kilder` er gitt – [[id]]-tagger som klikkbare kildemerker.
 */

type Blokk =
  | { type: "overskrift"; niva: number; tekst: string }
  | { type: "liste"; nummerert: boolean; punkter: string[] }
  | { type: "tabell"; rader: string[][] }
  | { type: "avsnitt"; tekst: string };

const TAGG_RE = /\[\[([^\]\s]+)\]\]/g;

function delIBlokker(tekst: string): Blokk[] {
  const blokker: Blokk[] = [];
  let avsnitt: string[] = [];

  const lukkAvsnitt = () => {
    if (avsnitt.length) blokker.push({ type: "avsnitt", tekst: avsnitt.join(" ") });
    avsnitt = [];
  };

  for (const raaLinje of tekst.split("\n")) {
    const linje = raaLinje.trim();
    if (!linje) {
      lukkAvsnitt();
      continue;
    }

    const overskrift = linje.match(/^(#{1,4})\s+(.*)$/);
    if (overskrift) {
      lukkAvsnitt();
      blokker.push({ type: "overskrift", niva: overskrift[1].length, tekst: overskrift[2] });
      continue;
    }

    const punkt = linje.match(/^(?:[-*•]|(\d+)[.)])\s+(.*)$/);
    if (punkt) {
      lukkAvsnitt();
      const nummerert = punkt[1] !== undefined;
      const forrige = blokker[blokker.length - 1];
      if (forrige?.type === "liste" && forrige.nummerert === nummerert) forrige.punkter.push(punkt[2]);
      else blokker.push({ type: "liste", nummerert, punkter: [punkt[2]] });
      continue;
    }

    if (linje.includes(" | ")) {
      lukkAvsnitt();
      const celler = linje.split(" | ").map((c) => c.trim());
      const forrige = blokker[blokker.length - 1];
      if (forrige?.type === "tabell") forrige.rader.push(celler);
      else blokker.push({ type: "tabell", rader: [celler] });
      continue;
    }

    avsnitt.push(linje);
  }
  lukkAvsnitt();
  return blokker;
}

type Props = {
  tekst: string;
  /** Kilder som [[id]]-tagger slås opp i. Utelates for ren tekst uten tagger. */
  kilder?: Kilde[];
  valgtId?: string | null;
  onVelgKilde?: (kilde: Kilde) => void;
  /** Skjul en ufullstendig tagg på slutten mens svaret strømmes inn. */
  strommer?: boolean;
};

export function RikTekst({ tekst, kilder, valgtId, onVelgKilde, strommer }: Props) {
  const renTekst = strommer ? tekst.replace(/\[\[[^\]]*\]?$/, "") : tekst;
  const kildeMap = new Map((kilder ?? []).map((k) => [k.id, k]));

  const inline = (s: string): ReactNode[] => {
    const deler: ReactNode[] = [];
    // Del på tagger og **fet**
    const re = new RegExp(`${TAGG_RE.source}|\\*\\*([^*]+)\\*\\*`, "g");
    let sist = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(s))) {
      if (m.index > sist) deler.push(s.slice(sist, m.index));
      if (m[1] !== undefined) {
        if (kilder) {
          deler.push(
            <KildeBadge
              key={`${m.index}-${m[1]}`}
              id={m[1]}
              kilde={kildeMap.get(m[1])}
              aktiv={valgtId === m[1]}
              onClick={onVelgKilde}
            />,
          );
        } else {
          deler.push(m[0]);
        }
      } else {
        deler.push(<strong key={m.index} className="font-semibold text-stone-900">{m[2]}</strong>);
      }
      sist = m.index + m[0].length;
    }
    if (sist < s.length) deler.push(s.slice(sist));
    return deler;
  };

  return (
    <div className="space-y-3 leading-relaxed">
      {delIBlokker(renTekst).map((b, i) => {
        switch (b.type) {
          case "overskrift":
            return (
              <p key={i} className={b.niva <= 2 ? "pt-1 font-semibold text-stone-900" : "font-medium text-stone-800"}>
                {inline(b.tekst)}
              </p>
            );
          case "liste": {
            const Tag = b.nummerert ? "ol" : "ul";
            return (
              <Tag key={i} className={`space-y-1.5 pl-5 ${b.nummerert ? "list-decimal" : "list-disc"} marker:text-stone-400`}>
                {b.punkter.map((p, j) => (
                  <li key={j} className="pl-1">{inline(p)}</li>
                ))}
              </Tag>
            );
          }
          case "tabell":
            return (
              <div key={i} className="overflow-x-auto rounded-md border border-stone-200">
                <table className="w-full text-left text-sm">
                  <tbody>
                    {b.rader.map((rad, j) => (
                      <tr key={j} className={j === 0 ? "bg-stone-100 font-medium" : "border-t border-stone-200"}>
                        {rad.map((celle, k) => (
                          <td key={k} className="px-3 py-1.5 align-top">{celle}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          default:
            return <p key={i}>{inline(b.tekst)}</p>;
        }
      })}
      {strommer && <span className="inline-block h-4 w-1.5 animate-pulse rounded-sm bg-amber-500 align-middle" />}
    </div>
  );
}

/** Finner alle [[id]]-tagger i en tekst, i rekkefølge og uten duplikater. */
export function finnTagger(tekst: string): string[] {
  const ids: string[] = [];
  for (const m of tekst.matchAll(TAGG_RE)) if (!ids.includes(m[1])) ids.push(m[1]);
  return ids;
}

