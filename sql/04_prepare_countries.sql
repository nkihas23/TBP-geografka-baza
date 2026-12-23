BEGIN;

CREATE TABLE  staging.countries_clean AS
SELECT gid AS izvorni_gid, 
  btrim(adm0_a3) AS sifra, 
  btrim(admin) AS naziv, 
  btrim(continent) AS izvorna_skupina,
  NULLIF(btrim(continent), 'Seven seas (open ocean)') AS kontinent,
  NOT ST_IsValid(geom) AS geometrija_popravljena,
  ST_Multi(
    ST_CollectionExtract(
      CASE 
        WHEN ST_IsValid(geom) THEN geom
        ELSE ST_MakeValid(geom)
      END,
      3
    )
  )::geometry(MultiPolygon, 4326) AS geom

FROM staging.countries;

ALTER TABLE staging.countries_clean
  ALTER COLUMN izvorni_gid SET NOT NULL,
  ALTER COLUMN sifra SET NOT NULL,
  ALTER COLUMN naziv SET NOT NULL,
  ALTER COLUMN izvorna_skupina SET NOT NULL,
  ALTER COLUMN geom SET NOT NULL,

  ADD CONSTRAINT countries_clean_pk PRIMARY KEY (izvorni_gid),
  ADD CONSTRAINT countries_clean_sifra_unique UNIQUE (sifra),
  ADD CONSTRAINT countries_clean_text_ispravan CHECK (
    sifra <> ''
    AND naziv <> ''
    AND izvorna_skupina <> ''
  ),
  ADD CONSTRAINT countries_clean_geom_ispravan CHECK(
    ST_IsValid(geom)
    AND NOT ST_IsEmpty(geom)
  );

COMMIT;