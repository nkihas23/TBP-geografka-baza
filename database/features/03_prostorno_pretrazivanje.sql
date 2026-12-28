BEGIN;

CREATE OR REPLACE FUNCTION app._tocka_pretrage(p_longitude double precision, p_latitude double precision)
RETURNS geometry
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF p_longitude IS NULL
    OR p_latitude IS NULL
    OR NOT (
      p_longitude BETWEEN -180 AND 180
      AND p_latitude BETWEEN -90 AND 90
    )THEN
      RAISE EXCEPTION 'Neispravne koordinate' USING ERRCODE = '22023';
  END IF;
  
  RETURN ST_SetSRID(ST_MakePoint(p_longitude, p_latitude), 4326);
END;
$$;

CREATE OR REPLACE FUNCTION app.lokacije_u_radijusu(
  p_korisnik_id bigint,
  p_longitude double precision,
  p_latitude double precision,
  p_radijus_m double precision,
  p_samo_prosjecne boolean DEFAULT false
)
RETURNS TABLE(
  id bigint,
  naziv text,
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
  IF p_korisnik_id IS NULL
    OR p_korisnik_id <= 0
    OR p_samo_prosjecne IS NULL THEN 
      RAISE EXCEPTION 'Neispravni parametri pretrage' USING ERRCODE = '22023';
  END IF;

  v_tocka := app._tocka_pretrage(p_longitude, p_latitude);

  IF p_radijus_m IS NULL
    OR NOT (p_radijus_m >= 0 AND p_radijus_m < 'Infinity'::double precision
      ) THEN RAISE EXCEPTION 'Radijus mora biti konačan broj veći ili jednak nulu' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT
    l.id,
    l.naziv,
    ST_X(l.geom),
    ST_Y(l.geom),
    ST_Distance(l.geom::geography, v_tocka::geography)
  
  FROM app.lokacija l
  WHERE l.korisnik_id = p_korisnik_id
  AND ST_DWithin(l.geom::geography, v_tocka::geography, p_radijus_m)
  AND (NOT p_samo_prosjecne 
    OR EXISTS (SELECT 1 FROM app.posjet p WHERE p.lokacija_id = l.id AND p.korisnik_id = p_korisnik_id))
  
  ORDER BY ST_Distance(l.geom::geography, v_tocka::geography), l.id;
END;
$$;

CREATE OR REPLACE FUNCTION app.lokacije_u_poligonu(
  p_korisnik_id bigint,
  p_poligon geometry,
  p_samo_posjecene boolean DEFAULT false
)
RETURNS TABLE (
  id bigint,
  naziv text,
  longitude double precision,
  latitude double precision
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
  IF p_korisnik_id IS NULL
    OR p_korisnik_id <= 0
    OR p_samo_posjecene IS NULL THEN
    RAISE EXCEPTION 'Neispravni parametri pretrage'
      USING ERRCODE = '22023';
  END IF;

  IF p_poligon IS NULL THEN RAISE EXCEPTION 'Poligon je obavezan' USING ERRCODE = '22023';
  END IF;

  IF ST_GeometryType(p_poligon) NOT IN ('ST_Polygon', 'ST_MultiPolygon')
    OR ST_SRID(p_poligon) <> 4326
    OR ST_NDims(p_poligon) <> 2 THEN
      RAISE EXCEPTION 'Očekivan je dvodimenzionalni Polygon ili MultiPolygon u SRID-u 4326' USING ERRCODE = '22023';
  END IF;

  IF ST_IsEmpty(p_poligon)
    OR NOT ST_IsValid(p_poligon) THEN
      RAISE EXCEPTION 'Poligon mora biti neprazan i valjan' USING ERRCODE = '22023';
  END IF;

  IF NOT ST_Covers(
    ST_MakeEnvelope(-180, -90, 180, 90, 4326),
    p_poligon
  ) THEN
    RAISE EXCEPTION 'Koordinate poligona su izvan dopustenog raspona' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT
    l.id,
    l.naziv,
    ST_X(l.geom),
    ST_Y(l.geom)
  FROM app.lokacija l
  WHERE l.korisnik_id = p_korisnik_id

  AND ST_Covers(p_poligon, l.geom)
  AND (
    NOT p_samo_posjecene
    OR EXISTS (
      SELECT 1
      FROM app.posjet p
      WHERE p.lokacija_id = l.id AND p.korisnik_id = p_korisnik_id
    )
  )

  ORDER BY l.id;
END;
$$;

CREATE OR REPLACE FUNCTION app.lokacije_u_prikazu(
  p_korisnik_id bigint,
  p_zapad double precision,
  p_jug double precision,
  p_istok double precision,
  p_sjever double precision,
  p_samo_posjecene boolean DEFAULT false
)
RETURNS TABLE (
  id bigint,
  naziv text,
  longitude double precision,
  latitude double precision
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_podrucje geometry;
BEGIN
  PERFORM app._tocka_pretrage(p_zapad, p_jug);
  PERFORM app._tocka_pretrage(p_istok, p_sjever);

  IF p_zapad >= p_istok OR p_jug >= p_sjever THEN RAISE EXCEPTION 'Mora vrijediti zapad < istok i jug < sjever' USING ERRCODE = '22023';
  END IF;

  v_podrucje := ST_MakeEnvelope(
    p_zapad,
    p_jug,
    p_istok,
    p_sjever,
    4326
  );

  RETURN QUERY
  SELECT
    p.id,
    p.naziv,
    p.longitude,
    p.latitude
  FROM app.lokacije_u_poligonu(
    p_korisnik_id,
    v_podrucje,
    p_samo_posjecene
  ) p

  ORDER BY p.id;
END;
$$;

CREATE OR REPLACE FUNCTION app.najblize_lokacije(
  p_korisnik_id bigint,
  p_longitude double precision,
  p_latitude double precision,
  p_broj integer DEFAULT 10,
  p_samo_posjecene boolean DEFAULT false
)
RETURNS TABLE (
  id bigint,
  naziv text,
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
  IF p_korisnik_id IS NULL
    OR p_korisnik_id <= 0
    OR p_samo_posjecene IS NULL THEN RAISE EXCEPTION 'Neispravni parametri pretrage' USING ERRCODE = '22023';
  END IF;

  IF p_broj IS NULL OR p_broj < 1 THEN RAISE EXCEPTION 'Broj rezultata mora biti pozitivan' USING ERRCODE = '22023';
  END IF;

  v_tocka := app._tocka_pretrage(
    p_longitude,
    p_latitude
  );

  RETURN QUERY
  SELECT
    l.id,
    l.naziv,
    ST_X(l.geom),
    ST_Y(l.geom),
    ST_Distance(
      l.geom::geography,
      v_tocka::geography
    )
  FROM app.lokacija l
  WHERE l.korisnik_id = p_korisnik_id

  AND (
    NOT p_samo_posjecene
    OR EXISTS (
      SELECT 1
      FROM app.posjet p
      WHERE p.lokacija_id = l.id
        AND p.korisnik_id = p_korisnik_id
    )
  )

  ORDER BY
    ST_Distance(
        l.geom::geography,
        v_tocka::geography
    ),
    l.id

  LIMIT p_broj;
END;
$$;

COMMIT;