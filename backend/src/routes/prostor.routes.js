import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../auth.js';
import {
  isValidId,
  httpError,
} from '../utils/routeHelpers.js';

const router = Router();

router.use(requireAuth);

function readNumber(
  source,
  key,
  {
    min = -Infinity,
    max = Infinity,
    integer = false,
    fallback,
  } = {}
) {
  const raw = source?.[key];
  const value = raw === undefined ? fallback : raw;

  if (
    (typeof value !== 'string' && typeof value !== 'number') ||
    (typeof value === 'string' && value.trim() === '')
  ) {
    throw httpError(400, `Nedostaje ili nije valjan parametar: ${key}`);
  }

  const number = Number(value);

  if (
    !Number.isFinite(number) ||
    number < min ||
    number > max ||
    (integer && !Number.isInteger(number))
  ) {
    throw httpError(400, `Neispravan parametar: ${key}`);
  }

  return number;
}

function readBoolean(source, key, fallback = false) {
  const value = source?.[key];

  if (value === undefined) return fallback;
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;

  throw httpError(400, `${key} mora biti true ili false`);
}

function readCenter(source) {
  return [
    readNumber(source, 'longitude', { min: -180, max: 180 }),
    readNumber(source, 'latitude', { min: -90, max: 90 }),
  ];
}

function readTripId(query) {
  const id = query.putovanje_id;

  if (id === undefined) return null;

  if (!isValidId(id)) {
    throw httpError(400, 'Neispravan ID putovanja');
  }

  return String(id);
}

function readPolygon(body) {
  const polygon = body?.poligon;

  if (
    !polygon ||
    typeof polygon !== 'object' ||
    !['Polygon', 'MultiPolygon'].includes(polygon.type) ||
    !Array.isArray(polygon.coordinates) ||
    polygon.crs !== undefined
  ) {
    throw httpError(
      400,
      'Pošalji GeoJSON geometriju Polygon ili MultiPolygon u WGS 84'
    );
  }

  const polygons =
    polygon.type === 'Polygon'
      ? [polygon.coordinates]
      : polygon.coordinates;

  if (polygons.length === 0) {
    throw httpError(400, 'Poligon ne smije biti prazan');
  }

  for (const rings of polygons) {
    if (!Array.isArray(rings) || rings.length === 0) {
      throw httpError(400, 'Poligon mora imati barem jedan prsten');
    }

    for (const ring of rings) {
      if (!Array.isArray(ring) || ring.length < 4) {
        throw httpError(400, 'Prsten mora imati barem četiri koordinate');
      }

      const validPoints = ring.every(
        (point) =>
          Array.isArray(point) &&
          point.length === 2 &&
          Number.isFinite(point[0]) &&
          Number.isFinite(point[1]) &&
          point[0] >= -180 &&
          point[0] <= 180 &&
          point[1] >= -90 &&
          point[1] <= 90
      );

      if (!validPoints) {
        throw httpError(400, 'Neispravne koordinate poligona');
      }

      const first = ring[0];
      const last = ring[ring.length - 1];

      if (first[0] !== last[0] || first[1] !== last[1]) {
        throw httpError(400, 'Prsten poligona mora biti zatvoren');
      }
    }
  }

  return {
    type: polygon.type,
    coordinates: polygon.coordinates,
  };
}


router.param('id', (_req, _res, next, id) => {
  if (!isValidId(id)) {
    return next(httpError(400, 'Neispravan ID putovanja'));
  }

  next();
});

router.get('/radijus', async (req, res) => {
  const center = readCenter(req.query);
  const radius = readNumber(req.query, 'radijus_m', {
    min: 0,
    fallback: 5000,
  });
  const visitedOnly = readBoolean(req.query, 'samo_posjecene');

  const result = await pool.query(
    'SELECT * FROM app.lokacije_u_radijusu($1, $2, $3, $4, $5)',
    [req.user.id, ...center, radius, visitedOnly]
  );

  res.json({ lokacije: result.rows });
});

router.post('/poligon', async (req, res) => {
  const polygon = readPolygon(req.body);
  const visitedOnly = readBoolean(req.body, 'samo_posjecene');

  try {
    const result = await pool.query(
      `
        SELECT *
        FROM app.lokacije_u_poligonu(
          $1,
          ST_GeomFromGeoJSON($2::jsonb),
          $3
        )
      `,
      [req.user.id, JSON.stringify(polygon), visitedOnly]
    );

    res.json({ lokacije: result.rows });
  } catch (error) {
    if (error.code === 'XX000') {
      throw httpError(400, 'Poligon nije moguće pretvoriti u geometriju');
    }

    throw error;
  }
});

router.get('/prikaz', async (req, res) => {
  const west = readNumber(req.query, 'zapad', {
    min: -180, max: 180,
  });
  const south = readNumber(req.query, 'jug', {
    min: -90, max: 90,
  });
  const east = readNumber(req.query, 'istok', {
    min: -180, max: 180,
  });
  const north = readNumber(req.query, 'sjever', {
    min: -90, max: 90,
  });
  const visitedOnly = readBoolean(req.query, 'samo_posjecene');

  const result = await pool.query(
    'SELECT * FROM app.lokacije_u_prikazu($1, $2, $3, $4, $5, $6)',
    [req.user.id, west, south, east, north, visitedOnly]
  );

  res.json({ lokacije: result.rows });
});

router.get('/najblize', async (req, res) => {
  const center = readCenter(req.query);
  const count = readNumber(req.query, 'broj', {
    min: 1, max: 100, integer: true, fallback: 10,
  });
  const visitedOnly = readBoolean(req.query, 'samo_posjecene');

  const result = await pool.query(
    'SELECT * FROM app.najblize_lokacije($1, $2, $3, $4, $5)',
    [req.user.id, ...center, count, visitedOnly]
  );

  res.json({ lokacije: result.rows });
});

// KRONOLOSKI POSJETI PUTOVANJA
router.get('/putovanja/:id/posjeti', async (req, res) => {
  const result = await pool.query(
    `
      SELECT
        p.posjet_id,
        p.lokacija_id,
        p.naziv_lokacije,
        to_char(p.datum_posjeta, 'YYYY-MM-DD') AS datum_posjeta,
        p.redoslijed_u_danu,
        p.ocjena,
        p.biljeska,
        ST_AsGeoJSON(p.geom, 9, 0)::jsonb AS geometry
      FROM app.posjeti_putovanja($1, $2) p
      ORDER BY
        p.datum_posjeta,
        p.redoslijed_u_danu,
        p.posjet_id
    `,
    [req.user.id, req.params.id]
  );

  res.json({ posjeti: result.rows });
});


// LINIJA I DULJINA PUTOVANJA
router.get('/putovanja/:id/linija', async (req, res) => {
  const result = await pool.query(
    `
      SELECT
        l.broj_posjeta,
        l.broj_lokacija,
        l.duljina_m,
        ST_AsGeoJSON(l.geom, 9, 0)::jsonb AS geometry
      FROM app.linija_putovanja($1, $2) l
    `,
    [req.user.id, req.params.id]
  );

  res.json({ linija: result.rows[0] });
});

router.get('/putovanja/:id/geojson', async (req, res) => {
  const result = await pool.query(
    'SELECT app.putovanje_geojson($1, $2) AS geojson',
    [req.user.id, req.params.id]
  );

  res.json(result.rows[0].geojson);
});


router.get('/drzave', async (req, res) => {
  const tripId = readTripId(req.query);

  const result = await pool.query(
    'SELECT app.drzave_posjeta_geojson($1, $2) AS geojson',
    [req.user.id, tripId]
  );

  res.json(result.rows[0].geojson);
});

router.get('/statistika', async (req, res) => {
  const result = await pool.query(
    'SELECT * FROM app.osnovna_statistika($1)',
    [req.user.id]
  );

  res.json({ statistika: result.rows[0] });
});

router.get('/statistika/udaljenost', async (req, res) => {
  const result = await pool.query(
    'SELECT * FROM app.ukupna_udaljenost_putovanja($1)',
    [req.user.id]
  );

  res.json({ udaljenost: result.rows[0] });
});

router.get('/statistika/najudaljenija', async (req, res) => {
  const result = await pool.query(
    `
      SELECT
        n.dom_postavljen,
        n.lokacija_id,
        n.naziv,
        n.udaljenost_m,
        ST_AsGeoJSON(n.geom, 9, 0)::jsonb AS geometry
      FROM app.najudaljenija_lokacija($1) n
    `,
    [req.user.id]
  );

  res.json({ najudaljenija: result.rows[0] });
});

router.get('/statistika/srediste', async (req, res) => {
  const tripId = readTripId(req.query);

  const result = await pool.query(
    `
      SELECT
        s.broj_lokacija,
        s.geojson AS geometry
      FROM app.geografsko_srediste($1, $2) s
    `,
    [req.user.id, tripId]
  );

  res.json({ srediste: result.rows[0] });
});

router.get('/grupe', async (req, res) => {
  const center = readCenter(req.query);

  const eps = readNumber(req.query, 'eps_m', {
    min: 0, max: 100000, fallback: 500,
  });

  const minimum = readNumber(req.query, 'min_lokacija', {
    min: 2,
    max: 2147483647,
    integer: true,
    fallback: 3,
  });

  const radius = readNumber(req.query, 'radijus_m', {
    min: 0, max: 100000, fallback: 50000,
  });

  const result = await pool.query(
    'SELECT * FROM app.grupiraj_lokacije($1, $2, $3, $4, $5, $6)',
    [req.user.id, ...center, eps, minimum, radius]
  );

  res.json({ grupe: result.rows });
});

router.get('/preporuke', async (req, res) => {
  const center = readCenter(req.query);

  const radius = readNumber(req.query, 'radijus_m', {
    min: 0, fallback: 100000,
  });

  const count = readNumber(req.query, 'broj', {
    min: 1, max: 100, integer: true, fallback: 10,
  });

  const threshold = readNumber(req.query, 'prag_posjecenosti_m', {
    min: 0, fallback: 2000,
  });

  const result = await pool.query(
    `
      SELECT *
      FROM app.preporuci_neposjecene_gradove($1, $2, $3, $4, $5, $6)
    `,
    [req.user.id, ...center, radius, count, threshold]
  );

  res.json({ preporuke: result.rows });
});

router.put('/dom', async (req, res) => {
  const center = readCenter(req.body);

  const result = await pool.query(
    `
      UPDATE app.korisnik
      SET dom = app._tocka_pretrage($2, $3)
      WHERE id = $1
      RETURNING
        ST_X(dom) AS longitude,
        ST_Y(dom) AS latitude
    `,
    [req.user.id, ...center]
  );

  if (result.rows.length === 0) {
    throw httpError(401, 'Korisnički račun više ne postoji');
  }

  res.json({ dom: result.rows[0] });
});


// POGRESKE PROSTORNIH RUTA
router.use((error, _req, res, next) => {
  if (
    Number.isInteger(error.status) &&
    error.status >= 400 &&
    error.status < 500
  ) {
    return res.status(error.status).json({
      message: error.message,
    });
  }

  if (error.code === '22023') {
    return res.status(400).json({
      message: error.message,
    });
  }

  if (error.code === '22003') {
    return res.status(400).json({
      message: 'Broj je izvan dopuštenog raspona',
    });
  }

  if (error.code === 'P0002') {
    return res.status(404).json({
      message: 'Korisnik ili putovanje nije pronađeno',
    });
  }

  next(error);
});

export default router;