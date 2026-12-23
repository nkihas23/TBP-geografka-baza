BEGIN;

CREATE TABLE staging.cities_clean AS
SELECT
  c.gid AS izvorni_gid,
  btrim(c.adm0_a3) AS sifra_drzave,
  d.id AS drzava_id,
  btrim(c.name) AS naziv,
  c.geom::geometry(Point, 4326) AS geom
FROM staging.cities c

LEFT JOIN geo.drzava d
  ON d.sifra = CASE btrim(c.adm0_a3)
    WHEN 'SSD' THEN 'SDS'
    WHEN 'SJM' THEN 'NOR'
    WHEN 'TKL' THEN 'NZL'
    ELSE btrim(c.adm0_a3)
  END;

ALTER TABLE staging.cities_clean
  ALTER COLUMN izvorni_gid SET NOT NULL,
  ALTER COLUMN sifra_drzave SET NOT NULL,
  ALTER COLUMN drzava_id SET NOT NULL,
  ALTER COLUMN naziv SET NOT NULL,
  ALTER COLUMN geom SET NOT NULL,

  ADD CONSTRAINT cities_clean_pk PRIMARY KEY (izvorni_gid),
  ADD CONSTRAINT cities_clean_tekst_ispravan CHECK(
    naziv <> ''
    AND sifra_drzave <> ''
    AND sifra_drzave <> '-99'
  ),
  ADD CONSTRAINT cities_clean_geom_ispravan CHECK (
    NOT ST_IsEmpty(geom)
    AND ST_IsValid(geom)
    AND ST_X(geom) BETWEEN -180 AND 180
    AND ST_Y(geom) BETWEEN -90 AND 90
  );

DO $$
BEGIN
  IF (
    SELECT count(*) FROM staging.cities
  ) <> (
    SELECT count(*) FROM staging.cities_clean
  ) THEN
    RAISE EXCEPTION
      'Broj izvornih i pripremljenih gradova nije jednak';
  END IF;
END;
$$;

COMMIT;