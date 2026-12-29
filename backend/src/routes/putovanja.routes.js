import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../auth.js';
import {
  isValidId,
  isValidDate,
  httpError,
  handleRouteError,
} from '../utils/routeHelpers.js';

const router = Router();

router.use(requireAuth);

function readTrip(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw httpError(400, 'Pošalji podatke putovanja kao JSON objekt');
  }

  const {
    naziv,
    opis = null,
    datum_pocetka,
    datum_zavrsetka,
  } = body;

  if (typeof naziv !== 'string' || naziv.trim() === '') {
    throw httpError(400, 'Naziv putovanja je obavezan');
  }

  if (opis !== null && typeof opis !== 'string') {
    throw httpError(400, 'Opis mora biti tekst ili null');
  }

  if (
    !isValidDate(datum_pocetka) ||
    !isValidDate(datum_zavrsetka)
  ) {
    throw httpError(400, 'Datumi moraju biti valjani u formatu YYYY-MM-DD');
  }

  if (datum_zavrsetka < datum_pocetka) {
    throw httpError(400, 'Završetak putovanja ne može biti prije početka');
  }

  return {
    naziv: naziv.trim(),
    opis,
    datum_pocetka,
    datum_zavrsetka,
  };
}

const tripFields = `
  id,
  naziv,
  opis,
  to_char(datum_pocetka, 'YYYY-MM-DD') AS datum_pocetka,
  to_char(datum_zavrsetka, 'YYYY-MM-DD') AS datum_zavrsetka,
  kreirano_at
`;

router.param('id', (_req, _res, next, id) => {
  if (!isValidId(id)) {
    return next(httpError(400, 'Neispravan ID putovanja'));
  }

  next();
});

router.get('/', async (req, res) => {
  const result = await pool.query(
    `
      SELECT ${tripFields}
      FROM app.putovanje
      WHERE korisnik_id = $1
      ORDER BY datum_pocetka DESC, id DESC
    `,
    [req.user.id]
  );

  res.json({ putovanja: result.rows });
});

router.get('/:id', async (req, res) => {
  const result = await pool.query(
    `
      SELECT ${tripFields}
      FROM app.putovanje
      WHERE id = $1 AND korisnik_id = $2
    `,
    [req.params.id, req.user.id]
  );

  if (result.rows.length === 0) {
    throw httpError(404, 'Putovanje nije pronađeno');
  }

  res.json({ putovanje: result.rows[0] });
});

router.post('/', async (req, res) => {
  const trip = readTrip(req.body);

  const result = await pool.query(
    `
      INSERT INTO app.putovanje (
        korisnik_id, naziv, opis, datum_pocetka, datum_zavrsetka
      )
      VALUES ($1, $2, $3, $4, $5)
      RETURNING ${tripFields}
    `,
    [
      req.user.id,
      trip.naziv,
      trip.opis,
      trip.datum_pocetka,
      trip.datum_zavrsetka,
    ]
  );

  res.status(201).json({ putovanje: result.rows[0] });
});

router.put('/:id', async (req, res) => {
  const trip = readTrip(req.body);

  const result = await pool.query(
    `
      UPDATE app.putovanje
      SET naziv = $3,
          opis = $4,
          datum_pocetka = $5,
          datum_zavrsetka = $6
      WHERE id = $1 AND korisnik_id = $2
      RETURNING ${tripFields}
    `,
    [
      req.params.id,
      req.user.id,
      trip.naziv,
      trip.opis,
      trip.datum_pocetka,
      trip.datum_zavrsetka,
    ]
  );

  if (result.rows.length === 0) {
    throw httpError(404, 'Putovanje nije pronađeno');
  }

  res.json({ putovanje: result.rows[0] });
});

router.delete('/:id', async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const trip = await client.query(
      `
        SELECT id
        FROM app.putovanje
        WHERE id = $1 AND korisnik_id = $2
        FOR UPDATE
      `,
      [req.params.id, req.user.id]
    );

    if (trip.rows.length === 0) {
      throw httpError(404, 'Putovanje nije pronađeno');
    }

    await client.query(
      `
        UPDATE app.posjet
        SET putovanje_id = NULL
        WHERE putovanje_id = $1 AND korisnik_id = $2
      `,
      [req.params.id, req.user.id]
    );

    await client.query(
      `
        DELETE FROM app.putovanje
        WHERE id = $1 AND korisnik_id = $2
      `,
      [req.params.id, req.user.id]
    );

    await client.query('COMMIT');

    res.status(204).send();
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

router.use(handleRouteError);

export default router;