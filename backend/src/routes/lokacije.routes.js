import { Router } from 'express';

import { pool } from '../db.js';
import { requireAuth } from '../auth.js';

const router = Router();

router.use(requireAuth);

function isValidId(value) {
  if (
    typeof value !== 'string' &&
    typeof value !== 'number'
  ) {
    return false;
  }

  if (
    typeof value === 'number' &&
    !Number.isSafeInteger(value)
  ) {
    return false;
  }

  const text = String(value);

  return (
    /^[1-9]\d{0,18}$/.test(text) &&
    BigInt(text) <= 9223372036854775807n
  );
}


function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  throw error;
}


function readLocation(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body)
  ) {
    badRequest('Pošalji podatke lokacije kao JSON objekt');
  }

  const {
    naziv,
    longitude,
    latitude,
    opis = null,
    kategorija_id = null,
  } = body;

  if (typeof naziv !== 'string' || naziv.trim() === '') {
    badRequest('Naziv lokacije je obavezan');
  }

  if (
    typeof longitude !== 'number' ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    badRequest('Geografska dužina mora biti broj između -180 i 180');
  }

  if (
    typeof latitude !== 'number' ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90
  ) {
    badRequest('Geografska širina mora biti broj između -90 i 90');
  }

  if (opis !== null && typeof opis !== 'string') {
    badRequest('Opis mora biti tekst ili null');
  }

  if (kategorija_id !== null && !isValidId(kategorija_id)) {
    badRequest('Kategorija mora biti valjan ID ili null');
  }

  return {
    naziv: naziv.trim(),
    longitude,
    latitude,
    opis,
    kategorija_id:
      kategorija_id === null ? null : String(kategorija_id),
  };
}

const selectLocations = `
  SELECT
    l.id,
    l.naziv,
    l.opis,
    l.kategorija_id,
    k.naziv AS kategorija,
    ST_X(l.geom) AS longitude,
    ST_Y(l.geom) AS latitude,
    l.drzava_id,
    d.naziv AS drzava,
    l.regija_id,
    r.naziv AS regija,
    l.najblizi_grad_id,
    g.naziv AS najblizi_grad,
    l.kreirano_at,
    l.azurirano_at
  FROM lokacije l
  LEFT JOIN app.kategorija k ON k.id = l.kategorija_id
  LEFT JOIN geo.drzava d ON d.id = l.drzava_id
  LEFT JOIN geo.regija r ON r.id = l.regija_id
  LEFT JOIN geo.grad g ON g.id = l.najblizi_grad_id
`;

router.param('id', (_req, res, next, id) => {
  if (!isValidId(id)) {
    return res.status(400).json({
      message: 'Neispravan ID lokacije',
    });
  }

  next();
});

router.get('/', async (req, res) => {
  const result = await pool.query(
    `
      WITH lokacije AS (
        SELECT *
        FROM app.lokacija
        WHERE korisnik_id = $1
      )
      ${selectLocations}
      ORDER BY l.kreirano_at DESC, l.id DESC
    `,
    [req.user.id]
  );

  res.json({
    lokacije: result.rows,
  });
});

router.get('/:id', async (req, res) => {
  const result = await pool.query(
    `
      WITH lokacije AS (
        SELECT *
        FROM app.lokacija
        WHERE id = $1
          AND korisnik_id = $2
      )
      ${selectLocations}
    `,
    [req.params.id, req.user.id]
  );

  if (result.rows.length === 0) {
    return res.status(404).json({
      message: 'Lokacija nije pronađena',
    });
  }

  res.json({
    lokacija: result.rows[0],
  });
});

router.post('/', async (req, res) => {
  const location = readLocation(req.body);

  const result = await pool.query(
    `
      WITH lokacije AS (
        INSERT INTO app.lokacija (
          korisnik_id,
          naziv,
          opis,
          kategorija_id,
          geom
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          ST_SetSRID(
            ST_MakePoint(
              $5::double precision,
              $6::double precision
            ),
            4326
          )
        )
        RETURNING *
      )
      ${selectLocations}
    `,
    [
      req.user.id,
      location.naziv,
      location.opis,
      location.kategorija_id,
      location.longitude,
      location.latitude,
    ]
  );

  res.status(201).json({
    lokacija: result.rows[0],
  });
});

router.put('/:id', async (req, res) => {
  const location = readLocation(req.body);

  const result = await pool.query(
    `
      WITH lokacije AS (
        UPDATE app.lokacija
        SET
          naziv = $3,
          opis = $4,
          kategorija_id = $5,
          geom = ST_SetSRID(
            ST_MakePoint(
              $6::double precision,
              $7::double precision
            ),
            4326
          )
        WHERE id = $1
          AND korisnik_id = $2
        RETURNING *
      )
      ${selectLocations}
    `,
    [
      req.params.id,
      req.user.id,
      location.naziv,
      location.opis,
      location.kategorija_id,
      location.longitude,
      location.latitude,
    ]
  );

  if (result.rows.length === 0) {
    return res.status(404).json({
      message: 'Lokacija nije pronađena',
    });
  }

  res.json({
    lokacija: result.rows[0],
  });
});

router.delete('/:id', async (req, res) => {
  const result = await pool.query(
    `
      DELETE FROM app.lokacija
      WHERE id = $1
        AND korisnik_id = $2
      RETURNING id
    `,
    [req.params.id, req.user.id]
  );

  if (result.rows.length === 0) {
    return res.status(404).json({
      message: 'Lokacija nije pronađena',
    });
  }

  res.status(204).send();
});


// Pogreske vezane uz ove rute.

router.use((error, req, res, next) => {
  if (error.status === 400) {
    return res.status(400).json({
      message: error.message,
    });
  }

  if (error.code === '23503') {
    if (req.method === 'DELETE') {
      return res.status(409).json({
        message: 'Lokacija ima evidentirane posjete i ne može se obrisati',
      });
    }

    return res.status(400).json({
      message: 'Odabrana kategorija ili povezani zapis ne postoji',
    });
  }

  if (
    error.code === '23514' ||
    error.code === '23502' ||
    error.code === '22023'
  ) {
    return res.status(400).json({
      message: 'Podaci lokacije nisu valjani',
    });
  }

  next(error);
});

export default router;