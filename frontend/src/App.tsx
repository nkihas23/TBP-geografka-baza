import { useCallback, useEffect, useState } from "react";
import Prijava from "./componentes/Prijava";
import PregledLokacija from "./componentes/PregledLokacija";
import type { Sesija } from "./types";

export default function App() {
  const [sesija, setSesija] = useState<Sesija | null>(null);
  const [obavijest, setObavijest] = useState("");

  useEffect(() => {
    document.title = sesija
      ? "Moje lokacije | Geo evidencija"
      : "Prijava | Geo evidencija";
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