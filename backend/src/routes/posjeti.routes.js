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

function readVisit(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw httpError(400, 'Pošalji podatke posjeta kao JSON objekt');
  }

  const {
    lokacija_id,
    putovanje_id = null,
    datum_posjeta,
    redoslijed_u_danu,
    ocjena = null,
    biljeska = null,
  } = body;

  if (!isValidId(lokacija_id)) {
    throw httpError(400, 'Lokacija je obavezna i mora imati valjan ID');
  }

  if (putovanje_id !== null && !isValidId(putovanje_id)) {
    throw httpError(400, 'Putovanje mora imati valjan ID ili biti null');
  }

  if (!isValidDate(datum_posjeta)) {
    throw httpError(400, 'Datum posjeta mora biti valjan u formatu YYYY-MM-DD');
  }

  if (
    !Number.isInteger(redoslijed_u_danu) ||
    redoslijed_u_danu < 1 ||
    redoslijed_u_danu > 2147483647
  ) {
    throw httpError(400, 'Redoslijed mora biti pozitivan cijeli broj');
  }

  if (
    ocjena !== null &&
    (!Number.isInteger(ocjena) || ocjena < 1 || ocjena > 5)
  ) {
    throw httpError(400, 'Ocjena mora biti cijeli broj od 1 do 5 ili null');
  }

  if (biljeska !== null && typeof biljeska !== 'string') {
    throw httpError(400, 'Bilješka mora biti tekst ili null');
  }

  return {
    lokacija_id: String(lokacija_id),
    putovanje_id:
      putovanje_id === null ? null : String(putovanje_id),
    datum_posjeta,
    redoslijed_u_danu,
    ocjena,
    biljeska,
  };
}

const selectVisits = `
  SELECT
    p.id,
    p.lokacija_id,
    l.naziv AS naziv_lokacije,
    p.putovanje_id,
    t.naziv AS naziv_putovanja,
    to_char(p.datum_posjeta, 'YYYY-MM-DD') AS datum_posjeta,
    p.redoslijed_u_danu,
    p.ocjena,
    p.biljeska,
    ST_X(l.geom) AS longitude,
    ST_Y(l.geom) AS latitude,
    p.kreirano_at
  FROM posjeti p
  JOIN app.lokacija l
    ON l.id = p.lokacija_id
    AND l.korisnik_id = p.korisnik_id
  LEFT JOIN app.putovanje t
    ON t.id = p.putovanje_id
    AND t.korisnik_id = p.korisnik_id
`;

router.param('id', (_req, _res, next, id) => {
  if (!isValidId(id)) {
    return next(httpError(400, 'Neispravan ID posjeta'));
  }

  next();
});

router.get('/', async (req, res) => {
  const tripId = req.query.putovanje_id ?? null;
  const locationId = req.query.lokacija_id ?? null;

  for (const id of [tripId, locationId]) {
    if (id !== null && !isValidId(id)) {
      throw httpError(400, 'Neispravan ID u filtru');
    }
  }

  const result = await pool.query(
    `
      WITH posjeti AS (
        SELECT *
        FROM app.posjet
        WHERE korisnik_id = $1
          AND ($2::bigint IS NULL OR putovanje_id = $2)
          AND ($3::bigint IS NULL OR lokacija_id = $3)
      )
      ${selectVisits}
      ORDER BY
        p.datum_posjeta,
        p.redoslijed_u_danu,
        p.id
    `,
    [req.user.id, tripId, locationId]
  );

  res.json({ posjeti: result.rows });
});

router.get('/:id', async (req, res) => {
  const result = await pool.query(
    `
      WITH posjeti AS (
        SELECT *
        FROM app.posjet
        WHERE id = $1 AND korisnik_id = $2
      )
      ${selectVisits}
    `,
    [req.params.id, req.user.id]
  );

  if (result.rows.length === 0) {
    throw httpError(404, 'Posjet nije pronađen');
  }

  res.json({ posjet: result.rows[0] });
});

router.post('/', async (req, res) => {
  const visit = readVisit(req.body);

  const result = await pool.query(
    `
      WITH posjeti AS (
        INSERT INTO app.posjet (
          korisnik_id,
          lokacija_id,
          putovanje_id,
          datum_posjeta,
          redoslijed_u_danu,
          ocjena,
          biljeska
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
      )
      ${selectVisits}
    `,
    [
      req.user.id,
      visit.lokacija_id,
      visit.putovanje_id,
      visit.datum_posjeta,
      visit.redoslijed_u_danu,
      visit.ocjena,
      visit.biljeska,
    ]
  );

  res.status(201).json({ posjet: result.rows[0] });
});

router.put('/:id', async (req, res) => {
  const visit = readVisit(req.body);

  const result = await pool.query(
    `
      WITH posjeti AS (
        UPDATE app.posjet
        SET lokacija_id = $3,
            putovanje_id = $4,
            datum_posjeta = $5,
            redoslijed_u_danu = $6,
            ocjena = $7,
            biljeska = $8
        WHERE id = $1 AND korisnik_id = $2
        RETURNING *
      )
      ${selectVisits}
    `,
    [
      req.params.id,
      req.user.id,
      visit.lokacija_id,
      visit.putovanje_id,
      visit.datum_posjeta,
      visit.redoslijed_u_danu,
      visit.ocjena,
      visit.biljeska,
    ]
  );

  if (result.rows.length === 0) {
    throw httpError(404, 'Posjet nije pronađen');
  }

  res.json({ posjet: result.rows[0] });
});

router.delete('/:id', async (req, res) => {
  const result = await pool.query(
    `
      DELETE FROM app.posjet
      WHERE id = $1 AND korisnik_id = $2
      RETURNING id
    `,
    [req.params.id, req.user.id]
  );

  if (result.rows.length === 0) {
    throw httpError(404, 'Posjet nije pronađen');
  }

  res.status(204).send();
});

router.use(handleRouteError);

export default router;