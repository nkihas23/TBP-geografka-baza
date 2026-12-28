BEGIN;

CREATE OR REPLACE FUNCTION app.posjeti_putovanja(
  p_korisnik_id bigint,
  p_putovanje_id bigint
)
RETURNS TABLE (
  posjet_id bigint,
  lokacija_id bigint,
  naziv_lokacije text,
  datum_posjeta date,
  redoslijed_u_danu integer,
  ocjena smallint,
  biljeska text,
  geom geometry
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
  IF p_korisnik_id IS NULL
    OR p_korisnik_id <= 0
    OR p_putovanje_id IS NULL
    OR p_putovanje_id <= 0 THEN
    RAISE EXCEPTION 'Neispravni identifikatori' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.putovanje t
    WHERE t.id = p_putovanje_id AND t.korisnik_id = p_korisnik_id
  ) THEN
      RAISE EXCEPTION 'Putovanje ne postoji ili ne pripada korisniku' USING ERRCODE = 'P0002';
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    l.id,
    l.naziv,
    p.datum_posjeta,
    p.redoslijed_u_danu,
    p.ocjena,
    p.biljeska,
    l.geom
  FROM app.posjet p
  JOIN app.lokacija l
    ON l.id = p.lokacija_id
    AND l.korisnik_id = p.korisnik_id
  WHERE p.korisnik_id = p_korisnik_id AND p.putovanje_id = p_putovanje_id
  ORDER BY
    p.datum_posjeta,
    p.redoslijed_u_danu,
    p.id;
END;
$$;

CREATE OR REPLACE FUNCTION app.linija_putovanja(
  p_korisnik_id bigint,
  p_putovanje_id bigint
)
RETURNS TABLE (
  broj_posjeta bigint,
  broj_lokacija bigint,
  duljina_m double precision,
  geom geometry
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_tocke geometry[];
  v_razlicite_tocke bigint;
BEGIN
  SELECT
    count(*),
    count(DISTINCT p.lokacija_id),
    count(DISTINCT ST_AsEWKB(p.geom)),
    array_agg(
      p.geom
      ORDER BY
        p.datum_posjeta,
        p.redoslijed_u_danu,
        p.posjet_id
    )
  INTO
    broj_posjeta,
    broj_lokacija,
    v_razlicite_tocke,
    v_tocke
  FROM app.posjeti_putovanja(
    p_korisnik_id,
    p_putovanje_id
  ) p;

  IF v_razlicite_tocke < 2 THEN
    duljina_m := 0;
    geom := NULL;
  ELSE
    geom := ST_MakeLine(v_tocke);
    duljina_m := ST_Length(geom::geography);
  END IF;

  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION app.putovanje_geojson(
  p_korisnik_id bigint,
  p_putovanje_id bigint
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_features jsonb;
  v_linija record;
BEGIN
  SELECT *
  INTO STRICT v_linija
  FROM app.linija_putovanja(
      p_korisnik_id,
      p_putovanje_id
  );

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'type', 'Feature',
        'id', 'posjet_' || p.posjet_id::text,
        'geometry', ST_AsGeoJSON(p.geom, 9, 0)::jsonb,
        'properties', jsonb_build_object(
          'tip', 'posjet',
          'posjet_id', p.posjet_id,
          'lokacija_id', p.lokacija_id,
          'naziv', p.naziv_lokacije,
          'datum_posjeta', p.datum_posjeta,
          'redoslijed_u_danu', p.redoslijed_u_danu,
          'ocjena', p.ocjena,
          'biljeska', p.biljeska
        )
      )
      ORDER BY
        p.datum_posjeta,
        p.redoslijed_u_danu,
        p.posjet_id
    ),
    '[]'::jsonb
  )
  INTO v_features
  FROM app.posjeti_putovanja(
    p_korisnik_id,
    p_putovanje_id
  ) p;

  IF v_linija.geom IS NOT NULL THEN
    v_features := v_features || jsonb_build_array(
      jsonb_build_object(
        'type', 'Feature',
        'id', 'putovanje_' || p_putovanje_id::text,
        'geometry',
          ST_AsGeoJSON(v_linija.geom, 9, 0)::jsonb,
        'properties', jsonb_build_object(
          'tip', 'linija_putovanja',
          'putovanje_id', p_putovanje_id,
          'broj_posjeta', v_linija.broj_posjeta,
          'broj_lokacija', v_linija.broj_lokacija,
          'duljina_m', v_linija.duljina_m
        )
      )
    );
  END IF;

  RETURN jsonb_build_object(
    'type', 'FeatureCollection',
    'features', v_features
  );
END;
$$;

-- null kod putovanja id znaci sva korisnikova putovanja
CREATE OR REPLACE FUNCTION app.drzave_posjeta_geojson(
  p_korisnik_id bigint,
  p_putovanje_id bigint DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_rezultat jsonb;
BEGIN
  IF p_korisnik_id IS NULL OR p_korisnik_id <= 0 THEN
    RAISE EXCEPTION 'Neispravan identifikator korisnika' USING ERRCODE = '22023';
  END IF;

  IF p_putovanje_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM app.putovanje t
      WHERE t.id = p_putovanje_id
        AND t.korisnik_id = p_korisnik_id
    ) THEN
      RAISE EXCEPTION 'Putovanje ne postoji ili ne pripada korisniku' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  WITH statistika AS (
    SELECT
      l.drzava_id,
      count(*) AS broj_posjeta,
      count(DISTINCT l.id) AS broj_lokacija
    FROM app.posjet p
    JOIN app.lokacija l
      ON l.id = p.lokacija_id
      AND l.korisnik_id = p.korisnik_id
    WHERE p.korisnik_id = p_korisnik_id
      AND l.drzava_id IS NOT NULL
      AND (
        p_putovanje_id IS NULL
        OR p.putovanje_id = p_putovanje_id
      )
    GROUP BY l.drzava_id
  )
  SELECT jsonb_build_object(
    'type', 'FeatureCollection',
    'features', COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'type', 'Feature',
          'id', d.id,
          'geometry', ST_AsGeoJSON(
            ST_ForcePolygonCCW(d.geom),
            9,
            0
          )::jsonb,
          'properties', jsonb_build_object(
            'drzava_id', d.id,
            'sifra', d.sifra,
            'naziv', d.naziv,
            'broj_posjeta', s.broj_posjeta,
            'broj_lokacija', s.broj_lokacija
          )
        )
        ORDER BY d.sifra
      ),
      '[]'::jsonb
    )
  )
  INTO v_rezultat
  FROM statistika s
  JOIN geo.drzava d ON d.id = s.drzava_id;

  RETURN v_rezultat;
END;
$$;

COMMIT;