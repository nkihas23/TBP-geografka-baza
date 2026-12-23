BEGIN;

ALTER TABLE geo.drzava ALTER COLUMN kontinent_id DROP NOT NULL;

INSERT INTO geo.kontinent(naziv)
SELECT DISTINCT kontinent
FROM staging.countries_clean
WHERE kontinent IS NOT NULL
ORDER BY kontinent
ON CONFLICT (naziv) DO NOTHING;

INSERT INTO geo.drzava(
  sifra,
  naziv,
  kontinent_id,
  geom
)
SELECT s.sifra,
  s.naziv,
  k.id,
  s.geom
FROM staging.countries_clean s LEFT JOIN geo.kontinent k ON k.naziv = s.kontinent;

COMMIT;