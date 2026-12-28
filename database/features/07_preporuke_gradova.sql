BEGIN;

CREATE INDEX IF NOT EXISTS grad_geography_gist
  ON geo.grad USING gist ((geom::geography));

CREATE OR REPLACE FUNCTION app.preporuci_neposjecene_gradove(
  p_korisnik_id bigint,
  p_longitude double precision,
  p_latitude double precision,
  p_radijus_m double precision DEFAULT 100000,
  p_broj integer DEFAULT 10,
  p_prag_posjecenosti_m double precision DEFAULT 2000
)
RETURNS TABLE (
  grad_id bigint,
  naziv text,
  drzava text,
  longitude double precision,
  latitude double precision,
  udaljenost_m double precision
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_tocka geometry;
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM app.korisnik k
    WHERE k.id = p_korisnik_id
  ) THEN
    RAISE EXCEPTION 'Korisnik ne postoji' USING ERRCODE = 'P0002';
  END IF;

  v_tocka := app._tocka_pretrage(
    p_longitude,
    p_latitude
  );

  IF p_radijus_m IS NULL
    OR NOT (
      p_radijus_m >= 0
      AND p_radijus_m < 'Infinity'::double precision
    ) THEN
    RAISE EXCEPTION 'Radijus mora biti konacan broj veci ili jednak nuli' USING ERRCODE = '22023';
  END IF;

  IF p_prag_posjecenosti_m IS NULL
  OR NOT (
    p_prag_posjecenosti_m >= 0
    AND p_prag_posjecenosti_m < 'Infinity'::double precision
  ) THEN
    RAISE EXCEPTION 'Prag posjecenosti mora biti konacan broj veci ili jednak nuli' USING ERRCODE = '22023';
  END IF;

  IF p_broj IS NULL OR p_broj < 1 THEN
    RAISE EXCEPTION 'Broj rezultata mora biti pozitivan' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT
    g.id,
    g.naziv,
    d.naziv,
    ST_X(g.geom),
    ST_Y(g.geom),
    ST_Distance(
        g.geom::geography,
        v_tocka::geography
    )
  FROM geo.grad g
  JOIN geo.drzava d ON d.id = g.drzava_id

  WHERE ST_DWithin(
    g.geom::geography,
    v_tocka::geography,
    p_radijus_m
  )

  AND NOT EXISTS (
    SELECT 1
    FROM app.lokacija l
    WHERE l.korisnik_id = p_korisnik_id
      AND ST_DWithin(
        l.geom::geography,
        g.geom::geography,
        p_prag_posjecenosti_m
      )
      AND EXISTS (
        SELECT 1
        FROM app.posjet p
        WHERE p.lokacija_id = l.id
          AND p.korisnik_id = p_korisnik_id
      )
  )

  ORDER BY
    ST_Distance(
      g.geom::geography,
      v_tocka::geography
    ),
    g.id

  LIMIT p_broj;
END;
$$;

COMMIT;

ANALYZE geo.grad;