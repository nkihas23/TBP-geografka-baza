import { useEffect, useRef, useState } from "react";
import { ApiError, apiRequest, porukaGreske } from "../../api";
import type { Posjet, Sesija, Tocka } from "../../types";

import KartaStatistike from "./KartaStatistike";
import type {
  OsnovnaStatistika,
  PosjecenaLokacija,
  SredisteLokacija,
  UdaljenostPutovanja,
} from "./types";

type Props={
  sesija: Sesija;
  onOdjava: (poruka?: string) => void;
  onNatrag: () => void;
}

type PodaciStatistike = {
  statistika: OsnovnaStatistika;
  udaljenost: UdaljenostPutovanja;
  lokacije: PosjecenaLokacija[];
  srediste: SredisteLokacija;
}

export default function Statistika({sesija, onOdjava, onNatrag}:Props){
  const [podaci, setPodaci] = useState<PodaciStatistike | null>(null);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState("");
  const [osvjezenje, setOsvjezenje] = useState(0);

  const naslovRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    naslovRef.current?.focus();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function dohvatiStatistiku(){
      const opcije = {
        headers:{
          Authorization: `Bearer ${sesija.token}`,
        },
        signal: controller.signal,
      }

      try{
        const [odgovorStatistika, odgovorUdaljenost, odgovorSrediste, odgovorPosjeti] = await Promise.all([
          apiRequest<{statistika: OsnovnaStatistika}>("/prostor/statistika", opcije),
          apiRequest<{udaljenost: UdaljenostPutovanja}>("/prostor/statistika/udaljenost", opcije),
          apiRequest<{srediste: SredisteLokacija}>("/prostor/statistika/srediste", opcije),
          apiRequest<{posjeti: (Posjet & Tocka)[]}>("/posjeti", opcije),
        ]);

        if(controller.signal.aborted) return;

        const jedinstveneLokacije = new Map<string, PosjecenaLokacija>();

        for (const posjet of odgovorPosjeti.posjeti) {
          jedinstveneLokacije.set(posjet.lokacija_id, {
            id: posjet.lokacija_id,
            naziv: posjet.naziv_lokacije,
            longitude: posjet.longitude,
            latitude: posjet.latitude,
          });
        }

        setPodaci({
          statistika: odgovorStatistika.statistika,
          udaljenost: odgovorUdaljenost.udaljenost,
          srediste: odgovorSrediste.srediste,
          lokacije: [...jedinstveneLokacije.values()],
        });
      }catch(error){
        if (controller.signal.aborted) return;

        if (error instanceof ApiError && error.status === 401) {
          onOdjava("Prijava je istekla. Prijavi se ponovno.");
          return;
        }

        setGreska(porukaGreske(error));
      }finally{
        if(!controller.signal.aborted){
          setUcitavanje(false);
        }
      }
    }

    void dohvatiStatistiku();

    return () => controller.abort();
  }, [sesija.token, onOdjava, osvjezenje]);

  function osvjezi(){
    if (ucitavanje) return;

    setGreska("");
    setPodaci(null);
    setUcitavanje(true);
    setOsvjezenje((vrijednost) => vrijednost + 1);
  }

  const brojaci = podaci ? [
    {
      naziv: "Posjeti",
      vrijednost: podaci.statistika.broj_posjeta,
    },
    {
      naziv: "Posjećene lokacije",
      vrijednost: podaci.statistika.broj_lokacija,
    },
    {
      naziv: "Putovanja s posjetima",
      vrijednost: podaci.statistika.broj_putovanja_s_posjetima,
    },
    {
      naziv: "Države",
      vrijednost: podaci.statistika.broj_drzava,
    },
    {
      naziv: "Kontinenti",
      vrijednost: podaci.statistika.broj_kontinenta,
    },
  ] : [];

  return (
    <div className="min-h-dvh bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <h1
            ref={naslovRef}
            tabIndex={-1}
            className="text-2xl font-bold focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            Geografska statistika
          </h1>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={osvjezi}
              disabled={ucitavanje}
              className="min-h-12 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-wait disabled:opacity-60"
            >
              {ucitavanje ? "Učitavanje..." : "Osvježi"}
            </button>

            <button
              type="button"
              onClick={onNatrag}
              className="min-h-12 rounded-lg border border-slate-500 px-4 font-medium hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Natrag na moje lokacije
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
        <p className="text-slate-600">
          Statistika svih tvojih evidentiranih posjeta.
          Spremljene lokacije bez posjeta nisu uključene.
        </p>

        <div role="alert">
          {greska && (
            <p className="rounded-lg bg-red-50 p-4 text-red-800">
              {greska}
            </p>
          )}
        </div>

        {ucitavanje && (
          <p className="text-slate-600">
            Učitavanje statistike...
          </p>
        )}

        {!ucitavanje && !greska && podaci && (
          <>
            <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {brojaci.map((brojac) => (
                <div
                  key={brojac.naziv}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >
                  <dt className="text-sm text-slate-600">
                    {brojac.naziv}
                  </dt>
                  <dd className="mt-2 text-3xl font-bold">
                    {BigInt(brojac.vrijednost).toLocaleString("hr-HR")}
                  </dd>
                </div>
              ))}
            </dl>

            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-semibold">
                Udaljenosti unutar putovanja
              </h2>

              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-slate-600">
                    Ukupna duljina poveznica
                  </dt>
                  <dd className="mt-1 text-2xl font-bold text-emerald-800">
                    {(podaci.udaljenost.udaljenost_m / 1000)
                      .toLocaleString("hr-HR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    {" "}km
                  </dd>
                </div>

                <div>
                  <dt className="text-sm text-slate-600">
                    Broj dionica između uzastopnih posjeta
                  </dt>
                  <dd className="mt-1 text-2xl font-bold">
                    {BigInt(podaci.udaljenost.broj_dionica)
                      .toLocaleString("hr-HR")}
                  </dd>
                </div>
              </dl>

              <p className="mt-4 text-sm text-slate-600">
                Baza zbraja udaljenosti između uzastopnih posjeta
                unutar svakog putovanja. Ne povezuje različita
                putovanja. Rezultat ne predstavlja cestovnu
                ni stvarno prijeđenu udaljenost.
              </p>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-semibold">
                Geografsko središte posjećenih lokacija
              </h2>

              <p className="mt-2 text-sm text-slate-600">
                Svaka različita posjećena lokacija sudjeluje jednom.
                Ponovljeni posjeti istoj lokaciji ne mijenjaju središte.
              </p>

              {podaci.srediste.geometry ? (
                <p className="my-4 text-sm">
                  Širina:{" "}
                  {podaci.srediste.geometry.coordinates[1].toFixed(6)}
                  {" · "}Dužina:{" "}
                  {podaci.srediste.geometry.coordinates[0].toFixed(6)}
                </p>
              ) : (
                <p className="my-4 text-sm text-slate-600">
                  Dodaj barem jedan posjet za izračun središta.
                </p>
              )}

              <KartaStatistike
                lokacije={podaci.lokacije}
                srediste={podaci.srediste}
              />

              <details className="mt-5">
                <summary className="cursor-pointer rounded py-3 font-medium focus-visible:outline-2 focus-visible:outline-emerald-700">
                  Posjećene lokacije ({podaci.lokacije.length})
                </summary>

                <ul className="mt-2 max-h-80 list-disc space-y-2 overflow-y-auto overscroll-contain pl-5">
                  {podaci.lokacije.map((lokacija) => (
                    <li key={lokacija.id} className="break-words">
                      {lokacija.naziv}
                      <span className="block text-sm text-slate-600">
                        {lokacija.latitude.toFixed(5)},{" "}
                        {lokacija.longitude.toFixed(5)}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            </section>
          </>
        )}
      </main>
    </div>
  );
}