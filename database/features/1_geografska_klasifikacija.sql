BEGIN;

CREATE OR REPLACE FUNCTION app.odredi_geografsku_pripadnost(p_geom geometry)
RETURNS TABLE(
  drzava_id bigint,
  regija_id bigint,
  najblizi_grad_id bigint,
  udaljenost_grada_m double precision,
  broj_drzava bigint,
  broj_regija bigint
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_drzava_id bigint;
  v_regija_id bigint;
BEGIN

  -- provjera
  IF p_geom IS NULL THEN 
    RAISE EXCEPTION 'Koordinaten nisu zadane'
      USING ERRCODE = '22023';
  END IF;

  IF ST_GeometryType(p_geom) <> 'ST_Point'
    OR ST_SRID(p_geom) <> 4326
    OR ST_NDims(p_geom) <> 2 THEN
      RAISE EXCEPTION 'Očekivana je dvodimenzinalna točka u SRID-u 4326'
        USING ERRCODE = '22023';
  END IF;

  IF ST_IsEmpty(p_geom) THEN
    RAISE EXCEPTION 'Točka ne smije biti prazna'
      USING ERRCODE = '22023';
  END IF;

  IF NOT (
    ST_X(p_geom) BETWEEN -180 AND 180
      AND ST_Y(p_geom) BETWEEN -90 AND 90
  ) THEN
    RAISE EXCEPTION 'Koordinate su izvan dopuštenog raspona'
      USING ERRCODE = '22023';
  END IF;

  -- izlazne vrijednosti za nepoznatu vrijednost
  drzava_id := NULL;
  regija_id := NULL;
  najblizi_grad_id := NULL;
  udaljenost_grada_m := NULL;
  broj_drzava := 0;
  broj_regija := 0;

  -- dodjeljivanje drzave
  SELECT count(*), min(d.id)
  INTO broj_drzava, v_drzava_id
  FROM geo.drzava d
  WHERE ST_Covers(d.geom, p_geom);

  IF broj_drzava <> 1 THEN
      RETURN NEXT;
      RETURN;
  END IF;

  drzava_id := v_drzava_id;

  -- regija unutar drzave
  SELECT count(*), min(r.id)
  INTO broj_regija, v_regija_id
  FROM geo.regija r
  WHERE r.drzava_id = v_drzava_id AND ST_Covers(r.geom, p_geom);

  IF broj_regija = 1 THEN 
    regija_id := v_regija_id;
  END IF;

  -- najblizi grad (ako je ista udaljenost, prednost dobiva grad s manjim id-om)
  SELECT g.id, ST_Distance(g.geom::geography, p_geom::geography)
  INTO najblizi_grad_id, udaljenost_grada_m
  FROM geo.grad g
  WHERE g.drzava_id = v_drzava_id
  ORDER BY ST_Distance(g.geom::geography, p_geom::geography), g.id
  LIMIT 1;

  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION app.trg_klasificiraj_lokaciju()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_pripadnost record;
BEGIN
  SELECT *
  INTO v_pripadnost
  FROM app.odredi_geografsku_pripadnost(NEW.geom);

  NEW.drzava_id := v_pripadnost.drzava_id;
  NEW.regija_id := v_pripadnost.regija_id;
  NEW.najblizi_grad_id := v_pripadnost.najblizi_grad_id;

  IF v_pripadnost.broj_drzava > 1 THEN 
    RAISE WARNING 'Točku pokriva % država; država nije dodijeljena', v_pripadnost.broj_drzava;
  END IF;

  IF v_pripadnost.broj_regija > 1 THEN
    RAISE WARNING 'Točku pokriva % regija; regija nije dodijeljena', v_pripadnost.broj_regija;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER lokacija_klasifikacija
BEFORE INSERT OR UPDATE OF geom, drzava_id, regija_id, najblizi_grad_id
ON app.lokacija
FOR EACH ROW
EXECUTE FUNCTION app.trg_klasificiraj_lokaciju();

CREATE OR REPLACE FUNCTION app.trg_postavi_vrijeme_izmjene()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.azurirano_at := clock_timestamp();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER lokacija_vrijeme_izmjene
BEFORE INSERT OR UPDATE
ON app.lokacija
FOR EACH ROW
EXECUTE FUNCTION app.trg_postavi_vrijeme_izmjene();

COMMIT;