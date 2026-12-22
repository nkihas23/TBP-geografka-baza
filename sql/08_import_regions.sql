BEGIN;

INSERT INTO geo.regija(
  drzava_id,
  izvorna_sifra,
  naziv,
  geom
)
SELECT
  drzava_id,
  izvorna_sifra,
  naziv,
  geom
FROM staging.regions_clean
ORDER BY drzava_id, izvorna_sifra;

COMMIT;

ANALYZE geo.regija;