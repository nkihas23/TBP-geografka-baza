import app from './app.js';
import { pool, checkDatabase } from './db.js';

async function startServer(){
  const port = Number(process.env.PORT ?? 3000)

  if ( !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT mora biti valjan broj porta');
  }

  const database = await checkDatabase();

  console.log(`Baza povezana: ${database.database}`);

  const server = app.listen(port, '127.0.0.1', () => {
    console.log(`API radi na http://127.0.0.1:${port}`)
  })

  server.on("error", (err) => {
    console.error('HTTP server nije pokrenut:', err.message);
    process.exitCode = 1;

    pool.end().catch((poolError) => {
      console.error('Zatvaranje veza nije uspjelo:', poolError.message);
    });
  })

  function shutdown(){
    server.close(() => {
      pool.end().catch((error) => {
        console.error('Zatvaranje veza nije uspjelo:', error.message);
        process.exitCode = 1;
      });
    })
  }

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

startServer().catch(async (error) => {
  console.error('Pokretanje backenda nije uspjelo:', error.message);

  await pool.end();
  process.exitCode = 1;
});