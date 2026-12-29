import { useEffect, useState } from "react";
import { apiRequest } from "./api";
import Karta from "./componentes/Karta";

type DataBaseHealth = {
  status:string;
  database:string;
  postgis:string;
  countries:number;
}

function App() {
  const [health, setHealth] = useState<DataBaseHealth | null>(null);
  const[error, setError] = useState<string |null >(null);

  useEffect(() => {
    const controller = new AbortController();

    apiRequest<DataBaseHealth>("/health/db", {
      signal:controller.signal
    }).then((data) => {
      if(!controller.signal.aborted){
        setHealth(data);
      }
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;

      if (error instanceof DOMException) {
        if (error.name === 'AbortError') return;

        if (error.name === 'TimeoutError') {
          setError('Provjera veze traje predugo. Provjeri backend.');
          return;
        }
      }

      setError(
        error instanceof Error
          ? error.message
          : 'Povezivanje s API-jem nije uspjelo'
      );
    });

    return () => controller.abort();
  }, []);

  return (
    <div className="@container mx-auto min-h-dvh max-w-[100rem] p-4 sm:p-6">
      <header className="mb-6 flex flex-col gap-3 @4xl:flex-row @4xl:item-center @4xl:justify-between">
        <div>
          <p className="mb-1 text-sm font-semibold text-emerald-700">
            Teorija baze podataka
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Posjećene lokacije
          </h1>
        </div>

        <p className="text-sm text-slate-600">
          Geografska evidencija i pregled putovanja
        </p>
      </header>

      <main className="grid grid-cols-1 gap-4 @4xl:grid-cols-[20rem_minmax(0,1fr)]">
        <aside className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 id="status-title" className="mb-4 text-lg font-semibold">Veza s bazom</h2>

          <div>
            {error ? (
              <p className="text-sm text-red-700 [overflow-wrap:anywhere]">
                {error}
              </p>
            ) : health ? (
              <>
                <p className="mb-5 text-sm font-medium text-emerald-700">
                  Povezivanje je uspješno.
                </p>

                <dl className="grid gap-4 text-sm">
                  <div>
                    <dt className="text-slate-500">Baza</dt>
                    <dd className="mt-1 font-medium [overflow-wrap:anywhere]">
                      {health.database}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-slate-500">PostGIS</dt>
                    <dd className="mt-1 font-medium [overflow-wrap:anywhere]">
                      {health.postgis}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-slate-500">
                      Države i teritoriji
                    </dt>
                    <dd className="mt-1 font-medium">
                      {health.countries}
                    </dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="text-sm text-slate-600">
                Provjeravam vezu…
              </p>
            )}
          </div>

          <p className="mt-8 text-sm leading-6 text-slate-500">
            Kartu pomiči povlačenjem. Za približavanje koristi kontrole + i -.
          </p>
        </aside>

        <section className="isolate min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <Karta />
        </section>
      </main>
    </div>
  )
}

export default App
