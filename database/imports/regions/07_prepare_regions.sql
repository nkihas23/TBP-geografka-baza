BEGIN;

CREATE TABLE staging.regions_rejected AS
SELECT 
  gid AS izvorni_gid,
  btrim(adm1_code) AS izvorna_sifra,
  btrim(adm0_a3) AS sifra_drzave,
  name AS izvorni_naziv,
  'Nedostaje naziv regije'::text as razlog,
  geom
From staging.regions
WHERE NULLIF(btrim(name), '') IS NULL;

ALTER TABLE staging.regions_rejected ADD PRIMARY KEY (izvorni_gid);

CREATE TABLE staging.regions_clean AS
SELECT
  r.gid AS izvorni_gid,
  btrim(r.adm1_code) AS izvorna_sifra,
  btrim(r.adm0_a3) AS sifra_drzave,
  d.id AS drzava_id,
  btrim(r.name) AS naziv,
  NOT ST_IsValid(r.geom) AS geometrija_popravljena,
  ST_Multi(
    ST_CollectionExtract(
      CASE
        WHEN ST_IsValid(r.geom) THEN r.geom
        ELSE ST_MakeValid(r.geom)
      END,
      3
    )
  )::geometry(MultiPolygon, 4326) AS geom
FROM staging.regions r

LEFT JOIN geo.drzava d ON d.sifra = btrim(r.adm0_a3)
WHERE NULLIF(btrim(r.name), '') IS NOT NULL;

ALTER TABLE staging.regions_clean
  ALTER COLUMN izvorni_gid SET NOT NULL,
  ALTER COLUMN izvorna_sifra SET NOT NULL,
  ALTER COLUMN sifra_drzave SET NOT NULL,
  ALTER COLUMN drzava_id SET NOT NULL,
  ALTER COLUMN naziv SET NOT NULL,
  ALTER COLUMN geom SET NOT NULL,

  ADD CONSTRAINT regions_clean_pk PRIMARY KEY (izvorni_gid),
  ADD CONSTRAINT regions_clean_sifra_unique UNIQUE (drzava_id, izvorna_sifra),
  ADD CONSTRAINT regions_clean_text_ispravan CHECK (
    izvorna_sifra <> ''
    AND izvorna_sifra <> '-99'
    AND sifra_drzave <> ''
    AND sifra_drzave <> '-99'
    AND naziv <> ''
  ),
  ADD CONSTRAINT regions_clean_geom_ispravan CHECK (
    ST_IsValid(geom)
    AND NOT ST_IsEmpty(geom)
  );

DO $$
BEGIN
  IF (
    SELECT count(*) FROM staging.regions
  ) <> (
    (SELECT count(*) FROM staging.regions_clean)
    +
    (SELECT count(*) FROM staging.regions_rejected)
  ) THEN
    RAISE EXCEPTION
      'Broj pripremljenih i izdvojenih zapisa nije ispravan';
  END IF;
END;
$$;

COMMIT;