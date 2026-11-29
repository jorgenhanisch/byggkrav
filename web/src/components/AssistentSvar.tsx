import type { Eiendom } from "@/lib/adresse";
import type { Kilde, Soknadsplikt } from "@/lib/regelverk";
import { LokaleForhold } from "./LokaleForhold";
import { RikTekst } from "./RikTekst";
import { SoknadspliktKort } from "./SoknadspliktKort";

type Props = {
  tekst: string;
  kilder: Kilde[];
  soknadsplikt?: Soknadsplikt;
  /** Eiendommen svaret gjelder, hvis brukeren hadde valgt en. */
  eiendom?: Eiendom;
  valgtId?: string | null;
  onVelgKilde?: (kilde: Kilde) => void;
  strommer?: boolean;
};

/** Viser et assistentsvar, med søknadsplikt-kort og gebyrboks øverst når søknadsplikt er relevant. */
export function AssistentSvar({ tekst, kilder, soknadsplikt, eiendom, valgtId, onVelgKilde, strommer }: Props) {
  const kildeProps = { kilder, valgtId, onVelgKilde };
  return (
    <div className="space-y-4">
      {soknadsplikt && <SoknadspliktKort vurdering={soknadsplikt} {...kildeProps} />}
      {tekst && <RikTekst tekst={tekst} {...kildeProps} strommer={strommer} />}
      {eiendom && tekst && !strommer && <LokaleForhold eiendom={eiendom} />}
    </div>
  );
}
