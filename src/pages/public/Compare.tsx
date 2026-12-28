import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Check, GitCompare, Minus, Trash2, Trophy } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { SmartImage } from '@/components/ui/SmartImage'
import { Button } from '@/components/ui/button'
import { Card, EmptyState, PageHeader } from '@/components/ui/misc'
import { cn, formatNumber, formatUSD, priceLabel } from '@/lib/utils'
import type { Property } from '@/types'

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
    <div className={cn(!embedded && 'mx-auto max-w-7xl px-5 py-10 lg:px-8')}>
      <PageHeader eyebrow="Side by side" title="Compare properties" description="Add up to four properties from any listing using the compare button. Best values in each row are highlighted." actions={items.length > 0 && <Button variant="outline" onClick={clear}><Trash2 /> Clear all</Button>} />
      {items.length === 0 ? (
        <Card><EmptyState icon={GitCompare} title="No properties to compare yet" description="Tap the compare icon on any property card to add it here." action={<Link to="/properties"><Button>Browse properties</Button></Link>} /></Card>
      ) : (
        <Card className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr>
                <th className="w-44 p-4" />
                {items.map((p) => (
                  <th key={p.id} className="p-4 text-left align-top font-normal">
                    <Link to={`/property/${p.id}`}><SmartImage src={p.images[0]} alt={p.title} className="aspect-[4/3] rounded-xl" /></Link>
                    <Link to={`/property/${p.id}`} className="mt-3 block font-bold hover:text-gold-600">{p.title}</Link>
                    <button onClick={() => toggle(p.id)} className="mt-1 text-xs font-semibold text-red-600 hover:underline">Remove</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-t border-line">
                  <td className="p-4 text-xs font-bold tracking-wider text-muted uppercase">{r.label}</td>
                  {items.map((p) => (
                    <td key={p.id} className={cn('p-4 font-semibold', r.winner === p.id && 'bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-300')}>
                      <span className="flex items-center gap-1.5">{r.get(p)} {r.winner === p.id && <Trophy className="size-3.5" />}</span>
                    </td>
                  ))}
                </tr>
              ))}
              {amenities.map((a) => (
                <tr key={a} className="border-t border-line">
                  <td className="p-4 text-[13px] text-muted">{a}</td>
                  {items.map((p) => <td key={p.id} className="p-4">{p.amenities.includes(a) ? <Check className="size-4 text-teal-600" /> : <Minus className="size-4 text-muted/50" />}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  )
}

export default function Compare() {
  return <CompareView />
}
