SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'staging'
  AND table_name = 'regions'
ORDER BY ordinal_position;

SELECT
  count(*) AS ukupno,
  count(*) FILTER (
    WHERE geom IS NULL
  ) AS nedostaje_geometrija,
  count(*) FILTER (
    WHERE ST_IsEmpty(geom)
  ) AS prazna_geometrija,
  count(*) FILTER (
    WHERE NOT ST_IsValid(geom)
  ) AS nevaljana_geometrija
FROM staging.regions;

SELECT
  ST_SRID(geom) AS srid,
  GeometryType(geom) AS tip,
  count(*) AS broj
FROM staging.regions
GROUP BY ST_SRID(geom), GeometryType(geom);