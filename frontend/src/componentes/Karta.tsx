import { useEffect } from "react";
import { icon, latLngBounds } from "leaflet";
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";

import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

import type { Lokacija } from "../types";

type Props = {
  lokacije: Lokacija[];
};

const ikonaLokacije = icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

function PrilagodiPogled({lokacije}:Props){
  const karta = useMap();

  useEffect(() => {
    if(lokacije.length === 0){
      karta.setView([45.815, 15.9819], 7, { animate: false });
      return;
    }

    if(lokacije.length === 1){
      const lokacija = lokacije[0]
      karta.setView([lokacija.latitude, lokacija.longitude], 13, {animate:false})
      return;
    }

    const granice = latLngBounds(
      lokacije.map((lokacija) => [
        lokacija.latitude,
        lokacija.longitude
      ])
    )

    karta.fitBounds(granice, {
      padding: [30, 30],
      maxZoom: 13,
      animate:false
    })
  }, [karta, lokacije])

  return null;
}

export default function Karta({lokacije}:Props){
  return(
    <MapContainer
      center={[45.815, 15.9819]}
      zoom={7}
      scrollWheelZoom={false}
      zoomAnimation={false}
      fadeAnimation={false}
      className="h-[65dvh] min-h-96 w-full lg:h-[75dvh] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />

      <PrilagodiPogled lokacije={lokacije} />

      {lokacije.map((lokacija) => (
        <Marker
          key={lokacija.id}
          position={[lokacija.latitude, lokacija.longitude]}
          icon={ikonaLokacije}
          alt={`Lokacija: ${lokacija.naziv}`}
          title={lokacija.naziv}
        >
          <Popup>
            <div className="max-w-64 break-words">
              <strong className="text-base">
                {lokacija.naziv}
              </strong>

              {lokacija.opis && <p>{lokacija.opis}</p>}

              <dl className="mt-3 space-y-1">
                <div>
                  <dt className="inline font-semibold">Država: </dt>
                  <dd className="inline">{lokacija.drzava ?? "—"}</dd>
                </div>

                <div>
                  <dt className="inline font-semibold">Regija: </dt>
                  <dd className="inline">{lokacija.regija ?? "—"}</dd>
                </div>

                <div>
                  <dt className="inline font-semibold">
                    Najbliži grad:{" "}
                  </dt>
                  <dd className="inline">
                    {lokacija.najblizi_grad ?? "—"}
                  </dd>
                </div>
              </dl>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  )
}