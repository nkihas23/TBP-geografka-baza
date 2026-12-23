BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM geo.grad) THEN
    RAISE EXCEPTION
      'Tablica geo.grad nije prazna; prvi uvoz je zaustavljen';
  END IF;
END;
$$;

INSERT INTO geo.grad (
  drzava_id,
  naziv,
  geom
)
SELECT
  drzava_id,
  naziv,
  geom
FROM staging.cities_clean
ORDER BY izvorni_gid;

COMMIT;

ANALYZE geo.grad;