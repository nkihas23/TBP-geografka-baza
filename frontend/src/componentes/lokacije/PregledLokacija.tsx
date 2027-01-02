import { useEffect, useRef, useState } from "react";
import { ApiError, apiRequest, porukaGreske } from "../../api";
import Karta from "./Karta";
import type {
  Lokacija,
  Sesija,
  Tocka,
  UnosLokacije,
} from "../../types";
import ObrazacLokacije from "./ObrazacLokacije";

type Props = {
  sesija: Sesija;
  onOdjava: (poruka?: string) => void;
  onPretraga: () => void;
  onPutovanja: () => void;
  onStatistika: () => void;
  onGrupiranje: () => void;
  onPreporuke: () => void;
};

export default function PregledLokacija({ sesija, onOdjava, onPretraga, onPutovanja, onStatistika, onGrupiranje, onPreporuke }: Props) {
  const [lokacije, setLokacije] = useState<Lokacija[]>([]);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState("");
  const [osvjezenje, setOsvjezenje] = useState(0);
  const [odabranaTocka, setOdabranaTocka] = useState<Tocka | null>(null);
  const [spremanje, setSpremanje] = useState(false);
  const [greskaUnosa, setGreskaUnosa] = useState("");
  const [obavijest, setObavijest] = useState("");
  const [brisanjeId, setBrisanjeId] = useState<string | null>(null);
  const zahtjevBrisanja = useRef<AbortController | null>(null);
  
  const zauzeto = ucitavanje || spremanje || brisanjeId !== null;
  const naslovRef = useRef<HTMLHeadingElement>(null);
  const kartaRef = useRef<HTMLDivElement>(null);
  const zahtjevSpremanja = useRef<AbortController | null>(null);

  useEffect(() => {
    naslovRef.current?.focus();
  }, []);

  useEffect(() => {
    return () => {
      zahtjevSpremanja.current?.abort();
      zahtjevBrisanja.current?.abort();
    };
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
    if (spremanje) return;

    setGreska("");
    setObavijest("");
    setUcitavanje(true);
    setOsvjezenje((vrijednost) => vrijednost + 1);
  }

  function odaberiTocku(tocka: Tocka) {
    if (spremanje || ucitavanje) return;

    setOdabranaTocka(tocka);
    setGreskaUnosa("");
    setObavijest("");
  }

  function zatvoriObrazac() {
    setOdabranaTocka(null);
    setGreskaUnosa("");

    kartaRef.current
      ?.querySelector<HTMLElement>(".leaflet-container")
      ?.focus();
  }

  async function spremiLokaciju(podaci: UnosLokacije) {
    if (
      spremanje ||
      ucitavanje ||
      zahtjevSpremanja.current
    ) {
      return;
    }

    const controller = new AbortController();
    zahtjevSpremanja.current = controller;

    setSpremanje(true);
    setGreskaUnosa("");
    setObavijest("");

    try {
      const odgovor = await apiRequest<{ lokacija: Lokacija }>(
        "/lokacije",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${sesija.token}`,
          },
          body: JSON.stringify(podaci),
          signal: controller.signal,
        },
      );

      if (controller.signal.aborted) return;

      setLokacije((prethodne) => [
        odgovor.lokacija,
        ...prethodne,
      ]);

      zatvoriObrazac();

      setObavijest(
        `Lokacija "${odgovor.lokacija.naziv}" je spremljena.`,
      );
    } catch (error) {
      if (controller.signal.aborted) return;

      if (error instanceof ApiError && error.status === 401) {
        onOdjava("Prijava je istekla. Prijavi se ponovno.");
        return;
      }

      const neizvjestanIshod =
        error instanceof TypeError ||
        (error instanceof DOMException &&
          error.name === "TimeoutError");

      setGreskaUnosa(
        neizvjestanIshod
          ? "Nije potvrđeno je li lokacija spremljena. Prije ponovnog slanja odustani od unosa i osvježi lokacije kako ne bi nastao duplikat."
          : porukaGreske(error),
      );
    } finally {
      if (zahtjevSpremanja.current === controller) {
        zahtjevSpremanja.current = null;
      }

      if (!controller.signal.aborted) {
        setSpremanje(false);
      }
    }
  }

  async function obrisiLokaciju(lokacija: Lokacija) {
    if (zauzeto || zahtjevBrisanja.current) {
      return;
    }

    const potvrdeno = window.confirm(
      `Želiš li trajno obrisati lokaciju "${lokacija.naziv}"?`,
    );

    if (!potvrdeno) {
      return;
    }

    const controller = new AbortController();
    zahtjevBrisanja.current = controller;

    setBrisanjeId(lokacija.id);
    setGreska("");
    setObavijest("");

    try {
      await apiRequest<void>(
        `/lokacije/${encodeURIComponent(lokacija.id)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${sesija.token}`,
          },
          signal: controller.signal,
        },
      );

      if (controller.signal.aborted) {
        return;
      }

      setLokacije((prethodne) =>
        prethodne.filter((stavka) => stavka.id !== lokacija.id),
      );

      setObavijest(
        `Lokacija "${lokacija.naziv}" je obrisana.`,
      );

      naslovRef.current?.focus();
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }

      if (error instanceof ApiError && error.status === 401) {
        onOdjava("Prijava je istekla. Prijavi se ponovno.");
        return;
      }

      if (error instanceof ApiError && error.status === 404) {
        setLokacije((prethodne) =>
          prethodne.filter((stavka) => stavka.id !== lokacija.id),
        );

        setObavijest("Lokacija više nije dostupna.");
        naslovRef.current?.focus();
        return;
      }

      setGreska(porukaGreske(error));
    } finally {
      if (zahtjevBrisanja.current === controller) {
        zahtjevBrisanja.current = null;
      }

      if (!controller.signal.aborted) {
        setBrisanjeId(null);
      }
    }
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

          <div className="flex gap-2">
            <button type="button" onClick={onPretraga} disabled={zauzeto} className="min-h-12 rounded-lg bg-emerald-700 px-4 font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60">
              Pretraga po radijusu
            </button>
            <button type="button" onClick={onPutovanja} disabled={zauzeto} className="min-h-12 rounded-lg bg-emerald-700 px-4 font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60">
              Putovanja
            </button>
            <button type="button" onClick={onStatistika} disabled={zauzeto} className="min-h-12 rounded-lg bg-emerald-700 px-4 font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60">
              Statistika
            </button>
            <button type="button" onClick={onGrupiranje} disabled={zauzeto} className="min-h-12 rounded-lg bg-emerald-700 px-4 font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60">
              Grupiranje
            </button>
            <button type="button" onClick={onPreporuke} disabled={zauzeto} className="min-h-12 rounded-lg bg-emerald-700 px-4 font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60">
              Preporuke
            </button>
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
        <section
          tabIndex={0}
          aria-labelledby="naslov-popisa-lokacija"
          className="max-h-[75dvh] min-w-0 overflow-y-scroll overscroll-contain rounded-xl border border-slate-200 bg-white p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          {odabranaTocka && (
            <ObrazacLokacije
              tocka={odabranaTocka}
              zauzeto={spremanje || ucitavanje}
              greska={greskaUnosa}
              onSpremi={spremiLokaciju}
              onOdustani={zatvoriObrazac}
            />
          )}

          <p role="status" className="mb-4 text-sm text-emerald-800">
            {obavijest}
          </p>

          <h2 id="naslov-popisa-lokacija" className="text-lg font-semibold">Popis lokacija</h2>

          <button
            type="button"
            onClick={osvjezi}
            disabled={ucitavanje || spremanje}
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
                <p className="font-semibold">
                  {lokacija.naziv}
                </p>

                <p className="mt-1 text-sm text-slate-600">
                  {[lokacija.najblizi_grad, lokacija.drzava]
                    .filter(Boolean)
                    .join(", ") || "Geografski podaci nisu dostupni"}
                </p>

                {lokacija.opis && (
                  <p className="mt-1 text-sm">
                    {lokacija.opis}
                  </p>
                )}

                <p className="mt-1 text-xs text-slate-600">
                  {lokacija.latitude.toFixed(5)},{" "}
                  {lokacija.longitude.toFixed(5)}
                </p>

                <button
                  type="button"
                  disabled={zauzeto}
                  onClick={() => void obrisiLokaciju(lokacija)}
                  className="mt-3 min-h-12 rounded-lg border border-red-700 px-4 text-sm font-semibold text-red-800 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:cursor-wait disabled:opacity-60"
                >
                  {brisanjeId === lokacija.id ? "Brisanje..." : "Obriši"}

                  <span className="sr-only">
                    {" "}{lokacija.naziv}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="min-w-0">
          <div className="isolate overflow-hidden rounded-xl border border-slate-300" ref={kartaRef}>
            <Karta lokacije={lokacije} odabranaTocka={odabranaTocka} onOdabir={odaberiTocku} zakljucano={zauzeto} />
          </div>

          <p className="mt-3 text-sm text-slate-600"> Klikni na prazno mjesto na karti za dodavanje lokacije. Odaberi postojeću oznaku za detalje. Tipkovnicom možeš pomicati kartu strelicama, mijenjati povećanje tipkama + i - te odabrati središte karte tipkom Enter.
          </p>
        </section>
      </main>
    </div>
  );
}