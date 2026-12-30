import { useState } from 'react'
import { cn, hashString } from '@/lib/utils'

// simple house drawing, used when a photo fails to load
export function fallbackArt(seed: string) {
  const h = hashString(seed)
  const palettes = [
    ['#0e1b30', '#22375a', '#cfa452', '#f4ead3'],
    ['#172843', '#2f756d', '#dcbb76', '#eff7f6'],
    ['#08111f', '#3f5c89', '#e9d4a6', '#e3e9f3'],
    ['#22375a', '#275e58', '#cfa452', '#fbf7ee'],
  ]
  const [sky, mid, accent, light] = palettes[h % palettes.length]
  const floors = 2 + (h % 3)
  const w = 360 + (h % 120)
  const x = (800 - w) / 2
  const bh = floors * 70
  const y = 430 - bh
  let windows = ''
  for (let f = 0; f < floors; f++)
    for (let c = 0; c < 5; c++) {
      const lit = (h >> (f * 5 + c)) & 1
      windows += `<rect x="${x + 22 + c * ((w - 44) / 5)}" y="${y + 18 + f * 70}" width="${(w - 44) / 5 - 14}" height="40" rx="2" fill="${lit ? accent : light}" opacity="${lit ? 0.9 : 0.25}"/>`
    }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky}"/><stop offset="1" stop-color="${mid}"/></linearGradient></defs>
<rect width="800" height="520" fill="url(#g)"/>
<circle cx="${620 - (h % 200)}" cy="110" r="46" fill="${accent}" opacity=".85"/>
<rect x="0" y="430" width="800" height="90" fill="${sky}" opacity=".9"/>
<rect x="${x}" y="${y}" width="${w}" height="${bh}" fill="${sky}" stroke="${accent}" stroke-width="2"/>
<rect x="${x - 20}" y="${y - 14}" width="${w + 40}" height="14" fill="${accent}"/>
${windows}
<rect x="60" y="470" width="680" height="3" fill="${accent}" opacity=".5"/>
<text x="400" y="505" text-anchor="middle" font-family="Georgia,serif" font-size="18" fill="${light}" opacity=".7" letter-spacing="6">ESTATEVERSE</text>
</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

// image with skeleton + fallback if the url fails
export function SmartImage({ src, alt, className, eager }: { src?: string; alt: string; className?: string; eager?: boolean }) {
  const [st, setSt] = useState({ src, failed: !src, loaded: false })
  if (st.src !== src) setSt({ src, failed: !src, loaded: false })
  const { failed, loaded } = st
  const setFailed = (v: boolean) => setSt((x) => ({ ...x, failed: v }))
  const setLoaded = (v: boolean) => setSt((x) => ({ ...x, loaded: v }))
  const real = failed ? fallbackArt(alt + (src ?? '')) : src
  return (
    <div className={cn('relative overflow-hidden bg-navy-900', className)}>
      {!loaded && <div className="skeleton absolute inset-0 rounded-none" />}
      <img
        src={real}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        onLoad={() => setLoaded(true)}
        onError={() => { setFailed(true); setLoaded(true) }}
        className={cn('h-full w-full object-cover transition-opacity duration-500', loaded ? 'opacity-100' : 'opacity-0')}
      />
    </div>
  )
}
