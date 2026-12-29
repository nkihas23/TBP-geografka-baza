import { MapContainer, TileLayer } from "react-leaflet";

export default function Karta(){
  return(
    <MapContainer
      center={[45.8150, 15.9819]}
      zoom={7}
      className="h-[60dvh] min-h-80 w-full @4xl:h-[72dvh] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
      scrollWheelZoom={false}
      zoomAnimation={false}
      fadeAnimation={false}
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
    </MapContainer>
  )
}