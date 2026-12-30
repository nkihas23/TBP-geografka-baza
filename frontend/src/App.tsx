import { useCallback, useEffect, useState } from "react";
import Prijava from "./componentes/Prijava";
import PregledLokacija from "./componentes/PregledLokacija";
import type { Sesija } from "./types";
import PretragaRadijusom from "./componentes/PretragaRadijusom";
import Putovanja from "./componentes/Putovanja";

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
  const [prikaz, setPrikaz] = useState<"lokacije" | "radijus" | "putovanja">("lokacije");

  useEffect(() => {
    const naslovi = {
      lokacije: "Moje lokacije",
      radijus: "Pretraga po radijusu",
      putovanja: "Moja putovanja",
    };

    document.title = sesija
      ? `${naslovi[prikaz]} | Geo evidencija`
      : "Prijava | Geo evidencija";
  }, [sesija, prikaz]);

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
    setPrikaz("lokacije");
  }, []);

  if (!sesija) {
    return (
      <Prijava
        onUspjeh={setSesija}
        obavijest={obavijest}
      />
    );
  }

  if(prikaz === "radijus"){
    return(
      <PretragaRadijusom
        key={sesija.token}
        sesija={sesija}
        onOdjava={odjava}
        onNatrag={() => setPrikaz("lokacije")}
      />
    )
  }

  if(prikaz === "putovanja"){
    return(
      <Putovanja
        key={sesija.token}
        sesija={sesija}
        onOdjava={odjava}
        onNatrag={() => setPrikaz("lokacije")}
      />
    )
  }

  return (
    <PregledLokacija
      key={sesija.token}
      sesija={sesija}
      onOdjava={odjava}
      onPretraga={() => setPrikaz("radijus")}
      onPutovanja={() => setPrikaz("putovanja")}
    />
  );
}