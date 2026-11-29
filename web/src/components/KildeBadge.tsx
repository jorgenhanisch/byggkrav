import { BookOpen, TriangleExclamationPoint } from "lucide-react";

import type { Kilde } from "@/lib/regelverk";

type Props = {
  id: string;
  kilde?: Kilde;
  aktiv?: boolean;
  onClick?: (kilde: Kilde) => void;
};

/** Klikkbart merke for en [[id]]-tagg, f.eks. «TEK17 § 11-14 Rømningsvei». */
export function KildeBadge({ id, kilde, aktiv, onClick }: Props) {
  if (!kilde) {
    // Modellen har referert til en id som ikke var blant de hentede kildene
    return (
      <span
        title={`Ukjent kilde: ${id} – var ikke blant de hentede paragrafene`}
        className="mx-0.5 inline-flex items-center gap-1 rounded-md border border-dashed border-stone-300 px-1.5 py-0.5 align-baseline text-xs text-stone-500"
      >
        <TriangleExclamationPoint className="size-3" aria-hidden />
        {id}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onClick?.(kilde)}
      title={`${kilde.forskrift} ${kilde.paragraf} ${kilde.tittel}`}
      aria-pressed={aktiv}
      className={`mx-0.5 inline-flex max-w-full items-center gap-1 rounded-md border px-1.5 py-0.5 align-baseline text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-500 ${
        aktiv
          ? "border-teal-800 bg-teal-800 text-white"
          : "border-teal-200 bg-teal-50 text-teal-900 hover:border-teal-400 hover:bg-teal-100"
      }`}
    >
      <BookOpen className="size-3 shrink-0" aria-hidden />
      <span className="whitespace-nowrap">
        {kilde.forskrift} {kilde.paragraf}
      </span>
      <span className="hidden truncate font-normal opacity-80 sm:inline sm:max-w-[16ch]">{kilde.tittel}</span>
    </button>
  );
}
