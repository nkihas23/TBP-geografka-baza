import { useEffect, useRef, useState } from "react";
import { ApiError, apiRequest, porukaGreske } from "../api";
import type { Lokacija, Sesija } from "../types";
import Karta from "./Karta";

type Props = {
  sesija: Sesija;
  onOdjava: (poruka?: string) => void;
};

export default function PregledLokacija({ sesija, onOdjava }: Props) {
  const [lokacije, setLokacije] = useState<Lokacija[]>([]);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState("");
  const [osvjezenje, setOsvjezenje] = useState(0);
  const naslovRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    naslovRef.current?.focus();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function dohvatiLokacije() {
      try {
        const odgovor = await apiRequest<{ lokacije: Lokacija[] }>(
          "/lokacije",
          {
            headers: {
              Authorization: `Bearer ${sesija.token}`,
            },
            signal: controller.signal,
          },
        );

        if (!controller.signal.aborted) {
          setLokacije(odgovor.lokacije);
        }
      } catch (error) {
        if (controller.signal.aborted) return;

        if (error instanceof ApiError && error.status === 401) {
          onOdjava("Prijava je istekla. Prijavi se ponovno.");
          return;
        }

        setGreska(porukaGreske(error));
      } finally {
        if (!controller.signal.aborted) {
          setUcitavanje(false);
        }
      }
    }

    void dohvatiLokacije();

    return () => controller.abort();
  }, [sesija.token, osvjezenje, onOdjava]);

  function osvjezi() {
    setGreska("");
    setUcitavanje(true);
    setOsvjezenje((vrijednost) => vrijednost + 1);
  }

  return (
    <div className="min-h-dvh bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div className="min-w-0">
            <h1
              ref={naslovRef}
              tabIndex={-1}
              className="text-2xl font-bold focus-visible:outline-2 focus-visible:outline-emerald-700"
            >
              Moje lokacije
            </h1>

            <p className="mt-1 break-words text-sm text-slate-600">
              Prijavljen: {sesija.user.korisnicko_ime}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOdjava()}
            className="min-h-12 rounded-lg border border-slate-500 px-4 font-medium hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            Odjavi se
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-5 p-4 sm:p-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold">Popis lokacija</h2>

          <button
            type="button"
            onClick={osvjezi}
            disabled={ucitavanje}
            className="mt-4 min-h-12 w-full rounded-lg bg-emerald-700 px-4 font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-wait disabled:opacity-60"
          >
            {ucitavanje ? "Učitavanje..." : "Osvježi lokacije"}
          </button>

          {greska && (
            <p
              role="alert"
              className="mt-4 rounded-lg bg-red-50 p-3 text-red-800"
            >
              {greska}
            </p>
          )}

          <p role="status" className="mt-4 text-sm text-slate-600">
            {!ucitavanje && !greska
              ? `Broj lokacija: ${lokacije.length}`
              : ""}
          </p>

          {!ucitavanje && !greska && lokacije.length === 0 && (
            <p className="mt-4 text-slate-600">
              Još nemaš spremljenih lokacija.
            </p>
          )}

          <ul className="mt-4 list-disc space-y-4 pl-5">
            {lokacije.map((lokacija) => (
              <li key={lokacija.id} className="break-words">
                <p className="font-semibold">{lokacija.naziv}</p>

                <p className="mt-1 text-sm text-slate-600">
                  {[lokacija.najblizi_grad, lokacija.drzava]
                    .filter(Boolean)
                    .join(", ") || "Geografski podaci nisu dostupni"}
                </p>

                {lokacija.opis && (
                  <p className="mt-1 text-sm">{lokacija.opis}</p>
                )}

                <p className="mt-1 text-xs text-slate-600">
                  {lokacija.latitude.toFixed(5)},{" "}
                  {lokacija.longitude.toFixed(5)}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="min-w-0">
          <h2 className="mb-3 text-lg font-semibold">Karta lokacija</h2>

          <div className="isolate overflow-hidden rounded-xl border border-slate-300">
            <Karta lokacije={lokacije} />
          </div>

          <p className="mt-3 text-sm text-slate-600">
            Odaberi oznaku na karti za detalje lokacije.
          </p>
        </section>
      </main>
    </div>
  );
}