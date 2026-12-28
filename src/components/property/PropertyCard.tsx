import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Bath, BedDouble, GitCompare, Heart, MapPin, Maximize } from 'lucide-react'
import { toast } from 'sonner'
import type { Property } from '@/types'
import { useCurrentUser, useStore } from '@/store/useStore'
import { SmartImage } from '@/components/ui/SmartImage'
import { Badge, StatusBadge } from '@/components/ui/misc'
import { buttonVariants } from '@/components/ui/button'
import { cn, formatNumber, priceLabel } from '@/lib/utils'

export function useSaveToggle() {
  const user = useCurrentUser()
  const toggle = useStore((s) => s.toggleSaved)
  const nav = useNavigate()
  return (p: Property) => {
    if (!user) {
      toast('Sign in to save properties', { action: { label: 'Sign in', onClick: () => nav('/login') } })
      return
    }
    const added = toggle(p.id)
    toast.success(added ? 'Saved to your favorites' : 'Removed from favorites', { description: p.title })
  }
}

export function SaveButton({ property, className }: { property: Property; className?: string }) {
  const user = useCurrentUser()
  const saved = useStore((s) => (user ? (s.saved[user.id] ?? []).includes(property.id) : false))
  const onSave = useSaveToggle()
  return (
    <motion.button
      whileTap={{ scale: 0.85 }}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); onSave(property) }}
      aria-label={saved ? 'Remove from saved' : 'Save property'}
      aria-pressed={saved}
      className={cn('grid size-9 place-items-center rounded-full bg-white/90 text-navy-900 shadow-md backdrop-blur transition hover:scale-105', className)}
    >
      <Heart className={cn('size-[17px] transition', saved && 'fill-red-500 text-red-500')} />
    </motion.button>
  )
}

export function CompareButton({ property, className }: { property: Property; className?: string }) {
  const inCompare = useStore((s) => s.compare.includes(property.id))
  const toggle = useStore((s) => s.toggleCompare)
  return (
    <button
      onClick={(e) => {
        e.preventDefault(); e.stopPropagation()
        const r = toggle(property.id)
        if (r.ok) toast.success(r.message, { description: property.title })
        else toast.error(r.error)
      }}
      aria-pressed={inCompare}
      aria-label={inCompare ? 'Remove from comparison' : 'Add to comparison'}
      className={cn('grid size-9 place-items-center rounded-full shadow-md backdrop-blur transition hover:scale-105', inCompare ? 'bg-gold-400 text-navy-950' : 'bg-white/90 text-navy-900', className)}
    >
      <GitCompare className="size-[16px]" />
    </button>
  )
}

export function PropertyCard({ property: p, layout = 'grid', match, index = 0, highlight }: { property: Property; layout?: 'grid' | 'list'; match?: number; index?: number; highlight?: boolean }) {
  const list = layout === 'list'
  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, delay: Math.min(index, 8) * 0.04 }}
      className={cn('group card overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]', list && 'sm:flex', highlight && 'ring-2 ring-gold-400')}
    >
      <Link to={`/property/${p.id}`} className={cn('relative block', list ? 'aspect-[4/3] sm:aspect-auto sm:w-72 sm:shrink-0' : 'aspect-[4/3]')} aria-label={`View ${p.title}`}>
        <SmartImage src={p.images[0]} alt={p.title} className="h-full w-full transition-transform duration-700 group-hover:scale-[1.04]" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/55 via-transparent to-transparent" />
        <div className="absolute top-3 right-[92px] left-3 flex flex-wrap gap-1.5">
          <Badge tone={p.listingType === 'rent' ? 'teal' : 'gold'} className="bg-white/95 text-navy-900 dark:bg-white/95 dark:text-navy-900">{p.listingType === 'rent' ? 'For Rent' : 'For Sale'}</Badge>
          {p.status !== 'Active' && <StatusBadge status={p.status} />}
          {match !== undefined && <Badge tone="teal" className="bg-teal-600 text-white dark:bg-teal-600 dark:text-white">{match}% match</Badge>}
          {(() => { const h = p.priceHistory ?? []; return h.length > 1 && p.price < h[h.length - 2].price ? <Badge tone="green" className="bg-emerald-600 text-white dark:bg-emerald-600 dark:text-white">Price reduced</Badge> : null })()}
        </div>
        <div className="absolute top-3 right-3 flex gap-1.5">
          <CompareButton property={p} />
          <SaveButton property={p} />
        </div>
        <p className="absolute bottom-3 left-4 font-display text-[22px] font-semibold text-white drop-shadow">{priceLabel(p.price, p.listingType)}</p>
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link to={`/property/${p.id}`} className="line-clamp-2 font-sans text-[15px] leading-snug font-bold hover:text-gold-600 dark:hover:text-gold-300">{p.title}</Link>
          <span className="shrink-0 text-[11px] font-bold tracking-wide text-muted uppercase">{p.category}</span>
        </div>
        <p className="mt-1 flex items-center gap-1 text-[13px] text-muted"><MapPin className="size-3.5 shrink-0" /> <span className="truncate">{p.address}, {p.city}, {p.state} {p.zip}</span></p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3 text-[12.5px] font-semibold">
          <span className="flex items-center gap-1.5 whitespace-nowrap"><BedDouble className="size-4 text-gold-500" /> {p.beds} {p.beds === 1 ? 'Bed' : 'Beds'}</span>
          <span className="flex items-center gap-1.5 whitespace-nowrap"><Bath className="size-4 text-gold-500" /> {p.baths} Baths</span>
          <span className="flex items-center gap-1.5 whitespace-nowrap"><Maximize className="size-4 text-gold-500" /> {formatNumber(p.sqft)} sq ft</span>
        </div>
        {list && <p className="mt-3 line-clamp-2 text-sm text-muted">{p.description}</p>}
        <Link to={`/property/${p.id}`} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-4 w-full', list && 'sm:mt-auto sm:w-auto sm:self-start')}>View Details</Link>
      </div>
    </motion.article>
  )
}

export function PropertyCardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="skeleton aspect-[4/3] rounded-none" />
      <div className="space-y-2.5 p-4">
        <div className="skeleton h-4 w-3/4 rounded" />
        <div className="skeleton h-3 w-1/2 rounded" />
        <div className="skeleton h-8 w-full rounded" />
      </div>
    </div>
  )
}
