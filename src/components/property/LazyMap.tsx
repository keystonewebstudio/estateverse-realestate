import { lazy, Suspense } from 'react'
import type { Property } from '@/types'

const Inner = lazy(() => import('./PropertyMap').then((m) => ({ default: m.PropertyMap })))

export function PropertyMap(props: { properties: Property[]; height?: number; activeId?: string; single?: boolean }) {
  return (
    <Suspense fallback={<div className="skeleton rounded-2xl" style={{ height: props.height ?? 520 }} />}>
      <Inner {...props} />
    </Suspense>
  )
}
