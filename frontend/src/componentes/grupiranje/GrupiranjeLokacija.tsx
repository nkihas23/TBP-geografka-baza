import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ApiError, apiRequest, porukaGreske } from "../../api";
import type { Sesija, Tocka } from "../../types";
import type {
  GrupiranaLokacija,
  RezultatGrupiranja,
} from "./types";
import KartaGrupa from "./KartaGrupa";
import { bojaGrupe } from "./boje";

type Props = {
  sesija: Sesija;
  onOdjava: (poruka?: string) => void;
  onNatrag: () => void;
};

const polje =
  "mt-1 min-h-12 w-full rounded-lg border border-slate-500 " +
  "px-3 py-2 text-base focus-visible:outline-2 " +
  "focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

export default function GrupiranjeLokacija({sesija, onOdjava, onNatrag}: Props) {
  const [srediste, setSrediste] = useState<Tocka | null>(null);
  const [radijusKm, setRadijusKm] = useState("50");
  const [epsM, setEpsM] = useState("500");
  const [minLokacija, setMinLokacija] = useState("3");

  const [rezultat, setRezultat] =
    useState<RezultatGrupiranja | null>(null);

  const [ucitavanje, setUcitavanje] = useState(false);
  const [greska, setGreska] = useState("");

  const naslovRef = useRef<HTMLHeadingElement>(null);
  const kartaRef = useRef<HTMLDivElement>(null);
  const zahtjevRef = useRef<AbortController | null>(null);

  useEffect(() => {
    naslovRef.current?.focus();

    return () => {
      zahtjevRef.current?.abort();
    };
  }, []);

  function ponistiRezultat() {
    setRezultat(null);
    setGreska("");
  }

  function odaberiSrediste(tocka: Tocka) {
    if (ucitavanje) return;

    setSrediste(tocka);
    ponistiRezultat();
  }

  async function grupiraj(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (ucitavanje || zahtjevRef.current) return;

    if (!srediste) {
      setGreska("Najprije odaberi središte analize na karti.");

      kartaRef.current
        ?.querySelector<HTMLElement>(".leaflet-container")
        ?.focus();

      return;
    }

    const radijusM = Number(radijusKm) * 1000;
    const eps = Number(epsM);
    const minimum = Number(minLokacija);

    if (
      !Number.isFinite(radijusM) ||
      radijusM <= 0 ||
      radijusM > 100000 ||
      !Number.isFinite(eps) ||
      eps <= 0 ||
      eps > 100000 ||
      !Number.isInteger(minimum) ||
      minimum < 2 ||
      minimum > 2147483647
    ) {
      setGreska("Provjeri radijus, prag susjedstva i MinPoints.");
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
      eps_m: String(eps),
      min_lokacija: String(minimum),
    });

    try {
      const odgovor = await apiRequest<{
        grupe: GrupiranaLokacija[];
      }>(
        `/prostor/grupe?${parametri.toString()}`,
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
        lokacije: odgovor.grupe,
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

  const grupe = new Map<number, string>();
  let brojSuma = 0;

  for (const lokacija of rezultat?.lokacije ?? []) {
    if (lokacija.grupa_id === null) {
      brojSuma += 1;
    } else {
      grupe.set(lokacija.grupa_id, lokacija.velicina_grupe);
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
            Grupiranje lokacija — DBSCAN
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

      <main className="mx-auto grid max-w-7xl items-start gap-5 p-4 sm:p-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <section className="max-h-[80dvh] min-w-0 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold">
            Parametri analize
          </h2>

          <p className="mt-2 text-sm text-slate-600">
            Grupiraju se tvoje posjećene lokacije unutar odabranog
            područja. Svaka različita lokacija sudjeluje jednom.
          </p>

          <p role="status" className="mt-4 text-sm">
            {srediste
              ? `Središte: ${srediste.latitude.toFixed(5)}, ${srediste.longitude.toFixed(5)}`
              : "Odaberi središte klikom na kartu."}
          </p>

          <form onSubmit={grupiraj} className="mt-5 space-y-4">
            <p className="text-sm text-slate-600">
              Sva polja su obavezna.
            </p>

            <div>
              <label htmlFor="radijus-analize" className="font-medium">
                Radijus analize (km)
              </label>

              <input
                id="radijus-analize"
                name="radijus_km"
                type="number"
                min="0.1"
                max="100"
                step="0.1"
                required
                disabled={ucitavanje}
                value={radijusKm}
                onChange={(event) => {
                  setRadijusKm(event.target.value);
                  ponistiRezultat();
                }}
                className={polje}
              />
            </div>

            <div>
              <label htmlFor="eps-m" className="font-medium">
                Prag susjedstva ε (m)
              </label>

              <p id="eps-pomoc" className="mt-1 text-sm text-slate-600">
                Udaljenost za provjeru susjedstva. Cijela grupa može biti šira od ovog praga.
              </p>

              <input
                id="eps-m"
                name="eps_m"
                type="number"
                min="1"
                max="100000"
                step="1"
                required
                aria-describedby="eps-pomoc"
                disabled={ucitavanje}
                value={epsM}
                onChange={(event) => {
                  setEpsM(event.target.value);
                  ponistiRezultat();
                }}
                className={polje}
              />
            </div>

            <div>
              <label htmlFor="min-lokacija" className="font-medium">
                MinPoints
              </label>

              <p
                id="minpoints-pomoc"
                className="mt-1 text-sm text-slate-600"
              >
                Broj lokacija u ε-susjedstvu potreban za jezgrenu točku. Računa se i sama točka.
              </p>

              <input
                id="min-lokacija"
                name="min_lokacija"
                type="number"
                min="2"
                max="2147483647"
                step="1"
                required
                aria-describedby="minpoints-pomoc"
                disabled={ucitavanje}
                value={minLokacija}
                onChange={(event) => {
                  setMinLokacija(event.target.value);
                  ponistiRezultat();
                }}
                className={polje}
              />
            </div>

            <button
              type="submit"
              disabled={ucitavanje}
              className="min-h-12 w-full rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-wait disabled:opacity-60"
            >
              {ucitavanje ? "Grupiranje..." : "Grupiraj lokacije"}
            </button>
          </form>

          <div role="alert">
            {greska && (
              <p className="mt-4 rounded-lg bg-red-50 p-3 text-red-800">
                {greska}
              </p>
            )}
          </div>

          <p role="status" className="mt-4 text-sm text-slate-600">
            {rezultat
              ? `${rezultat.lokacije.length} lokacija, ${grupe.size} grupa, ${brojSuma} lokacija bez grupe.`
              : ""}
          </p>

          {rezultat && (
            <>
              <h2 className="mt-5 text-lg font-semibold">
                Grupe
              </h2>

              {rezultat.lokacije.length === 0 && (
                <p className="mt-3 text-sm text-slate-600">
                  U odabranom području nema posjećenih lokacija.
                </p>
              )}

              {rezultat.lokacije.length > 0 && grupe.size === 0 && (
                <p className="mt-3 text-sm text-slate-600">
                  Sve lokacije označene su kao šum za odabrane parametre.
                </p>
              )}

              <ul className="mt-3 list-disc space-y-2 pl-5">
                {[...grupe.entries()].map(([id, velicina]) => (
                  <li key={id}>
                    <span
                      aria-hidden="true"
                      className="mr-2 inline-block size-3 rounded-full"
                      style={{ backgroundColor: bojaGrupe(id) }}
                    />
                    Grupa {id}:{" "}
                    {BigInt(velicina).toLocaleString("hr-HR")}
                    {" "}lokacija
                  </li>
                ))}

                {brojSuma > 0 && (
                  <li>
                    <span
                      aria-hidden="true"
                      className="mr-2 inline-block size-3 rounded-full"
                      style={{ backgroundColor: bojaGrupe(null) }}
                    />
                    Šum: {brojSuma} lokacija
                  </li>
                )}
              </ul>

              <h3 className="mt-5 font-semibold">
                Lokacije u analizi
              </h3>

              <ul className="mt-3 list-disc space-y-3 pl-5">
                {rezultat.lokacije.map((lokacija) => (
                  <li key={lokacija.id} className="break-words">
                    <p className="font-medium">{lokacija.naziv}</p>

                    <p className="text-sm text-slate-600">
                      {lokacija.grupa_id === null
                        ? "Šum — bez grupe"
                        : `Grupa ${lokacija.grupa_id}`}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="min-w-0">
          <h2 className="mb-3 text-lg font-semibold">
            Karta grupa
          </h2>

          <div
            ref={kartaRef}
            className="isolate overflow-hidden rounded-xl border border-slate-300"
          >
            <KartaGrupa
              srediste={srediste}
              rezultat={rezultat}
              onOdabir={odaberiSrediste}
              zakljucano={ucitavanje}
            />
          </div>

          <p className="mt-3 text-sm text-slate-600">
            Klikni na kartu za odabir središta ili fokusiraj kartu, pomakni je strelicama i pritisni Enter. Sive lokacije predstavljaju šum.
          </p>
        </section>
      </main>
    </div>
  );
}