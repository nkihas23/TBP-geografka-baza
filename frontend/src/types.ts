export type Korisnik = {
  id: string;
  korisnicko_ime: string;
  email: string;
};

export type Sesija = {
  user: Korisnik;
  token: string;
};

export type Lokacija = {
  id: string;
  naziv: string;
  opis: string | null;
  longitude: number;
  latitude: number;
  drzava: string | null;
  regija: string | null;
  najblizi_grad: string | null;
};

export type Tocka = {
  latitude: number;
  longitude: number;
};

export type UnosLokacije = Tocka & {
  naziv: string;
  opis: string | null;
};