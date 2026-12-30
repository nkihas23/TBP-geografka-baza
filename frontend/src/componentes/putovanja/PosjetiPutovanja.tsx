import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ApiError, apiRequest, porukaGreske } from "../../api";
import type {
  Lokacija,
  Posjet,
  Putovanje,
  Sesija,
} from "../../types";
import KartaPutovanja from "./KartaPutovanja";

type Props = {
  sesija: Sesija;
  putovanje: Putovanje;
  lokacije: Lokacija[];
  zauzeto: boolean;
  onSpremanje: (vrijednost: boolean) => void;
  onOdjava: (poruka?: string) => void;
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

export default function PosjetiPutovanja({
  sesija,
  putovanje,
  lokacije,
  zauzeto,
  onSpremanje,
  onOdjava,
}: Props) {
  const [posjeti, setPosjeti] = useState<Posjet[] | null>(null);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState("");
  const [obavijest, setObavijest] = useState("");
  const [osvjezenje, setOsvjezenje] = useState(0);
  const [verzijeKarte, setVerzijeKarte] = useState(0);

  const spremanjeRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      spremanjeRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function dohvatiPosjete() {
      try {
        const parametri = new URLSearchParams({
          putovanje_id: putovanje.id,
        });

        const odgovor = await apiRequest<{ posjeti: Posjet[] }>(
          `/posjeti?${parametri.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${sesija.token}`,
            },
            signal: controller.signal,
          },
        );

        if (!controller.signal.aborted) {
          setPosjeti(odgovor.posjeti);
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

    void dohvatiPosjete();

    return () => controller.abort();
  }, [putovanje.id, sesija.token, onOdjava, osvjezenje]);

  function osvjezi() {
    if (zauzeto || ucitavanje) return;

    setGreska("");
    setObavijest("");
    setUcitavanje(true);
    setOsvjezenje((vrijednost) => vrijednost + 1);
    setVerzijeKarte((vrijednost) => vrijednost + 1);
  }

  async function dodajPosjet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      zauzeto ||
      ucitavanje ||
      posjeti === null ||
      spremanjeRef.current
    ) {
      return;
    }

    const obrazac = event.currentTarget;
    const podaci = new FormData(obrazac);

    const controller = new AbortController();
    spremanjeRef.current = controller;

    onSpremanje(true);
    setGreska("");
    setObavijest("");

    try {
      const odgovor = await apiRequest<{ posjet: Posjet }>(
        "/posjeti",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${sesija.token}`,
          },
          body: JSON.stringify({
            lokacija_id: String(podaci.get("lokacija_id") ?? ""),
            putovanje_id: putovanje.id,
            datum_posjeta: String(podaci.get("datum_posjeta") ?? ""),
            redoslijed_u_danu: Number(
              podaci.get("redoslijed_u_danu"),
            ),
            biljeska:
              String(podaci.get("biljeska") ?? "").trim() || null,
          }),
          signal: controller.signal,
        },
      );

      if (controller.signal.aborted) return;

      setPosjeti((prethodni) =>
        [...(prethodni ?? []), odgovor.posjet].sort(
          (a, b) =>
            a.datum_posjeta.localeCompare(b.datum_posjeta) ||
            a.redoslijed_u_danu - b.redoslijed_u_danu,
        ),
      );

      obrazac.reset();
      setObavijest("Posjet je dodan.");
      setVerzijeKarte((vrijednost) => vrijednost + 1)
    } catch (error) {
      if (controller.signal.aborted) return;

      if (error instanceof ApiError && error.status === 401) {
        onOdjava("Prijava je istekla. Prijavi se ponovno.");
        return;
      }

      setGreska(
        error instanceof ApiError && error.status < 500
          ? error.message
          : "Spremanje nije potvrđeno. Osvježi posjete i provjeri popis prije ponovnog slanja.",
      );
    } finally {
      if (spremanjeRef.current === controller) {
        spremanjeRef.current = null;
      }

      if (!controller.signal.aborted) {
        onSpremanje(false);
      }
    }
  }

  const blokirano = zauzeto || ucitavanje || posjeti === null;

  return (
    <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="break-words text-xl font-bold">
        {putovanje.naziv}
      </h2>

      <p className="mt-2 text-sm text-slate-600">
        {putovanje.datum_pocetka} - {putovanje.datum_zavrsetka}
      </p>

      {putovanje.opis && (
        <p className="mt-3">{putovanje.opis}</p>
      )}

      <KartaPutovanja
        key={`${putovanje.id}-${verzijeKarte}`}
        sesija={sesija}
        putovanjeId={putovanje.id}
        onOdjava={onOdjava}
      />

      <button
        type="button"
        onClick={osvjezi}
        disabled={zauzeto || ucitavanje}
        className={`${gumb} mt-4`}
      >
        {ucitavanje ? "Učitavanje..." : "Osvježi posjete"}
      </button>

      <div role="alert">
        {greska && (
          <p className="mt-4 rounded-lg bg-red-50 p-3 text-red-800">
            {greska}
          </p>
        )}
      </div>

      <p role="status" className="mt-4 text-sm text-emerald-800">
        {obavijest}
      </p>

      {lokacije.length === 0 ? (
        <p className="mt-4 text-slate-600">
          Najprije dodaj lokaciju na ekranu Moje lokacije.
        </p>
      ) : (
        <form
          onSubmit={dodajPosjet}
          aria-labelledby="naslov-dodavanja-posjeta"
          className="mt-5"
        >
          <fieldset disabled={blokirano} className="space-y-4">
            <legend
              id="naslov-dodavanja-posjeta"
              className="mb-3 text-lg font-semibold"
            >
              Dodaj posjet
            </legend>

            <div>
              <label htmlFor="lokacija-posjeta" className="font-medium">
                Lokacija (obavezno)
              </label>

              <select
                id="lokacija-posjeta"
                name="lokacija_id"
                defaultValue=""
                required
                className={polje}
              >
                <option value="">Odaberi lokaciju</option>

                {lokacije.map((lokacija) => (
                  <option key={lokacija.id} value={lokacija.id}>
                    {lokacija.naziv}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="datum-posjeta" className="font-medium">
                Datum posjeta (obavezno)
              </label>

              <input
                id="datum-posjeta"
                name="datum_posjeta"
                type="date"
                required
                min={putovanje.datum_pocetka}
                max={putovanje.datum_zavrsetka}
                defaultValue={putovanje.datum_pocetka}
                className={polje}
              />
            </div>

            <div>
              <label htmlFor="redoslijed-posjeta" className="font-medium">
                Redoslijed u danu (obavezno)
              </label>

              <p
                id="pomoc-redoslijeda"
                className="mt-1 text-sm text-slate-600"
              >
                Za isti datum koristi različite brojeve: 1, 2, 3…
                Pravilo vrijedi i za posjete na drugim putovanjima.
              </p>

              <input
                id="redoslijed-posjeta"
                name="redoslijed_u_danu"
                type="number"
                min="1"
                max="2147483647"
                step="1"
                defaultValue="1"
                required
                aria-describedby="pomoc-redoslijeda"
                className={polje}
              />
            </div>

            <div>
              <label htmlFor="biljeska-posjeta" className="font-medium">
                Bilješka (neobavezno)
              </label>

              <textarea
                id="biljeska-posjeta"
                name="biljeska"
                rows={2}
                className={`${polje} resize-y`}
              />
            </div>

            <button type="submit" className={gumb}>
              {zauzeto ? "Spremanje..." : "Dodaj posjet"}
            </button>
          </fieldset>
        </form>
      )}

      <h3 className="mt-7 text-lg font-semibold">
        Posjeti putovanja
      </h3>

      {!ucitavanje && posjeti?.length === 0 && (
        <p className="mt-3 text-slate-600">
          Ovo putovanje još nema posjeta.
        </p>
      )}

      <ol className="mt-4 max-h-[50dvh] list-decimal space-y-4 overflow-y-auto overscroll-contain pl-5 pr-2">
        {posjeti?.map((posjet) => (
          <li key={posjet.id} className="break-words">
            <p className="font-semibold">{posjet.naziv_lokacije}</p>

            <p className="mt-1 text-sm text-slate-600">
              {posjet.datum_posjeta}
              {" · "}redoslijed: {posjet.redoslijed_u_danu}
            </p>

            {posjet.biljeska && (
              <p className="mt-1 text-sm">{posjet.biljeska}</p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}