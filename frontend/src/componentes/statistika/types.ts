import type { Tocka } from "../../types";

export type OsnovnaStatistika = {
  broj_posjeta: string;
  broj_lokacija: string;
  broj_putovanja_s_posjetima: string;
  broj_drzava: string;
  broj_kontinenta: string;
};

export type UdaljenostPutovanja = {
  broj_dionica: string;
  udaljenost_m: number;
};

export type SredisteLokacija = {
  broj_lokacija: string;
  geometry: {
    type: "Point";
    coordinates: [number, number];
  } | null;
};

export type PosjecenaLokacija = Tocka & {
  id: string;
  naziv: string;
};