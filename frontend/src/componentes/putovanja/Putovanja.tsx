import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ApiError, apiRequest, porukaGreske } from "../../api";
import type { Lokacija, Putovanje, Sesija } from "../../types";
import PosjetiPutovanja from "./PosjetiPutovanja";

type Props = {
  sesija: Sesija;
  onOdjava: (poruka?: string) => void;
  onNatrag: () => void;
};

const polje =
  "mt-1 min-h-12 w-full min-w-0 rounded-lg border border-slate-500 " +
  "px-3 py-2 text-base focus-visible:outline-2 " +
  "focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

const gumb =
  "min-h-12 rounded-lg bg-emerald-700 px-4 font-semibold text-white " +
  "hover:bg-emerald-800 focus-visible:outline-2 " +
  "focus-visible:outline-offset-2 focus-visible:outline-emerald-700 " +
  "disabled:cursor-wait disabled:opacity-60";

export default function Putovanja({
  sesija,
  onOdjava,
  onNatrag,
}: Props) {
  const [putovanja, setPutovanja] = useState<Putovanje[]>([]);
  const [lokacije, setLokacije] = useState<Lokacija[]>([]);
  const [odabraniId, setOdabraniId] = useState("");

  const [ucitavanje, setUcitavanje] = useState(true);
  const [spremanje, setSpremanje] = useState(false);
  const [spremanjePosjeta, setSpremanjePosjeta] = useState(false);

  const [greska, setGreska] = useState("");
  const [greskaUnosa, setGreskaUnosa] = useState("");
  const [obavijest, setObavijest] = useState("");
  const [osvjezenje, setOsvjezenje] = useState(0);
  const [pocetak, setPocetak] = useState("");

  const naslovRef = useRef<HTMLHeadingElement>(null);
  const spremanjeRef = useRef<AbortController | null>(null);

  const zauzeto = ucitavanje || spremanje || spremanjePosjeta;

  const odabranoPutovanje =
    putovanja.find((putovanje) => putovanje.id === odabraniId);

  useEffect(() => {
    naslovRef.current?.focus();

    return () => {
      spremanjeRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function dohvatiPodatke() {
      const opcije = {
        headers: {
          Authorization: `Bearer ${sesija.token}`,
        },
        signal: controller.signal,
      };

      try {
        const [odgovorPutovanja, odgovorLokacije] = await Promise.all([
          apiRequest<{ putovanja: Putovanje[] }>("/putovanja", opcije),
          apiRequest<{ lokacije: Lokacija[] }>("/lokacije", opcije),
        ]);

        if (controller.signal.aborted) return;

        setPutovanja(odgovorPutovanja.putovanja);
        setLokacije(odgovorLokacije.lokacije);

        setOdabraniId((prethodni) =>
          odgovorPutovanja.putovanja.some(
            (putovanje) => putovanje.id === prethodni,
          )
            ? prethodni
            : odgovorPutovanja.putovanja[0]?.id ?? "",
        );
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

    void dohvatiPodatke();

    return () => controller.abort();
  }, [sesija.token, onOdjava, osvjezenje]);

  function osvjezi() {
    if (zauzeto) return;

    setGreska("");
    setObavijest("");
    setUcitavanje(true);
    setOsvjezenje((vrijednost) => vrijednost + 1);
  }

  async function dodajPutovanje(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (zauzeto || spremanjeRef.current) return;

    const obrazac = event.currentTarget;
    const podaci = new FormData(obrazac);

    const controller = new AbortController();
    spremanjeRef.current = controller;

    setSpremanje(true);
    setGreskaUnosa("");
    setObavijest("");

    try {
      const odgovor = await apiRequest<{ putovanje: Putovanje }>(
        "/putovanja",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${sesija.token}`,
          },
          body: JSON.stringify({
            naziv: String(podaci.get("naziv") ?? "").trim(),
            datum_pocetka: String(podaci.get("datum_pocetka") ?? ""),
            datum_zavrsetka: String(podaci.get("datum_zavrsetka") ?? ""),
          }),
          signal: controller.signal,
        },
      );

      if (controller.signal.aborted) return;

      setPutovanja((prethodna) => [
        odgovor.putovanje,
        ...prethodna,
      ]);

      setOdabraniId(odgovor.putovanje.id);
      obrazac.reset();
      setPocetak("");
      setObavijest("Putovanje je dodano.");
    } catch (error) {
      if (controller.signal.aborted) return;

      if (error instanceof ApiError && error.status === 401) {
        onOdjava("Prijava je istekla. Prijavi se ponovno.");
        return;
      }

      setGreskaUnosa(
        error instanceof ApiError && error.status < 500
          ? error.message
          : "Spremanje nije potvrđeno. Osvježi putovanja i provjeri popis prije ponovnog slanja.",
      );
    } finally {
      if (spremanjeRef.current === controller) {
        spremanjeRef.current = null;
      }

      if (!controller.signal.aborted) {
        setSpremanje(false);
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
            Moja putovanja
          </h1>

          <button
            type="button"
            onClick={onNatrag}
            disabled={spremanje || spremanjePosjeta}
            className={gumb}
          >
            Natrag na moje lokacije
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl items-start gap-5 p-4 sm:p-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold">
            Odabir putovanja
          </h2>

          <button
            type="button"
            onClick={osvjezi}
            disabled={zauzeto}
            className={`${gumb} mt-4 w-full`}
          >
            {ucitavanje ? "Učitavanje..." : "Osvježi putovanja"}
          </button>

          <div role="alert">
            {greska && (
              <p className="mt-4 rounded-lg bg-red-50 p-3 text-red-800">
                {greska}
              </p>
            )}
          </div>

          <p role="status" className="mt-3 text-sm text-emerald-800">
            {obavijest}
          </p>

          <label
            htmlFor="odabrano-putovanje"
            className="mt-4 block font-medium"
          >
            Putovanje
          </label>

          <select
            id="odabrano-putovanje"
            value={odabraniId}
            onChange={(event) => setOdabraniId(event.target.value)}
            disabled={zauzeto || putovanja.length === 0}
            className={polje}
          >
            <option value="">Odaberi putovanje</option>

            {putovanja.map((putovanje) => (
              <option key={putovanje.id} value={putovanje.id}>
                {putovanje.naziv}
              </option>
            ))}
          </select>

          {!ucitavanje && !greska && putovanja.length === 0 && (
            <p className="mt-3 text-sm text-slate-600">
              Još nemaš putovanja. Dodaj prvo putovanje ispod.
            </p>
          )}

          <form
            onSubmit={dodajPutovanje}
            aria-labelledby="naslov-novog-putovanja"
            className="mt-6 border-t border-slate-200 pt-5"
          >
            <fieldset disabled={zauzeto} className="space-y-4">
              <legend
                id="naslov-novog-putovanja"
                className="mb-3 text-lg font-semibold"
              >
                Novo putovanje
              </legend>

              <p className="text-sm text-slate-600">
                Sva polja su obavezna.
              </p>

              <div>
                <label htmlFor="naziv-putovanja" className="font-medium">
                  Naziv
                </label>

                <input
                  id="naziv-putovanja"
                  name="naziv"
                  type="text"
                  required
                  className={polje}
                />
              </div>

              <div>
                <label htmlFor="pocetak-putovanja" className="font-medium">
                  Datum početka
                </label>

                <input
                  id="pocetak-putovanja"
                  name="datum_pocetka"
                  type="date"
                  required
                  value={pocetak}
                  onChange={(event) => setPocetak(event.target.value)}
                  className={polje}
                />
              </div>

              <div>
                <label htmlFor="kraj-putovanja" className="font-medium">
                  Datum završetka
                </label>

                <input
                  id="kraj-putovanja"
                  name="datum_zavrsetka"
                  type="date"
                  required
                  min={pocetak || undefined}
                  className={polje}
                />
              </div>

              <div role="alert">
                {greskaUnosa && (
                  <p className="rounded-lg bg-red-50 p-3 text-red-800">
                    {greskaUnosa}
                  </p>
                )}
              </div>

              <button type="submit" className={`${gumb} w-full`}>
                {spremanje ? "Spremanje..." : "Dodaj putovanje"}
              </button>
            </fieldset>
          </form>
        </section>

        {!ucitavanje && odabranoPutovanje ? (
          <PosjetiPutovanja
            key={odabranoPutovanje.id}
            sesija={sesija}
            putovanje={odabranoPutovanje}
            lokacije={lokacije}
            zauzeto={spremanje || spremanjePosjeta}
            onSpremanje={setSpremanjePosjeta}
            onOdjava={onOdjava}
          />
        ) : (
          <p className="rounded-xl border border-slate-200 bg-white p-5 text-slate-600">
            {ucitavanje
              ? "Učitavanje podataka..."
              : "Odaberi ili dodaj putovanje za pregled posjeta."}
          </p>
        )}
      </main>
    </div>
  );
}