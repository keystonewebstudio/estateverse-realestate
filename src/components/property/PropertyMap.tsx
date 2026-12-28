import { useEffect, useMemo } from 'react'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import { Link } from 'react-router-dom'
import type { Property } from '@/types'
import { formatCompactUSD, priceLabel } from '@/lib/utils'

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap()
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 14)
    else if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 13 })
  }, [map, points])
  return null
}

const pin = (label: string, active?: boolean) => L.divIcon({ className: '', html: `<span class="ev-pin${active ? ' active' : ''}">${label}</span>`, iconSize: [0, 0] })

export function PropertyMap({ properties, height = 520, activeId, single }: { properties: Property[]; height?: number; activeId?: string; single?: boolean }) {
  const points = useMemo(() => properties.map((p) => [p.lat, p.lng] as [number, number]), [properties])
  const center: [number, number] = points[0] ?? [39.8, -98.6]
  return (
    <div style={{ height }} className="overflow-hidden rounded-2xl border border-line">
      <MapContainer center={center} zoom={single ? 14 : 4} scrollWheelZoom={!single} style={{ height: '100%', width: '100%' }}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <FitBounds points={points} />
        {properties.map((p) => (
          <Marker key={p.id} position={[p.lat, p.lng]} icon={pin(p.listingType === 'rent' ? `${formatCompactUSD(p.price)}/mo` : formatCompactUSD(p.price), p.id === activeId || single)}>
            <Popup>
              <div className="w-48">
                <p className="text-sm font-bold">{p.title}</p>
                <p className="text-xs text-gray-500">{p.address}, {p.city}, {p.state}</p>
                <p className="mt-1 text-sm font-bold">{priceLabel(p.price, p.listingType)}</p>
                <p className="text-xs">{p.beds} bd · {p.baths} ba · {p.sqft.toLocaleString('en-US')} sq ft</p>
                {!single && <Link to={`/property/${p.id}`} className="mt-1 inline-block text-xs font-bold text-[#9a7030]">View details →</Link>}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}
