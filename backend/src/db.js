import pg from "pg";

const {Pool} = pg;

const requiredVariables = [
  "PGHOST",
  "PGPORT",
  "PGDATABASE",
  "PGUSER",
  "PGPASSWORD",
]

for (const name of requiredVariables){
  if(!process.env[name]){
    throw new Error(`Nedostaje postavke ${name} u .env datoteci`)
  }
}

const databasePort = Number(process.env.PGPORT)

if(!Number.isInteger(databasePort) || databasePort < 1 || databasePort > 65535){
  throw new Error("PGPORT mora biti valjan broj porta")
}

export const pool = new Pool({
  host: process.env.PGHOST,
  port: databasePort,
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,

  max: 5,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
})

pool.on('error', (error) => {
  console.error('Pogreška veze s bazom:', error.message);
});

export async function checkDatabase(){
  const result = await pool.query(`
    SELECT 
      current_database() AS database, 
      PostGIS_Version() AS postgis,
      (
        SELECT count(*)::integer FROM geo.drzava
      ) AS countries
  `);
  return result.rows[0];
}