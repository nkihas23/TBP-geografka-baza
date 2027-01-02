import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ApiError, apiRequest, porukaGreske } from "../../api";
import type {
  LokacijaURadijusu,
  RezultatRadijusa,
  Sesija,
  Tocka,
} from "../../types";
import KartaRadijusa from "./KartaRadijusa";

type Props = {
  sesija: Sesija;
  onOdjava: (poruka?: string) => void;
  onNatrag: () => void;
};

export default function PretragaRadijusom({sesija, onOdjava, onNatrag}: Props) {
  const [srediste, setSrediste] = useState<Tocka | null>(null);
  const [radijusKm, setRadijusKm] = useState("5");
  const [rezultat, setRezultat] = useState<RezultatRadijusa | null>(null);

  const [ucitavanje, setUcitavanje] = useState(false);
  const [greska, setGreska] = useState("");

  const zahtjevRef = useRef<AbortController | null>(null);
  const naslovRef = useRef<HTMLHeadingElement>(null);
  const kartaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    naslovRef.current?.focus();

    return () => {
      zahtjevRef.current?.abort();
    };
  }, []);

  function odaberiSrediste(tocka: Tocka) {
    if (ucitavanje) return;

    setSrediste(tocka);
    setRezultat(null);
    setGreska("");
  }

  async function pretrazi(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (ucitavanje || zahtjevRef.current) return;

    if (!srediste) {
      setGreska("Najprije odaberi središte pretrage na karti.");

      kartaRef.current
        ?.querySelector<HTMLElement>(".leaflet-container")
        ?.focus();

      return;
    }

    const radijusM = Number(radijusKm) * 1000;

    if (!Number.isFinite(radijusM) || radijusM <= 0) {
      setGreska("Radijus mora biti pozitivan konačan broj.");
      return;
    }

    const controller = new AbortController();
    zahtjevRef.current = controller;

    setUcitavanje(true);
    setGreska("");
    setRezultat(null);

    const parametri = new URLSearchParams({
      longitude: String(srediste.longitude),
      latitude: String(srediste.latitude),
      radijus_m: String(radijusM),
      samo_posjecene: "false",
    });

    try {
      const odgovor = await apiRequest<{
        lokacije: LokacijaURadijusu[];
      }>(
        `/prostor/radijus?${parametri.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${sesija.token}`,
          },
          signal: controller.signal,
        },
      );

      if (controller.signal.aborted) return;

      setRezultat({
        srediste,
        radijusM,
        lokacije: odgovor.lokacije,
      });
    } catch (error) {
      if (controller.signal.aborted) return;

      if (error instanceof ApiError && error.status === 401) {
        onOdjava("Prijava je istekla. Prijavi se ponovno.");
        return;
      }

      setGreska(porukaGreske(error));
    } finally {
      if (zahtjevRef.current === controller) {
        zahtjevRef.current = null;
      }

      if (!controller.signal.aborted) {
        setUcitavanje(false);
      }
    }
  }

  return (
    <div className="min-h-dvh bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <h1
            ref={naslovRef}
            tabIndex={-1}
            className="text-2xl font-bold focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            Pretraga po radijusu
          </h1>

          <button
            type="button"
            onClick={onNatrag}
            className="min-h-12 rounded-lg border border-slate-500 px-4 font-medium hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            Natrag na moje lokacije
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-5 p-4 sm:p-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <search>
            <h2 className="text-lg font-semibold">
              Uvjeti pretrage
            </h2>

            <p className="mt-2 text-sm text-slate-600">
              Odaberi središte na karti i upiši radijus.
              Pretražuju se tvoje spremljene lokacije.
            </p>

            <p role="status" className="mt-4 text-sm">
              {srediste
                ? `Središte: ${srediste.latitude.toFixed(5)}, ${srediste.longitude.toFixed(5)}`
                : "Središte još nije odabrano."}
            </p>

            <form onSubmit={pretrazi} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="radijus-km"
                  className="font-medium"
                >
                  Radijus u kilometrima (obavezno)
                </label>

                <input
                  id="radijus-km"
                  name="radijus_km"
                  type="number"
                  inputMode="decimal"
                  min="0.1"
                  step="0.1"
                  required
                  value={radijusKm}
                  disabled={ucitavanje}
                  onChange={(event) => {
                    setRadijusKm(event.target.value);
                    setRezultat(null);
                    setGreska("");
                  }}
                  className="mt-2 min-h-12 w-full rounded-lg border border-slate-500 px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                />
              </div>

              <button
                type="submit"
                disabled={ucitavanje}
                className="min-h-12 w-full rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-wait disabled:opacity-60"
              >
                {ucitavanje ? "Pretraživanje..." : "Pretraži"}
              </button>
            </form>
          </search>

          <div role="alert">
            {greska && (
              <p className="mt-4 rounded-lg bg-red-50 p-3 text-red-800">
                {greska}
              </p>
            )}
          </div>

          <section className="mt-6 border-t border-slate-200 pt-5">
            <h2 className="text-lg font-semibold">
              Rezultati
            </h2>

            <p role="status" className="mt-2 text-sm text-slate-600">
              {rezultat
                ? `Pronađeno lokacija: ${rezultat.lokacije.length}`
                : ""}
            </p>

            {rezultat?.lokacije.length === 0 && (
              <p className="mt-3 text-sm text-slate-600">
                U odabranom radijusu nema tvojih lokacija.
              </p>
            )}

            <ol className="mt-4 list-decimal space-y-4 pl-5">
              {rezultat?.lokacije.map((lokacija) => (
                <li key={lokacija.id} className="break-words">
                  <p className="font-semibold">
                    {lokacija.naziv}
                  </p>

                  <p className="mt-1 text-sm text-slate-600">
                    Udaljenost od središta:{" "}
                    {Math.round(
                      lokacija.udaljenost_m,
                    ).toLocaleString("hr-HR")}
                    {" "}m
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section className="min-w-0">
          <h2 className="mb-3 text-lg font-semibold">
            Područje pretrage
          </h2>

          <div
            ref={kartaRef}
            className="isolate overflow-hidden rounded-xl border border-slate-300"
          >
            <KartaRadijusa
              srediste={srediste}
              rezultat={rezultat}
              onOdabir={odaberiSrediste}
              zakljucano={ucitavanje}
            />
          </div>

          <p className="mt-3 text-sm text-slate-600">
            Klikni na kartu za odabir središta.Tipkovnicom pomakni kartu strelicama i odaberi središte tipkom Enter. Zelene oznake predstavljaju rezultate pretrage.
          </p>
        </section>
      </main>
    </div>
  );
}