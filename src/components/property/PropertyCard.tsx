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
import './PropertyCard.css'

// save / unsave a property, guests are asked to sign in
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
      className={cn('save-button-btn', className)}
    >
      <Heart className={cn('save-button-heart-icon', saved && 'save-button-heart-icon-on')} />
    </motion.button>
  )
}

// add or remove from compare list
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
      className={cn('compare-button-btn', inCompare ? 'compare-button-btn-on' : 'compare-button-btn-off', className)}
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
      className={cn('group property-card', list && 'property-card-on', highlight && 'property-card-on-2')}
    >
      <Link to={`/property/${p.id}`} className={cn('property-card-link', list ? 'property-card-link-on' : 'property-card-link-off')} aria-label={`View ${p.title}`}>
        <SmartImage src={p.images[0]} alt={p.title} className="property-card-image" />
        <div className="property-card-overlay" />
        <div className="property-card-overlay-2">
          <Badge tone={p.listingType === 'rent' ? 'teal' : 'gold'} className="bg-white/95 text-navy-900 dark:bg-white/95 dark:text-navy-900">{p.listingType === 'rent' ? 'For Rent' : 'For Sale'}</Badge>
          {p.status !== 'Active' && <StatusBadge status={p.status} />}
          {match !== undefined && <Badge tone="teal" className="bg-teal-600 text-white dark:bg-teal-600 dark:text-white">{match}% match</Badge>}
          {(() => { const h = p.priceHistory ?? []; return h.length > 1 && p.price < h[h.length - 2].price ? <Badge tone="green" className="bg-emerald-600 text-white dark:bg-emerald-600 dark:text-white">Price reduced</Badge> : null })()}
        </div>
        <div className="property-card-overlay-3">
          <CompareButton property={p} />
          <SaveButton property={p} />
        </div>
        <p className="font-display property-card-text">{priceLabel(p.price, p.listingType)}</p>
      </Link>
      <div className="property-card-stack">
        <div className="property-card-row">
          <Link to={`/property/${p.id}`} className="property-card-link-2">{p.title}</Link>
          <span className="property-card-label">{p.category}</span>
        </div>
        <p className="property-card-note"><MapPin className="property-card-map-pin-icon" /> <span className="truncate">{p.address}, {p.city}, {p.state} {p.zip}</span></p>
        <div className="property-card-group">
          <span className="property-card-label-2"><BedDouble className="property-card-bed-double-icon" /> {p.beds} {p.beds === 1 ? 'Bed' : 'Beds'}</span>
          <span className="property-card-label-2"><Bath className="property-card-bed-double-icon" /> {p.baths} Baths</span>
          <span className="property-card-label-2"><Maximize className="property-card-bed-double-icon" /> {formatNumber(p.sqft)} sq ft</span>
        </div>
        {list && <p className="property-card-note-2">{p.description}</p>}
        <Link to={`/property/${p.id}`} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-4 w-full', list && 'sm:mt-auto sm:w-auto sm:self-start')}>View Details</Link>
      </div>
    </motion.article>
  )
}

// placeholder card while loading
export function PropertyCardSkeleton() {
  return (
    <div className="property-card-skeleton-card">
      <div className="skeleton property-card-skeleton-box" />
      <div className="property-card-skeleton-box-2">
        <div className="skeleton property-card-skeleton-box-3" />
        <div className="skeleton property-card-skeleton-box-4" />
        <div className="skeleton property-card-skeleton-box-5" />
      </div>
    </div>
  )
}
