import { useMemo } from "react";
import KartaRadijusa from "../pretraga/KartaRadijusa";
import type { RezultatRadijusa, Tocka } from "../../types";
import type { RezultatPreporuka } from "./types";

type Props = {
  srediste: Tocka | null;
  rezultat: RezultatPreporuka | null;
  onOdabir: (tocka: Tocka) => void;
  zakljucano: boolean;
};

export default function KartaPreporuka({srediste, rezultat, onOdabir, zakljucano}: Props) {
  const prikaz = useMemo<RezultatRadijusa | null>(() => {
    if (!rezultat) return null;

    return {
      srediste: rezultat.srediste,
      radijusM: rezultat.radijusM,
      lokacije: rezultat.gradovi.map((grad) => ({
        id: grad.grad_id,
        naziv: `${grad.naziv}, ${grad.drzava}`,
        longitude: grad.longitude,
        latitude: grad.latitude,
        udaljenost_m: grad.udaljenost_m,
      })),
    };
  }, [rezultat]);

  return (
    <KartaRadijusa
      srediste={srediste}
      rezultat={prikaz}
      onOdabir={onOdabir}
      zakljucano={zakljucano}
    />
  );
}