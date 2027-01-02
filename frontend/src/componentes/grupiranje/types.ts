import type { Tocka } from "../../types";

export type GrupiranaLokacija = Tocka & {
  id: string;
  naziv: string;
  grupa_id: number | null;
  velicina_grupe: string;
};

export type RezultatGrupiranja = {
  srediste: Tocka;
  radijusM: number;
  lokacije: GrupiranaLokacija[];
};