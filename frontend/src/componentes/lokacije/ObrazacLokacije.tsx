import { useEffect, useRef } from "react";
import type { FormEvent } from "react";
import type { Tocka, UnosLokacije } from "../../types";

type Props = {
  tocka: Tocka;
  zauzeto: boolean;
  greska: string;
  onSpremi: (podaci: UnosLokacije) => void;
  onOdustani: () => void;
};

export default function ObrazacLokacije({ tocka, zauzeto, greska, onSpremi, onOdustani}: Props) {
  const nazivRef = useRef<HTMLInputElement>(null);
  const greskaRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    nazivRef.current?.focus();
  }, []);

  useEffect(() => {
    if (greska) {
      greskaRef.current?.focus();
    }
  }, [greska]);

  function posalji(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (zauzeto) return;

    const podaci = new FormData(event.currentTarget);
    const naziv = String(podaci.get("naziv") ?? "").trim();
    const opis = String(podaci.get("opis") ?? "").trim();

    if (!naziv) {
      nazivRef.current?.setCustomValidity(
        "Upiši naziv lokacije, a ne samo razmake.",
      );
      nazivRef.current?.reportValidity();
      return;
    }

    onSpremi({
      ...tocka,
      naziv,
      opis: opis || null,
    });
  }

  const stilPolja =
    "mt-2 min-h-12 w-full rounded-lg border border-slate-500 " +
    "px-3 py-2 text-base focus-visible:outline-2 " +
    "focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

  return (
    <form
      onSubmit={posalji}
      aria-labelledby="naslov-nove-lokacije"
      className="mb-6 space-y-4 rounded-xl border border-amber-400 bg-amber-50 p-4"
    >
      <h2
        id="naslov-nove-lokacije"
        className="text-lg font-semibold"
      >
        Nova lokacija
      </h2>

      <p className="text-sm text-slate-700">
        Novi klik na kartu promijenit će odabranu točku.
      </p>

      <dl className="space-y-1 text-sm">
        <div>
          <dt className="inline font-medium">Širina: </dt>
          <dd className="inline">{tocka.latitude.toFixed(6)}</dd>
        </div>

        <div>
          <dt className="inline font-medium">Dužina: </dt>
          <dd className="inline">{tocka.longitude.toFixed(6)}</dd>
        </div>
      </dl>

      <div>
        <label htmlFor="novi-naziv" className="font-medium">
          Naziv lokacije (obavezno)
        </label>

        <input
          ref={nazivRef}
          id="novi-naziv"
          name="naziv"
          type="text"
          required
          disabled={zauzeto}
          onInput={(event) => {
            event.currentTarget.setCustomValidity("");
          }}
          className={stilPolja}
        />
      </div>

      <div>
        <label htmlFor="novi-opis" className="font-medium">
          Opis (neobavezno)
        </label>

        <textarea
          id="novi-opis"
          name="opis"
          rows={3}
          disabled={zauzeto}
          className={`${stilPolja} resize-y`}
        />
      </div>

      <div role="alert">
        {greska && (
          <p
            ref={greskaRef}
            tabIndex={-1}
            className="rounded-lg bg-red-50 p-3 text-sm text-red-800 focus-visible:outline-2 focus-visible:outline-red-700"
          >
            {greska}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={zauzeto}
          className="min-h-12 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-wait disabled:opacity-60"
        >
          {zauzeto ? "Pričekaj..." : "Spremi lokaciju"}
        </button>

        <button
          type="button"
          onClick={onOdustani}
          disabled={zauzeto}
          className="min-h-12 rounded-lg border border-slate-500 bg-white px-4 font-medium hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60"
        >
          Odustani
        </button>
      </div>
    </form>
  );
}