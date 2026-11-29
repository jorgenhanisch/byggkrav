import { Bath, BedDouble, Hammer, House, Warehouse, type LucideIcon } from "lucide-react";

type Eksempel = { tittel: string; ikon: LucideIcon; sporsmal: string };

export const EKSEMPLER: Eksempel[] = [
  {
    tittel: "Bod i kjeller til soverom",
    ikon: BedDouble,
    sporsmal:
      "Jeg vil gjøre om en bod i kjelleren i eneboligen min til soverom. Hvilke krav gjelder for rømningsvei, takhøyde, dagslys og ventilasjon, og er dette søknadspliktig bruksendring?",
  },
  {
    tittel: "Rehabilitering av bad",
    ikon: Bath,
    sporsmal:
      "Jeg skal totalrenovere badet i en leilighet i boligblokk. Hvilke krav gjelder for våtrom, membran, sluk og fall, og må jeg søke kommunen?",
  },
  {
    tittel: "Tilbygg og søknadsplikt",
    ikon: House,
    sporsmal:
      "Jeg planlegger et tilbygg på 15 m² til eneboligen min. Når er det unntatt fra søknadsplikt, og hvilke krav gjelder for avstand til nabogrensen og høyde?",
  },
  {
    tittel: "Garasje eller bod på tomta",
    ikon: Warehouse,
    sporsmal:
      "Kan jeg sette opp en frittliggende garasje på 40 m² uten å søke? Hvilke vilkår må være oppfylt?",
  },
  {
    tittel: "Fjerne vegg mellom kjøkken og stue",
    ikon: Hammer,
    sporsmal:
      "Jeg vil fjerne en vegg mellom kjøkken og stue i rekkehuset mitt. Hva må jeg avklare hvis veggen er bærende eller del av et brannskille?",
  },
];

type Props = {
  onVelg: (sporsmal: string) => void;
  deaktivert?: boolean;
  kompakt?: boolean;
};

export function Hurtigeksempler({ onVelg, deaktivert, kompakt }: Props) {
  return (
    <div className={kompakt ? "flex gap-2 overflow-x-auto pb-1" : "grid gap-2 sm:grid-cols-2"}>
      {EKSEMPLER.map(({ tittel, ikon: Ikon, sporsmal }) => (
        <button
          key={tittel}
          type="button"
          disabled={deaktivert}
          onClick={() => onVelg(sporsmal)}
          title={sporsmal}
          className={`group flex items-center gap-2.5 rounded-lg border border-stone-200 bg-white text-left text-sm text-stone-800 transition-colors hover:border-amber-400 hover:bg-amber-50 focus-visible:outline-2 focus-visible:outline-amber-500 disabled:cursor-not-allowed disabled:opacity-50 ${
            kompakt ? "shrink-0 px-3 py-1.5" : "px-3 py-2.5"
          }`}
        >
          <Ikon className="size-4 shrink-0 text-amber-600" aria-hidden />
          <span className={kompakt ? "whitespace-nowrap" : "font-medium"}>{tittel}</span>
        </button>
      ))}
    </div>
  );
}
