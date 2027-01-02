import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { ApiError, apiRequest, porukaGreske } from "../../api";
import type { Sesija, Tocka } from "../../types";
import type { PreporuceniGrad, RezultatPreporuka } from "./types";

import KartaPreporuka from "./KartaPreporuka";

type Props = {
  sesija: Sesija;
  onOdjava: (poruka?: string) => void;
  onNatrag: () => void;
};

const polje =
  "mt-1 min-h-12 w-full rounded-lg border border-slate-500 " +
  "px-3 py-2 text-base focus-visible:outline-2 " +
  "focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

export default function PreporukeGradova({sesija, onOdjava, onNatrag}: Props) {
  const [srediste, setSrediste] = useState<Tocka | null>(null);
  const [radijusKm, setRadijusKm] = useState("100");
  const [broj, setBroj] = useState("10");
  const [pragM, setPragM] = useState("2000");

  const [rezultat, setRezultat] = useState<RezultatPreporuka | null>(null);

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

  async function dohvatiPreporuke(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (ucitavanje || zahtjevRef.current) return;

    if (!srediste) {
      setGreska("Najprije odaberi središte na karti.");

      kartaRef.current
        ?.querySelector<HTMLElement>(".leaflet-container")
        ?.focus();

      return;
    }

    const radijusM = Number(radijusKm) * 1000;
    const brojRezultata = Number(broj);
    const pragPosjecenostiM = Number(pragM);

    if (
      !Number.isFinite(radijusM) ||
      radijusM <= 0 ||
      !Number.isInteger(brojRezultata) ||
      brojRezultata < 1 ||
      brojRezultata > 100 ||
      !Number.isFinite(pragPosjecenostiM) ||
      pragPosjecenostiM < 0
    ) {
      setGreska("Provjeri radijus, broj preporuka i prag posjećenosti.");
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
      broj: String(brojRezultata),
      prag_posjecenosti_m: String(pragPosjecenostiM),
    });

    try {
      const odgovor = await apiRequest<{
        preporuke: PreporuceniGrad[];
      }>(
        `/prostor/preporuke?${parametri.toString()}`,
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
        gradovi: odgovor.preporuke,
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
            Preporuke neposjećenih gradova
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
          <search>
            <h2 className="text-lg font-semibold">
              Uvjeti preporuke
            </h2>

            <p className="mt-2 text-sm text-slate-600">
              Odaberi središte i pronađi gradove u blizini koje prema evidentiranim posjetima još nisi posjetio.
            </p>

            <p role="status" className="mt-4 text-sm">
              {srediste
                ? `Središte: ${srediste.latitude.toFixed(5)}, ${srediste.longitude.toFixed(5)}`
                : "Središte još nije odabrano."}
            </p>

            <form
              onSubmit={dohvatiPreporuke}
              className="mt-5 space-y-4"
            >
              <p className="text-sm text-slate-600">
                Sva polja su obavezna.
              </p>

              <div>
                <label htmlFor="radijus-preporuka" className="font-medium">
                  Radijus pretrage (km)
                </label>

                <input
                  id="radijus-preporuka"
                  name="radijus_km"
                  type="number"
                  min="0.1"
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
                <label htmlFor="broj-preporuka" className="font-medium">
                  Najveći broj preporuka
                </label>

                <input
                  id="broj-preporuka"
                  name="broj"
                  type="number"
                  min="1"
                  max="100"
                  step="1"
                  required
                  disabled={ucitavanje}
                  value={broj}
                  onChange={(event) => {
                    setBroj(event.target.value);
                    ponistiRezultat();
                  }}
                  className={polje}
                />
              </div>

              <div>
                <label htmlFor="prag-posjecenosti" className="font-medium">
                  Prag posjećenosti (m)
                </label>

                <p
                  id="prag-pomoc"
                  className="mt-1 text-sm text-slate-600"
                >
                  Grad se izostavlja ako imaš evidentiran posjet lokaciji unutar ove udaljenosti od točke grada.
                </p>

                <input
                  id="prag-posjecenosti"
                  name="prag_posjecenosti_m"
                  type="number"
                  min="0"
                  step="1"
                  required
                  aria-describedby="prag-pomoc"
                  disabled={ucitavanje}
                  value={pragM}
                  onChange={(event) => {
                    setPragM(event.target.value);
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
                {ucitavanje ? "Traženje preporuka..." : "Pronađi gradove"}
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

          <p role="status" className="mt-4 text-sm text-slate-600">
            {rezultat
              ? `Broj preporučenih gradova: ${rezultat.gradovi.length}`
              : ""}
          </p>

          {rezultat && (
            <>
              <h2 className="mt-5 text-lg font-semibold">
                Preporučeni gradovi
              </h2>

              {rezultat.gradovi.length === 0 && (
                <p className="mt-3 text-sm text-slate-600">
                  Nema gradova koji zadovoljavaju uvjete. Pokušaj povećati radijus ili smanjiti prag posjećenosti.
                </p>
              )}

              <ol className="mt-4 list-decimal space-y-4 pl-5">
                {rezultat.gradovi.map((grad) => (
                  <li key={grad.grad_id} className="break-words">
                    <p className="font-semibold">{grad.naziv}</p>

                    <p className="text-sm text-slate-600">
                      {grad.drzava}
                    </p>

                    <p className="mt-1 text-sm">
                      Udaljenost od središta:{" "}
                      {(grad.udaljenost_m / 1000).toLocaleString(
                        "hr-HR",
                        {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        },
                      )}
                      {" "}km
                    </p>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>

        <section className="min-w-0">
          <h2 className="mb-3 text-lg font-semibold">
            Karta preporuka
          </h2>

          <div
            ref={kartaRef}
            className="isolate overflow-hidden rounded-xl border border-slate-300"
          >
            <KartaPreporuka
              srediste={srediste}
              rezultat={rezultat}
              onOdabir={odaberiSrediste}
              zakljucano={ucitavanje}
            />
          </div>

          <p className="mt-3 text-sm text-slate-600">
            Klikni na kartu za odabir središta ili fokusiraj kartu, pomakni je strelicama i pritisni Enter. Zelene oznake predstavljaju preporučene gradove.
          </p>
        </section>
      </main>
    </div>
  );
}