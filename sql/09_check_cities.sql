SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'staging'
  AND table_name = 'cities'
ORDER BY ordinal_position;

SELECT
  count(*) AS ukupno,
  count(*) FILTER (
    WHERE NULLIF(btrim(name), '') IS NULL
  ) AS nedostaje_naziv,
  count(*) FILTER (
    WHERE NULLIF(btrim(adm0_a3), '') IS NULL
      OR btrim(adm0_a3) = '-99'
  ) AS nedostaje_sifra_drzave,
  count(*) FILTER (
    WHERE geom IS NULL
  ) AS nedostaje_geometrija,
  count(*) FILTER (
    WHERE ST_IsEmpty(geom)
  ) AS prazna_geometrija,
  count(*) FILTER (
    WHERE NOT ST_IsValid(geom)
  ) AS nevaljana_geometrija

FROM staging.cities;

SELECT
    GeometryType(geom) AS tip,
    ST_SRID(geom) AS srid,
    count(*) AS broj
FROM staging.cities
GROUP BY GeometryType(geom), ST_SRID(geom);

SELECT
    btrim(c.adm0_a3) AS sifra_drzave,
    count(*) AS broj_gradova
FROM staging.cities c
LEFT JOIN geo.drzava d
    ON d.sifra = btrim(c.adm0_a3)
WHERE d.id IS NULL
GROUP BY btrim(c.adm0_a3)
ORDER BY sifra_drzave;