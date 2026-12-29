import { useCallback, useEffect, useState } from "react";
import Prijava from "./componentes/Prijava";
import PregledLokacija from "./componentes/PregledLokacija";
import type { Sesija } from "./types";

const KLJUC_SESIJE = "geo-evidencija-sesija";

function ucitajSesiju(): Sesija | null {
  try {
    const spremljeno = sessionStorage.getItem(KLJUC_SESIJE);

    if (!spremljeno) return null;

    const podaci = JSON.parse(spremljeno) as Partial<Sesija> | null;

    if (
      !podaci ||
      typeof podaci.token !== "string" ||
      !podaci.token ||
      typeof podaci.user?.id !== "string" ||
      typeof podaci.user?.korisnicko_ime !== "string" ||
      typeof podaci.user?.email !== "string"
    ) {
      return null;
    }

    return {
      token: podaci.token,
      user: podaci.user,
    };
  } catch {
    return null;
  }
}

export default function App() {
  const [sesija, setSesija] = useState<Sesija | null>(ucitajSesiju);
  const [obavijest, setObavijest] = useState("");

  useEffect(() => {
    document.title = sesija
      ? "Moje lokacije | Geo evidencija"
      : "Prijava | Geo evidencija";
  }, [sesija]);

  useEffect(() => {
  try {
    if (sesija) {
      sessionStorage.setItem(
        KLJUC_SESIJE,
        JSON.stringify(sesija),
      );
    } else {
      sessionStorage.removeItem(KLJUC_SESIJE);
    }
  } catch {
    // Ako preglednik zabrani pohranu, prijava ostaje samo u memoriji.
  }
}, [sesija]);

  const odjava = useCallback((poruka = "") => {
    setSesija(null);
    setObavijest(poruka);
  }, []);

  if (!sesija) {
    return (
      <Prijava
        onUspjeh={setSesija}
        obavijest={obavijest}
      />
    );
  }

  return (
    <PregledLokacija
      key={sesija.token}
      sesija={sesija}
      onOdjava={odjava}
    />
  );
}