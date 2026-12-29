import express from "express"
import { checkDatabase } from "./db.js"
import authRouter from "./routes/auth.routes.js"
import lokacijeRouter from './routes/lokacije.routes.js';
import putovanjaRouter from './routes/putovanja.routes.js';
import posjetiRouter from './routes/posjeti.routes.js';
import prostorRouter from './routes/prostor.routes.js';

const app = express()

app.disable("x-powered-by")
app.use(express.json({limit: "100kb"}))

app.use("/api/auth", authRouter)
app.use('/api/lokacije', lokacijeRouter);
app.use('/api/putovanja', putovanjaRouter);
app.use('/api/posjeti', posjetiRouter);
app.use('/api/prostor', prostorRouter);

app.get("/api/health", (_req, res) => {
  res.json({
    status: "OK",
    service: "tbp-api",
  });
})

app.get("/api/health/db", async (_req, res) => {
  try{
    const database = await checkDatabase()
    res.json({
      status: "OK",
      ...database,
    })
  }catch(err){
    console.error("Provjera baze nije uspjela", err.message)

    res.status(503).json({
      status: "error",
      message: "Baza podataka trenutačno nije dostupna",
    })
  }
})

app.use((_req, res) => {
  res.status(404).json({
    message: "Ruta ne postoji"
  })
})

app.use((error, _req, res, _next) => {
  console.error('API pogreška:', error.message);

  const status =
    Number.isInteger(error.status) &&
    error.status >= 400 &&
    error.status < 500
      ? error.status
      : 500;

  res.status(status).json({
    message:
      status < 500
        ? 'Neispravan zahtjev'
        : 'Dogodila se pogreška na serveru',
  });
});

export default app;