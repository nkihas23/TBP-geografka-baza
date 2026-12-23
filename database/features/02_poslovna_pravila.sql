BEGIN;

CREATE OR REPLACE FUNCTION app.trg_provjeri_datum_posjeta()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_pocetak date;
  v_zavrsetak date;
BEGIN
  IF NEW.putovanje_id IS NULL THEN 
    RETURN NEW;
  END IF;

  SELECT datum_pocetka, datum_zavrsetka
  INTO v_pocetak, v_zavrsetak
  FROM app.putovanje
  WHERE id = NEW.putovanje_id AND korisnik_id = NEW.korisnik_id
  FOR SHARE;

  IF NOT FOUND THEN 
    RAISE EXCEPTION 'Putovanje ne posotji ili ne pripada korisniku' USING ERRCODE = '23503';
  END IF;

  IF NEW.datum_posjeta NOT BETWEEN v_pocetak AND v_zavrsetak THEN
    RAISE EXCEPTION 'Datum posjeta mora biti između % i %', v_pocetak, v_zavrsetak USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER posjet_provjera_datuma
BEFORE INSERT OR UPDATE OF datum_posjeta, putovanje_id, korisnik_id
ON app.posjet
FOR EACH ROW
EXECUTE FUNCTION app.trg_provjeri_datum_posjeta();

CREATE OR REPLACE FUNCTION app.trg_provjeri_datume_putovanja()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN 
  IF EXISTS (
    SELECT 1
    FROM app.posjet p
    WHERE p.putovanje_id = OLD.id AND p.datum_posjeta NOT BETWEEN NEW.datum_pocetka AND NEW.datum_zavrsetka
  ) THEN
    RAISE EXCEPTION 'Novo razdoblje putovanja ne obuhvaća sve njegove posjete' USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER putovanje_provjera_datuma
BEFORE UPDATE OF datum_pocetka, datum_zavrsetka
ON app.putovanje
FOR EACH ROW
EXECUTE FUNCTION app.trg_provjeri_datume_putovanja();

COMMIT;