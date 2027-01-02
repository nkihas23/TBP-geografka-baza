import { useEffect } from "react";
import { circle } from "leaflet";
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from "react-leaflet";

import type { Tocka } from "../../types";
import type { RezultatGrupiranja } from "./types";
import { bojaGrupe } from "./boje";

type Props = {
  srediste: Tocka | null;
  rezultat: RezultatGrupiranja | null;
  onOdabir: (tocka: Tocka) => void;
  zakljucano: boolean;
};

function OdabirSredista({onOdabir,zakljucano}: Pick<Props, "onOdabir" | "zakljucano">) {
  const karta = useMapEvents({
    click(event) {
      if (zakljucano) return;

      const tocka = event.latlng.wrap();

      onOdabir({
        latitude: tocka.lat,
        longitude: tocka.lng,
      });
    },

    keydown(event) {
      if (
        zakljucano ||
        event.originalEvent.key !== "Enter" ||
        event.originalEvent.target !== karta.getContainer()
      ) {
        return;
      }

      event.originalEvent.preventDefault();

      const tocka = karta.getCenter().wrap();

      onOdabir({
        latitude: tocka.lat,
        longitude: tocka.lng,
      });
    },
  });

  return null;
}

function PodrucjeAnalize({rezultat}: {rezultat: RezultatGrupiranja}) {
  const karta = useMap();

  useEffect(() => {
    const krug = circle(
      [
        rezultat.srediste.latitude,
        rezultat.srediste.longitude,
      ],
      {
        radius: rezultat.radijusM,
        color: "#1d4ed8",
        fillColor: "#3b82f6",
        fillOpacity: 0.05,
        dashArray: "6 6",
        weight: 2,
        interactive: false,
      },
    ).addTo(karta);

    krug.bringToBack();

    karta.fitBounds(krug.getBounds(), {
      padding: [30, 30],
      maxZoom: 16,
      animate: false,
    });

    return () => {
      krug.remove();
    };
  }, [karta, rezultat]);

  return null;
}

export default function KartaGrupa({srediste, rezultat, onOdabir, zakljucano}: Props) {
  return (
    <MapContainer
      center={[45.815, 15.9819]}
      zoom={7}
      scrollWheelZoom={true}
      zoomAnimation={true}
      fadeAnimation={true}
      className="h-[65dvh] min-h-96 w-full lg:h-[75dvh] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />

      <OdabirSredista
        onOdabir={onOdabir}
        zakljucano={zakljucano}
      />

      {rezultat && (
        <PodrucjeAnalize rezultat={rezultat} />
      )}

      {srediste && (
        <CircleMarker
          center={[srediste.latitude, srediste.longitude]}
          radius={5}
          interactive={false}
          pathOptions={{
            color: "#1e3a8a",
            fillColor: "#3b82f6",
            fillOpacity: 1,
          }}
        >
          <Tooltip permanent direction="top">
            Središte analize
          </Tooltip>
        </CircleMarker>
      )}

      {rezultat?.lokacije.map((lokacija) => (
        <CircleMarker
          key={lokacija.id}
          center={[lokacija.latitude, lokacija.longitude]}
          radius={8}
          bubblingMouseEvents={false}
          pathOptions={{
            color: bojaGrupe(lokacija.grupa_id),
            fillColor: bojaGrupe(lokacija.grupa_id),
            fillOpacity: 0.85,
            weight: 2,
          }}
        >
          <Tooltip>
            {lokacija.grupa_id === null
              ? "Šum"
              : `Grupa ${lokacija.grupa_id}`}
          </Tooltip>

          <Popup>
            <strong>{lokacija.naziv}</strong>

            <p>
              {lokacija.grupa_id === null
                ? "Šum: lokacija nije dodijeljena grupi."
                : `Grupa ${lokacija.grupa_id}`}
            </p>

            {lokacija.grupa_id !== null && (
              <p>
                Broj lokacija u grupi:{" "}
                {BigInt(lokacija.velicina_grupe)
                  .toLocaleString("hr-HR")}
              </p>
            )}
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}