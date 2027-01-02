import type { Tocka } from "../../types";

export type PreporuceniGrad = Tocka & {
  grad_id: string;
  naziv: string;
  drzava: string;
  udaljenost_m: number;
};

export type RezultatPreporuka = {
  srediste: Tocka;
  radijusM: number;
  gradovi: PreporuceniGrad[];
};