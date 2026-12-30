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

export type LokacijaURadijusu = Tocka & {
  id: string;
  naziv: string;
  udaljenost_m: number;
};

export type RezultatRadijusa = {
  srediste: Tocka;
  radijusM: number;
  lokacije: LokacijaURadijusu[];
};

export type Putovanje = {
  id: string;
  naziv: string;
  opis: string | null;
  datum_pocetka: string;
  datum_zavrsetka: string;
};

export type Posjet = {
  id: string;
  lokacija_id: string;
  naziv_lokacije: string;
  putovanje_id: string | null;
  datum_posjeta: string;
  redoslijed_u_danu: number;
  biljeska: string | null;
};

export type GeoPosjet = {
  type: "Feature";
  id: string;
  geometry: {
    type: "Point";
    coordinates: [number, number];
  };
  properties: {
    tip: "posjet";
    naziv: string;
    datum_posjeta: string;
    redoslijed_u_danu: number;
    biljeska: string | null;
  };
};

export type GeoLinijaPutovanja = {
  type: "Feature";
  id: string;
  geometry: {
    type: "LineString";
    coordinates: [number, number][];
  };
  properties: {
    tip: "linija_putovanja";
    broj_posjeta: number;
    broj_lokacija: number;
    duljina_m: number;
  };
};

export type GeoJSONPutovanja = {
  type: "FeatureCollection";
  features: (GeoPosjet | GeoLinijaPutovanja)[];
};