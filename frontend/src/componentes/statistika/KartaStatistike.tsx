import { useEffect } from "react";
import { latLngBounds } from "leaflet";
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
import type {
  PosjecenaLokacija,
  SredisteLokacija,
} from "./types";


type Props = {
  lokacije : PosjecenaLokacija[];
  srediste: SredisteLokacija;
}

function PrilagodiPogled({ lokacije, srediste }: Props) {
  const karta = useMap();

  useEffect(() => {
    const tocke = lokacije.map(
      (lokacija): [number, number] => [
        lokacija.latitude,
        lokacija.longitude,
      ],
    );

    if (srediste.geometry) {
      const [longitude, latitude] = srediste.geometry.coordinates;
      tocke.push([latitude, longitude]);
    }

    if (tocke.length === 0) {
      karta.setView([45.815, 15.9819], 7, { animate: false });
      return;
    }

    karta.fitBounds(latLngBounds(tocke), {
      padding: [40, 40],
      maxZoom: 13,
      animate: false,
    });
  }, [karta, lokacije, srediste]);

  return null;
}

export default function KartaStatistike({lokacije, srediste}: Props){
  return(
    <>
      <div className="isolate overflow-hidden rounded-xl border border-slate-300">
        <MapContainer
          center={[45.815, 15.9819]}
          zoom={7}
          scrollWheelZoom={true}
          zoomAnimation={true}
          fadeAnimation={true}
          className="h-[55dvh] min-h-80 w-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
        >
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />

          <PrilagodiPogled
            lokacije={lokacije}
            srediste={srediste}
          />

          {lokacije.map((lokacija) => (
            <CircleMarker
              key={lokacija.id}
              center={[lokacija.latitude, lokacija.longitude]}
              radius={6}
              pathOptions={{
                color: "#065f46",
                fillColor: "#10b981",
                fillOpacity: 0.9,
              }}
            >
              <Popup>{lokacija.naziv}</Popup>
            </CircleMarker>
          ))}

          {srediste.geometry && (
            <CircleMarker
              center={[
                srediste.geometry.coordinates[1],
                srediste.geometry.coordinates[0],
              ]}
              radius={11}
              pathOptions={{
                color: "#991b1b",
                fillColor: "#ef4444",
                fillOpacity: 1,
                weight: 3,
              }}
            >
              <Tooltip permanent direction="top">
                Geografsko središte
              </Tooltip>

              <Popup>
                Središte različitih posjećenih lokacija.
              </Popup>
            </CircleMarker>
          )}
        </MapContainer>
      </div>

      <p className="mt-3 text-sm text-slate-600">
        Zelene oznake predstavljaju posječene lokacije, a crvene njihovo geografsko središte.
      </p>
    </>
  )
}