import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Sesija } from "../../types"
import { apiRequest, porukaGreske } from "../../api";

type Props = {
  onUspjeh: (sesija:Sesija) => void;
  obavijest:string;
}

export default function Prijava({onUspjeh, obavijest}:Props){
  const [ucitavanje, setUcitavanje] = useState(false);
  const [greska, setGreska] = useState("");
  const [prikaziLozinku, setPrikaziLozinku] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    emailRef.current?.focus()
  }, [])

  async function prijavi(event: FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(ucitavanje) return;

    const podaci = new FormData(event.currentTarget);

    setGreska("")
    setUcitavanje(true)

    try{
      const sesija = await apiRequest<Sesija>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: String(podaci.get("email") ?? "").trim(),
          lozinka: String(podaci.get("lozinka") ?? ""),
        })
      })

      onUspjeh(sesija);
    }catch(error){
      setGreska(porukaGreske(error))
    }finally{
      setUcitavanje(false)
    }
  }

  const stilPolja = "mt-2 min-h-12 w-full rounded-lg border border-slate-500 px-3 " +
    "text-base focus-visible:outline-2 focus-visible:outline-offset-2 " +
    "focus-visible:outline-emerald-700";

  return(
    <main className="min-h-dvh bg-slate-100 px-4 py-10 sm:py-16">
      <div className="mx-aut0 max-w-md-rouneded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">
          Prijava
        </h1>

        {obavijest && (
          <p className="mt-5 rounded-lg bg-amber-50 p-3 text-amber-900">{obavijest}</p>
        )}

        <form action="/api/auth/login" onSubmit={prijavi} method="post" className="mt-6 space-y-5">
          <div>
            <label
              htmlFor="email"
              className="font-medium text-slate-800"
            >
              E-mail
            </label>

            <input
              ref={emailRef}
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              disabled={ucitavanje}
              className={stilPolja}
            />
          </div>

          <div>
            <label
              htmlFor="lozinka"
              className="font-medium text-slate-800"
            >
              Lozinka
            </label>

            <input
              id="lozinka"
              name="lozinka"
              type={prikaziLozinku ? "text" : "password"}
              autoComplete="current-password"
              required
              disabled={ucitavanje}
              className={stilPolja}
            />

            <button
              type="button"
              aria-controls="lozinka"
              aria-pressed={prikaziLozinku}
              onClick={() => setPrikaziLozinku((vrijednost) => !vrijednost)}
              className="mt-2 min-h-12 rounded px-2 text-sm font-medium text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Prikaži lozinku
            </button>
          </div>

          <div role="alert">
            {greska && (
              <p className="rounded-lg bg-red-50 p-3 text-red-800">
                {greska}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={ucitavanje}
            className="min-h-12 w-full rounded-lg bg-emerald-700 px-4 py-3 font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-wait disabled:opacity-60"
          >
            {ucitavanje ? "Prijavljivanje..." : "Prijavi se"}
          </button>
        </form>
      </div>
    </main>
  )
}