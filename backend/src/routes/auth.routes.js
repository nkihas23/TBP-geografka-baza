import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { pool } from '../db.js';
import { createToken, requireAuth } from '../auth.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Previše pokušaja. Pokušaj ponovno kasnije.',
  },
})

const dummyHash = await bcrypt.hash(
  'probna-vrijednost-za-nepostojeceg-korisnika',
  12
);

router.post("/register", authLimiter, async (req, res) => {
  const { korisnicko_ime, email, lozinka } = req.body ?? {};

  if(typeof korisnicko_ime !== "string" || typeof email !== "string" || typeof lozinka !== "string"){
    return res.status(400).json({
      message: "Korsničko ime, e-mail su lozinka su obavezni"
    })
  }

  const username = korisnicko_ime.trim();
  const normalizedEmail = email.trim().toLowerCase();
  const usernameLength = Array.from(username).length;

  if (usernameLength < 3 || usernameLength > 50) {
    return res.status(400).json({
      message: 'Korisničko ime mora imati između 3 i 50 znakova',
    });
  }

  if (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({
      message: 'Unesi valjan e-mail',
    });
  }

  if (Array.from(lozinka).length < 5 || Buffer.byteLength(lozinka, 'utf8') > 72) {
    return res.status(400).json({
      message: 'Lozinka mora imati najmanje 5 znakova',
    });
  }

  const passwordHash = await bcrypt.hash(lozinka, 12);

  let user;

  try {
    const result = await pool.query(
      `
        INSERT INTO app.korisnik (
          korisnicko_ime,
          email,
          lozinka_hash
        )
        VALUES ($1, $2, $3)
        RETURNING id, korisnicko_ime, email, kreirano_at
      `,
      [username, normalizedEmail, passwordHash]
    );

    user = result.rows[0];
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'Korisničko ime ili e-mail već se koristi',
      });
    }

    throw error;
  }

  res.status(201).json({
    user,
    token: createToken(user.id),
  });
})

router.post("/login", authLimiter, async (req, res) => {
  const {email, lozinka} = req.body ?? {};

  if( typeof email !== 'string' || typeof lozinka !== 'string' || email.trim().length === 0 || email.trim().length > 254 ||  lozinka.length === 0 || Buffer.byteLength(lozinka, 'utf8') > 72){
    return res.status(400).json({
      message: 'Unesi e-mail i lozinku',
    });
  }
  
  const result = await pool.query(
    `
      SELECT
        id,
        korisnicko_ime,
        email,
        kreirano_at,
        lozinka_hash
      FROM app.korisnik
      WHERE lower(email) = $1
    `,
    [email.trim().toLowerCase()]
  );

  const row = result.rows[0];

  const passwordMatches = await bcrypt.compare(
    lozinka,
    row?.lozinka_hash ?? dummyHash
  );

  if (!row || !passwordMatches) {
    return res.status(401).json({
      message: 'Neispravan e-mail ili lozinka',
    });
  }

  const { lozinka_hash, ...user } = row;

  res.json({
    user,
    token: createToken(user.id),
  });
})

router.get('/me', requireAuth, async (req, res) => {
  const result = await pool.query(
    `
      SELECT id, korisnicko_ime, email, kreirano_at
      FROM app.korisnik
      WHERE id = $1
    `,
    [req.user.id]
  );

  if (result.rows.length === 0) {
    return res.status(401).json({
      message: 'Korisnički račun više ne postoji',
    });
  }

  res.json({
    user: result.rows[0],
  });
});

export default router;