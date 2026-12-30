import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Check, GitCompare, Minus, Trash2, Trophy } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { SmartImage } from '@/components/ui/SmartImage'
import { Button } from '@/components/ui/button'
import { Card, EmptyState, PageHeader } from '@/components/ui/misc'
import { cn, formatNumber, formatUSD, priceLabel } from '@/lib/utils'
import type { Property } from '@/types'
import './Compare.css'

export function CompareView({ embedded }: { embedded?: boolean }) {
  const ids = useStore((s) => s.compare)
  const all = useStore((s) => s.properties)
  const toggle = useStore((s) => s.toggleCompare)
  const clear = useStore((s) => s.clearCompare)
  const items = useMemo(() => ids.map((id) => all.find((p) => p.id === id)).filter(Boolean) as Property[], [ids, all])
  const amenities = useMemo(() => [...new Set(items.flatMap((p) => p.amenities))].sort(), [items])

  const best = (fn: (p: Property) => number, dir: 'min' | 'max') => {
    if (items.length < 2) return null
    const vals = items.map(fn)
    const t = dir === 'min' ? Math.min(...vals) : Math.max(...vals)
    return items[vals.indexOf(t)]?.id
  }
  const rows: { label: string; get: (p: Property) => React.ReactNode; winner?: string | null }[] = [
    { label: 'Price', get: (p) => priceLabel(p.price, p.listingType), winner: best((p) => p.price, 'min') },
    { label: 'Price per sq ft', get: (p) => `$${Math.round(p.price / p.sqft)}`, winner: best((p) => p.price / p.sqft, 'min') },
    { label: 'Location', get: (p) => `${p.city}, ${p.state} ${p.zip}` },
    { label: 'Type', get: (p) => p.category },
    { label: 'Bedrooms', get: (p) => p.beds, winner: best((p) => p.beds, 'max') },
    { label: 'Bathrooms', get: (p) => p.baths, winner: best((p) => p.baths, 'max') },
    { label: 'Living area', get: (p) => `${formatNumber(p.sqft)} sq ft`, winner: best((p) => p.sqft, 'max') },
    { label: 'Lot size', get: (p) => (p.lotSqft ? `${formatNumber(p.lotSqft)} sq ft` : '—'), winner: best((p) => p.lotSqft, 'max') },
    { label: 'Year built', get: (p) => p.yearBuilt, winner: best((p) => p.yearBuilt, 'max') },
    { label: 'Garage', get: (p) => (p.garage ? `${p.garage}-car` : 'None') },
    { label: 'HOA fees', get: (p) => (p.hoaFee ? `${formatUSD(p.hoaFee)}/mo` : 'None') },
    { label: 'Property tax', get: (p) => (p.propertyTax ? `${formatUSD(p.propertyTax)}/yr` : '—') },
  ]

  return (
    <div className={cn(!embedded && 'compare-container-on')}>
      <PageHeader eyebrow="Side by side" title="Compare properties" description="Add up to four properties from any listing using the compare button. Best values in each row are highlighted." actions={items.length > 0 && <Button variant="outline" onClick={clear}><Trash2 /> Clear all</Button>} />
      {items.length === 0 ? (
        <Card><EmptyState icon={GitCompare} title="No properties to compare yet" description="Tap the compare icon on any property card to add it here." action={<Link to="/properties"><Button>Browse properties</Button></Link>} /></Card>
      ) : (
        <>
        {items.length === 1 && <p className="compare-hint">Add at least one more property to compare. <Link to="/properties" className="font-semibold underline">Browse properties</Link></p>}
        <Card className="compare-card">
          <table className="compare-table">
            <thead>
              <tr>
                <th className="compare-box" />
                {items.map((p) => (
                  <th key={p.id} className="compare-box-2">
                    <Link to={`/property/${p.id}`}><SmartImage src={p.images[0]} alt={p.title} className="compare-image" /></Link>
                    <Link to={`/property/${p.id}`} className="compare-link">{p.title}</Link>
                    <button onClick={() => toggle(p.id)} className="compare-remove-btn">Remove</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="compare-box-3">
                  <td className="compare-box-4">{r.label}</td>
                  {items.map((p) => (
                    <td key={p.id} className={cn('compare-box-5', r.winner === p.id && 'compare-box-5-on')}>
                      <span className="compare-label">{r.get(p)} {r.winner === p.id && <Trophy className="size-3.5" />}</span>
                    </td>
                  ))}
                </tr>
              ))}
              {amenities.map((a) => (
                <tr key={a} className="compare-box-3">
                  <td className="compare-box-6">{a}</td>
                  {items.map((p) => <td key={p.id} className="p-4">{p.amenities.includes(a) ? <Check className="compare-check-icon" /> : <Minus className="size-4 text-muted/50" />}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        </>
      )}
    </div>
  )
}

export default function Compare() {
  return <CompareView />
}
