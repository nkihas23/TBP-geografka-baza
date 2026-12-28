BEGIN;

CREATE OR REPLACE FUNCTION app._posjecene_lokacije(p_korisnik_id bigint, p_putovanje_id bigint DEFAULT NULL)
RETURNS SETOF app.lokacija
LANGUAGE plpgsql
STABLE
AS $$
BEGIN 
  IF NOT EXISTS(
    SELECT 1
    FROM app.korisnik
    WHERE id = p_korisnik_id
  )THEN RAISE EXCEPTION 'Korisnik ne postoji' USING ERRCODE = 'P0002';
  END IF;

  IF p_putovanje_id IS NOT NULL THEN  
    IF NOT EXISTS(
      SELECT 1
      FROM app.putovanje
      WHERE id = p_putovanje_id AND korisnik_id = p_korisnik_id
    )THEN RAISE EXCEPTION 'Putovanje ne postoji ili ne pripada korisniku' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  RETURN QUERY
  SELECT l.*
  FROM app.lokacija l
  WHERE l.korisnik_id = p_korisnik_id
  AND EXISTS (
    SELECT 1
    FROM app.posjet p
    WHERE p.lokacija_id = l.id
    AND p.korisnik_id = p_korisnik_id
    AND (p_putovanje_id IS NULL OR p.putovanje_id = p_putovanje_id)
  );
END;
$$;

CREATE OR REPLACE FUNCTION app.osnovna_statistika(p_korisnik_id bigint)
RETURNS TABLE(
  broj_posjeta bigint,
  broj_lokacija bigint,
  broj_putovanja_s_posjetima bigint,
  broj_drzava bigint,
  broj_kontinenta bigint
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
  RETURN QUERY
  SELECT(
    SELECT count(*)
    FROM app.posjet p
    WHERE p.korisnik_id = p_korisnik_id
  ),
  count(*),
  (
    SELECT count(DISTINCT p.putovanje_id)
    FROM app.posjet p
    WHERE p.korisnik_id = p_korisnik_id
  ),
  count(DISTINCT l.drzava_id),
  count(DISTINCT d.kontinent_id)

  FROM app._posjecene_lokacije(p_korisnik_id) l
  LEFT JOIN geo.drzava d ON d.id = l.drzava_id;
END;
$$;

CREATE OR REPLACE FUNCTION app.ukupna_udaljenost_putovanja(p_korisnik_id bigint)
RETURNS TABLE (broj_dionica bigint, udaljenost_m double precision)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
  IF NOT EXISTS(
    SELECT 1 FROM app.korisnik
    WHERE id = p_korisnik_id
  )THEN RAISE EXCEPTION 'Korisnik ne postoji' USING ERRCODE = 'P0002';
  END IF;

  RETURN QUERY
  WITH redoslijed AS (
    SELECT l.geom, 
      lag(l.geom) OVER(
        PARTITION BY p.putovanje_id ORDER BY p.datum_posjeta, p.redoslijed_u_danu, p.id
      ) AS prethodna_geom
    FROM app.posjet p
    JOIN app.lokacija l 
      ON l.id = p.lokacija_id
      AND l.korisnik_id = p.korisnik_id
    WHERE p.korisnik_id = p_korisnik_id AND p.putovanje_id IS NOT NULL
  )

  SELECT
    count(r.prethodna_geom),
    COALESCE(
      sum(
        ST_Distance(
          r.prethodna_geom::geography,
          r.geom::geography
        )
      ),
      0::double precision
    )
  FROM redoslijed r;
END;
$$;

CREATE OR REPLACE FUNCTION app.najudaljenija_lokacija(p_korisnik_id bigint)
RETURNS TABLE(
  dom_postavljen boolean,
  lokacija_id bigint,
  naziv text,
  udaljenost_m double precision,
  geom geometry
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_dom geometry;
BEGIN
  SELECT k.dom
  INTO v_dom
  FROM app.korisnik k
  WHERE k.id = p_korisnik_id;

  IF NOT FOUND THEN RAISE EXCEPTION 'Korisnik ne postoji' USING ERRCODE = 'P0002';
  END IF;

  dom_postavljen := v_dom IS NOT NULL;

  IF dom_postavljen THEN
    SELECT l.id,
      l.naziv,
      ST_Distance(
        v_dom::geography,
        l.geom::geography
      ),
      l.geom
    INTO lokacija_id, naziv, udaljenost_m, geom
    FROM app._posjecene_lokacije(p_korisnik_id) l
    ORDER BY ST_Distance(
      v_dom::geography,
      l.geom::geography
    ) DESC,
    l.id
    LIMIT 1;
  END IF;

  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION app.geografsko_srediste(p_korisnik_id bigint, p_putovanje_id bigint DEFAULT NULL)
RETURNS TABLE (
  broj_lokacija bigint,
  geom geometry,
  geojson jsonb
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_tocke geometry;
BEGIN
  SELECT count(*), ST_Collect(l.geom ORDER BY l.id)
  INTO broj_lokacija, v_tocke
  FROM app._posjecene_lokacije(p_korisnik_id, p_putovanje_id) l;

  IF broj_lokacija = 0 THEN
    geom := NULL;
    geojson := NULL;
  ELSE 
    geom := ST_Centroid(v_tocke::geography)::geometry;
    geojson := ST_AsGeoJSON(geom, 9, 0)::jsonb;
  END IF;

  RETURN NEXT;
END;
$$;

COMMIT;