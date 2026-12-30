import { lazy, Suspense, type CSSProperties } from 'react'
import type { Property } from '@/types'
import './PropertyMap.css'

// leaflet is heavy so load it only when needed
const Inner = lazy(() => import('./PropertyMap').then((m) => ({ default: m.PropertyMap })))

export function PropertyMap(props: { properties: Property[]; height?: number; activeId?: string; single?: boolean }) {
  return (
    <Suspense fallback={<div className="property-map skeleton rounded-2xl" style={{ '--map-height': `${props.height ?? 520}px` } as CSSProperties} />}>
      <Inner {...props} />
    </Suspense>
  )
}
