import express from "express"
import { checkDatabase } from "./db.js"

const app = express()

app.disable("x-powered-by")
app.use(express.json({limit: "100kb"}))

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

export default app;