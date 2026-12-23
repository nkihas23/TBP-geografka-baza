BEGIN;

CREATE SCHEMA GEO;
CREATE SCHEMA APP;

CREATE TABLE geo.kontinent(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  naziv text NOT NULL UNIQUE,
  CONSTRAINT kontinent_naziv_neprazan CHECK (btrim(naziv) <> '')
);

CREATE TABLE geo.drzava(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sifra text NOT NULL UNIQUE,
  naziv text NOT NULL,
  kontinent_id bigint NOT NULL REFERENCES geo.kontinent(id),
  geom geometry(MultiPolygon, 4326) NOT NULL,

  CONSTRAINT drzava_sifra_neprazna CHECK (btrim(sifra) <> ''),
  CONSTRAINT drzava_naziv_neprazna CHECK (btrim(naziv) <> ''),
  CONSTRAINT drzava_geom_ispravan CHECK (ST_IsValid(geom) AND NOT ST_IsEmpty(geom))
);

CREATE TABLE geo.regija(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  drzava_id bigint NOT NULL REFERENCES geo.drzava(id),
  izvorna_sifra text,
  naziv text NOT NULL,
  geom geometry(MultiPolygon, 4326) NOT NULL,

  CONSTRAINT regija_naziv_neprazan CHECK (btrim(naziv) <> ''),
  CONSTRAINT regija_sifra_jedinstvena UNIQUE (drzava_id, izvorna_sifra),
  CONSTRAINT regija_geom_ispravan CHECK (ST_IsValid(geom) AND NOT ST_IsEmpty(geom))
);

CREATE TABLE geo.grad(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  drzava_id bigint NOT NULL REFERENCES geo.drzava(id),
  naziv text NOT NULL,
  geom geometry(Point, 4326) NOT NULL,

  CONSTRAINT grad_naziv_neprazan CHECK (btrim(naziv) <> ''),
  CONSTRAINT grad_geom_neprazan CHECK (NOT ST_IsEmpty(geom)),
  CONSTRAINT grad_koordinate_ispravne CHECK (ST_X(geom) BETWEEN -180 AND 180 AND ST_Y(geom) BETWEEN -90 AND 90)
);

CREATE INDEX drzava_geom_gist ON geo.drzava USING gist (geom);

CREATE INDEX regija_geom_gist ON geo.regija USING gist (geom);

CREATE INDEX grad_geom_gist ON geo.grad USING gist (geom);

CREATE INDEX drzava_kontinent_idx ON geo.drzava (kontinent_id);

CREATE INDEX regija_drzava_idx ON geo.regija (drzava_id);

CREATE INDEX grad_drzava_idx ON geo.grad (drzava_id);

COMMIT;