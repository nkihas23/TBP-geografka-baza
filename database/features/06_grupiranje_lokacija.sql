BEGIN;

CREATE OR REPLACE FUNCTION app.grupiraj_lokacije(
  p_korisnik_id bigint,
  p_longitude double precision,
  p_latitude double precision,
  p_eps_m double precision DEFAULT 500,
  p_min_lokacija integer DEFAULT 3,
  p_radijus_analize_m double precision DEFAULT 50000
)
RETURNS TABLE (
  id bigint,
  naziv text,
  grupa_id integer,
  velicina_grupe bigint,
  longitude double precision,
  latitude double precision
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_projekcija text;
BEGIN
  PERFORM app._tocka_pretrage(
    p_longitude,
    p_latitude
  );

  IF p_radijus_analize_m IS NULL
    OR NOT (
        p_radijus_analize_m > 0
        AND p_radijus_analize_m <= 100000
    ) THEN
    RAISE EXCEPTION 'Radijus analize mora biti veći od 0 i najviše 100000 metara (100km)' USING ERRCODE = '22023';
  END IF;

  IF p_eps_m IS NULL
    OR NOT (
        p_eps_m > 0
        AND p_eps_m <= 100000
    ) THEN
    RAISE EXCEPTION 'Prag susjedstva mora biti veći od 0 i najviše 100000 metara (100km)' USING ERRCODE = '22023';
  END IF;

  IF p_min_lokacija IS NULL OR p_min_lokacija < 2 THEN
    RAISE EXCEPTION 'Minimalni broj lokacija mora biti barem 2' USING ERRCODE = '22023';
  END IF;

  v_projekcija := format(
    '+proj=aeqd +lat_0=%s +lon_0=%s +datum=WGS84 +units=m +no_defs',
    p_latitude,
    p_longitude
  );

  RETURN QUERY
  WITH lokacije AS (
    SELECT
      l.id,
      l.naziv,
      l.longitude,
      l.latitude,
      ST_Transform(
        ST_SetSRID(
          ST_MakePoint(l.longitude, l.latitude),
          4326
        ),
        v_projekcija
      ) AS geom_m
    FROM app.lokacije_u_radijusu(
      p_korisnik_id,
      p_longitude,
      p_latitude,
      p_radijus_analize_m,
      true
    ) l
  ),
  grupe AS (
    SELECT
      l.id,
      l.naziv,
      l.longitude,
      l.latitude,
      ST_ClusterDBSCAN(
        l.geom_m,
        eps => p_eps_m,
        minpoints => p_min_lokacija
      ) OVER (
        ORDER BY l.id
      ) AS grupa_id
    FROM lokacije l
  )
  SELECT
    g.id,
    g.naziv,
    g.grupa_id,
    CASE
      WHEN g.grupa_id IS NULL THEN 0::bigint
      ELSE count(*) OVER (
          PARTITION BY g.grupa_id
      )
    END,
    g.longitude,
    g.latitude
  FROM grupe g
  ORDER BY g.grupa_id NULLS LAST, g.id;
END;
$$;

COMMIT;