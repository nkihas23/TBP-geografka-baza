import { useEffect, useState } from "react";
import { icon, latLngBounds } from "leaflet";
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";

import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

import { ApiError, apiRequest, porukaGreske } from "../../api";
import type {
  GeoJSONPutovanja,
  GeoLinijaPutovanja,
  GeoPosjet,
  Sesija,
} from "../../types";

type Props = {
  sesija: Sesija;
  putovanjeId: string;
  onOdjava: (poruka?: string) => void;
};

const ikonaPosjeta = icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  tooltipAnchor: [0, -35],
  shadowSize: [41, 41],
});

function jePosjet(znacajka: GeoPosjet | GeoLinijaPutovanja): znacajka is GeoPosjet {
  return znacajka.geometry.type === "Point";
}

function jeLinija(znacajka: GeoPosjet | GeoLinijaPutovanja): znacajka is GeoLinijaPutovanja {
  return znacajka.geometry.type === "LineString";
}

function PrilagodiPogled({podaci}: {podaci: GeoJSONPutovanja}) {
  const karta = useMap();

  useEffect(() => {
    const tocke = podaci.features
      .filter(jePosjet)
      .map((posjet): [number, number] => {
        const [longitude, latitude] = posjet.geometry.coordinates;

        return [latitude, longitude];
      });

    if (tocke.length === 0) return;

    karta.fitBounds(latLngBounds(tocke), {
      padding: [40, 40],
      maxZoom: 13,
      animate: false,
    });
  }, [karta, podaci]);

  return null;
}

export default function KartaPutovanja({sesija,putovanjeId,onOdjava}: Props) {
  const [podaci, setPodaci] = useState<GeoJSONPutovanja | null>(null);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState("");
  const [osvjezenje, setOsvjezenje] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function dohvatiKartu() {
      try {
        const odgovor = await apiRequest<GeoJSONPutovanja>(
          `/prostor/putovanja/${encodeURIComponent(putovanjeId)}/geojson`,
          {
            headers: {
              Authorization: `Bearer ${sesija.token}`,
            },
            signal: controller.signal,
          },
        );

        if (!controller.signal.aborted) {
          setPodaci(odgovor);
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

    void dohvatiKartu();

    return () => controller.abort();
  }, [putovanjeId, sesija.token, onOdjava, osvjezenje]);

  function osvjeziKartu() {
    if (ucitavanje) return;

    setGreska("");
    setPodaci(null);
    setUcitavanje(true);
    setOsvjezenje((vrijednost) => vrijednost + 1);
  }

  const posjeti = podaci?.features.filter(jePosjet) ?? [];
  const linija = podaci?.features.find(jeLinija);

  const duljinaKm =
    (linija?.properties.duljina_m ?? 0) / 1000;

  return (
    <section className="mt-6 border-t border-slate-200 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">
          Karta putovanja
        </h3>

        <button
          type="button"
          onClick={osvjeziKartu}
          disabled={ucitavanje}
          className="min-h-12 rounded-lg border border-slate-500 px-4 text-sm font-medium hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-wait disabled:opacity-60"
        >
          {ucitavanje ? "Učitavanje..." : "Osvježi kartu"}
        </button>
      </div>

      <div role="alert">
        {greska && (
          <p className="mt-4 rounded-lg bg-red-50 p-3 text-red-800">
            {greska}
          </p>
        )}
      </div>

      {ucitavanje && (
        <p className="mt-4 text-sm text-slate-600">
          Učitavanje karte putovanja...
        </p>
      )}

      {!ucitavanje && !greska && podaci && (
        <>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-slate-100 p-3">
              <dt className="text-sm text-slate-600">
                Broj posjeta
              </dt>
              <dd className="mt-1 text-xl font-bold">
                {posjeti.length}
              </dd>
            </div>

            <div className="rounded-lg bg-slate-100 p-3">
              <dt className="text-sm text-slate-600">
                Duljina linije
              </dt>
              <dd className="mt-1 text-xl font-bold">
                {duljinaKm.toLocaleString("hr-HR", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
                {" "}km
              </dd>
            </div>
          </dl>

          {posjeti.length === 0 && (
            <p className="mt-4 text-sm text-slate-600">
              Putovanje još nema posjeta za prikaz na karti.
            </p>
          )}

          {posjeti.length > 0 && !linija && (
            <p className="mt-4 text-sm text-slate-600">
              Za liniju su potrebne barem dvije različite
              geografske točke.
            </p>
          )}

          <div className="isolate mt-4 overflow-hidden rounded-xl border border-slate-300">
            <MapContainer
              center={[45.815, 15.9819]}
              zoom={7}
              scrollWheelZoom={true}
              zoomAnimation={true}
              fadeAnimation={true}
              className="h-[50dvh] min-h-80 w-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
            >
              <TileLayer
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              />

              <PrilagodiPogled podaci={podaci} />

              {linija && (
                <Polyline
                  positions={linija.geometry.coordinates.map(
                    ([longitude, latitude]): [number, number] => [
                      latitude,
                      longitude,
                    ],
                  )}
                  pathOptions={{
                    color: "#047857",
                    weight: 4,
                    opacity: 0.85,
                  }}
                />
              )}

              {posjeti.map((posjet, index) => {
                const [longitude, latitude] =
                  posjet.geometry.coordinates;

                return (
                  <Marker
                    key={posjet.id}
                    position={[latitude, longitude]}
                    icon={ikonaPosjeta}
                    alt={`Posjet ${index + 1}: ${posjet.properties.naziv}`}
                    title={`Posjet ${index + 1}: ${posjet.properties.naziv}`}
                  >
                    <Tooltip permanent direction="top">
                      {index + 1}
                    </Tooltip>

                    <Popup>
                      <div className="max-w-64 break-words">
                        <strong className="text-base">
                          {index + 1}. {posjet.properties.naziv}
                        </strong>

                        <p>
                          Datum: {posjet.properties.datum_posjeta}
                          <br />
                          Redoslijed u danu:{" "}
                          {posjet.properties.redoslijed_u_danu}
                        </p>

                        {posjet.properties.biljeska && (
                          <p>{posjet.properties.biljeska}</p>
                        )}
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>
          </div>

          <p className="mt-3 text-sm text-slate-600">
            Brojevi označavaju kronološki redoslijed posjeta kroz
            cijelo putovanje. Linija povezuje posjećene lokacije;
            ne predstavlja cestovnu rutu ni stvarno prijeđenu udaljenost.
          </p>
        </>
      )}
    </section>
  );
}