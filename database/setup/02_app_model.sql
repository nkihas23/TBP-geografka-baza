BEGIN;

ALTER TABLE geo.regija ADD CONSTRAINT regija_id_drzava_unique UNIQUE (id, drzava_id);
ALTER TABLE geo.grad ADD CONSTRAINT grad_id_drzava_unique UNIQUE (id, drzava_id);

CREATE TABLE app.korisnik(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  korisnicko_ime text NOT NULL,
  email text NOT NULL,
  lozinka_hash text NOT NULL,
  dom geometry(Point, 4326),
  kreirano_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT korisnik_ime_ispravo CHECK(
    korisnicko_ime = btrim(korisnicko_ime)
    AND char_length(korisnicko_ime) BETWEEN 3 AND 50
  ),
  CONSTRAINT korisnik_email_ispravan CHECK(
    email = btrim(email)
    AND email <> ''
  ),
  CONSTRAINT korisnik_hash_neprazan CHECK (btrim(lozinka_hash) <> ''),
  CONSTRAINT korisnik_dom_ispravan CHECK(
    dom is NULL 
    OR(
      NOT ST_IsEmpty(dom)
      AND ST_X(dom) BETWEEN -180 AND 180
      AND ST_Y(dom) BETWEEN -90 AND 90
    )
  )
);

CREATE UNIQUE INDEX korisnik_ime_unique ON app.korisnik(lower(korisnicko_ime));
CREATE UNIQUE INDEX korisnik_email_unique ON app.korisnik(lower(email));


CREATE TABLE app.putovanje(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  korisnik_id bigint NOT NULL REFERENCES app.korisnik(id),
  naziv text NOT NULL,
  opis text,
  datum_pocetka date NOT NULL,
  datum_zavrsetka date NOT NULL,
  kreirano_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT putovanje_naziv_neprazan CHECK (btrim(naziv) <> ''),
  CONSTRAINT putovanje_datumi_ispravni CHECK (datum_zavrsetka >= datum_pocetka),
  CONSTRAINT putovanje_id_korisnik_unique UNIQUE (id, korisnik_id)
);

CREATE TABLE app.kategorija(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  naziv text NOT NULL,
  opis text,

  CONSTRAINT kategorija_naziv_ispravan CHECK(
    naziv = btrim(naziv)
    AND naziv <> ''
  )
);

CREATE UNIQUE INDEX kategorija_naziv_unique ON app.kategorija(lower(naziv));

CREATE TABLE app.lokacija (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  korisnik_id bigint NOT NULL REFERENCES app.korisnik(id),
  kategorija_id bigint REFERENCES app.kategorija(id),
  naziv text NOT NULL,
  opis text,
  geom geometry(Point, 4326) NOT NULL,
  drzava_id bigint REFERENCES geo.drzava(id),
  regija_id bigint,
  najblizi_grad_id bigint,

  kreirano_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  azurirano_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT lokacija_naziv_neprazan CHECK (btrim(naziv) <> ''),
  CONSTRAINT lokacija_geom_ispravan CHECK (
    NOT ST_IsEmpty(geom)
    AND ST_X(geom) BETWEEN -180 AND 180
    AND ST_Y(geom) BETWEEN -90 AND 90
  ),
  CONSTRAINT lokacija_regija_trazi_drzavu CHECK(
    regija_id IS NULL OR drzava_id IS NOT NULL
  ),
  CONSTRAINT lokacija_grad_trazi_drzavu CHECK(
    najblizi_grad_id IS NULL OR drzava_id IS NOT NULL
  ),

  CONSTRAINT lokacija_regija_drzava_fk FOREIGN KEY (regija_id, drzava_id) REFERENCES geo.regija(id, drzava_id),
  CONSTRAINT lokacija_grad_drzava_fk FOREIGN KEY (najblizi_grad_id, drzava_id) REFERENCES geo.grad(id, drzava_id),
  CONSTRAINT lokacija_id_korisnik_unique UNIQUE (id, korisnik_id)
);

CREATE INDEX lokacija_korisnik_idx ON app.lokacija (korisnik_id);
CREATE INDEX lokacija_kategorija_idx ON app.lokacija (kategorija_id);
CREATE INDEX lokacija_drzava_idx ON app.lokacija (drzava_id);
CREATE INDEX lokacija_regija_drzava_idx ON app.lokacija (regija_id, drzava_id);
CREATE INDEX lokacija_grad_drzava_idx ON app.lokacija (najblizi_grad_id, drzava_id);
CREATE INDEX lokacija_geom_gist ON app.lokacija USING gist (geom);
CREATE INDEX lokacija_geography_gist ON app.lokacija USING gist ((geom::geography));

CREATE TABLE app.posjet(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  korisnik_id bigint NOT NULL REFERENCES app.korisnik(id),
  lokacija_id bigint NOT NULL,
  putovanje_id bigint,
  datum_posjeta date NOT NULL,
  redoslijed_u_danu integer not null DEFAULT 1,
  ocjena smallint,
  biljeska text,
  
  kreirano_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT posjet_ocjena_ispravna CHECK (ocjena BETWEEN 1 AND 5),
  CONSTRAINT posjet_redosliejd_pozitivan CHECK (redoslijed_u_danu > 0),

  CONSTRAINT posjet_lokacija_vlasnik_fk FOREIGN KEY (lokacija_id, korisnik_id) REFERENCES app.lokacija(id, korisnik_id),
  CONSTRAINT posjet_putovanje_vlasnik_fk FOREIGN KEY (putovanje_id, korisnik_id) REFERENCES app.putovanje(id, korisnik_id),
  CONSTRAINT posjet_redoslijed_unique UNIQUE (korisnik_id, datum_posjeta, redoslijed_u_danu)
);

CREATE INDEX posjet_lokacija_korisnik_idx ON app.posjet (lokacija_id, korisnik_id);

CREATE INDEX posjet_putovanje_korisnik_idx ON app.posjet (putovanje_id, korisnik_id);

COMMIT;