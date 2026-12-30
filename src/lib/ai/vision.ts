// image checks: size, brightness, sharpness and duplicate hash are real
// room type is only a guess from colours and file name
export type RoomType = 'Bedroom' | 'Kitchen' | 'Living Room' | 'Bathroom' | 'Exterior'
export interface ImageAnalysis {
  width: number
  height: number
  megapixels: number
  brightness: number // 0-255
  contrast: number // stddev
  sharpness: number // laplacian variance
  warmth: number // r-b
  saturation: number
  qualityScore: number
  qualityLabel: 'Excellent' | 'Good' | 'Fair' | 'Poor'
  issues: string[]
  room: RoomType
  roomScores: Record<RoomType, number>
  roomBasis: string
  dhash: string
}

const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image()
    img.onload = () => res(img)
    img.onerror = rej
    img.src = url
  })

export async function analyzeImage(file: File): Promise<ImageAnalysis> {
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    const W = 256
    const H = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * W))
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(img, 0, 0, W, H)
    const { data } = ctx.getImageData(0, 0, W, H)
    const n = W * H
    const gray = new Float32Array(n)
    let sum = 0, rs = 0, gs = 0, bs = 0, sat = 0, sky = 0, green = 0
    const top = W * Math.floor(H / 3)
    for (let i = 0; i < n; i++) {
      const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2]
      const y = 0.299 * r + 0.587 * g + 0.114 * b
      gray[i] = y
      sum += y; rs += r; gs += g; bs += b
      if (i < top && b > r + 12 && b >= g && y > 80) sky++
      if (g > r + 8 && g > b + 8) green++
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b)
      sat += mx === 0 ? 0 : (mx - mn) / mx
    }
    const mean = sum / n
    let v = 0
    for (let i = 0; i < n; i++) v += (gray[i] - mean) ** 2
    const contrast = Math.sqrt(v / n)
    // laplacian variance
    let lsum = 0, lsq = 0, cnt = 0
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x
        const l = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - W] - gray[i + W]
        lsum += l; lsq += l * l; cnt++
      }
    const sharpness = lsq / cnt - (lsum / cnt) ** 2
    const R = rs / n, G = gs / n, B = bs / n
    const saturation = sat / n
    const warmth = R - B

    // dHash 9x8
    const hc = document.createElement('canvas')
    hc.width = 9; hc.height = 8
    const hctx = hc.getContext('2d', { willReadFrequently: true })!
    hctx.drawImage(img, 0, 0, 9, 8)
    const hd = hctx.getImageData(0, 0, 9, 8).data
    let bits = ''
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        const a = (y * 9 + x) * 4, b2 = (y * 9 + x + 1) * 4
        const la = hd[a] * 0.299 + hd[a + 1] * 0.587 + hd[a + 2] * 0.114
        const lb = hd[b2] * 0.299 + hd[b2 + 1] * 0.587 + hd[b2 + 2] * 0.114
        bits += la > lb ? '1' : '0'
      }
    const dhash = BigInt('0b' + bits).toString(16).padStart(16, '0')

    // quality
    const issues: string[] = []
    const mp = (img.naturalWidth * img.naturalHeight) / 1e6
    let q = 100
    if (mp < 0.5) { q -= 25; issues.push('Low resolution (under 0.5 MP) — listings look best at 2 MP or more') }
    else if (mp < 1.5) { q -= 10; issues.push('Moderate resolution — consider a higher-resolution photo') }
    if (mean < 70) { q -= 20; issues.push('Image is underexposed (too dark)') }
    else if (mean > 205) { q -= 15; issues.push('Image is overexposed (too bright)') }
    if (contrast < 35) { q -= 12; issues.push('Low contrast — appears flat or hazy') }
    if (sharpness < 60) { q -= 22; issues.push('Image appears blurry (low edge detail)') }
    else if (sharpness < 150) { q -= 8; issues.push('Slight softness detected') }
    q = Math.max(5, Math.round(q))
    const qualityLabel = q >= 85 ? 'Excellent' : q >= 68 ? 'Good' : q >= 45 ? 'Fair' : 'Poor'

    // room type guess
    const name = file.name.toLowerCase()
    const scores: Record<RoomType, number> = { Bedroom: 25, Kitchen: 25, 'Living Room': 25, Bathroom: 25, Exterior: 15 }
    let basis = 'colour-feature heuristic'
    if (/bed|master|guest/.test(name)) { scores.Bedroom += 60; basis = 'filename keyword + colour heuristic' }
    if (/kitchen|cook|pantry/.test(name)) { scores.Kitchen += 60; basis = 'filename keyword + colour heuristic' }
    if (/living|lounge|family|\bden\b/.test(name)) { scores['Living Room'] += 60; basis = 'filename keyword + colour heuristic' }
    if (/bath|shower|wc|powder|toilet/.test(name)) { scores.Bathroom += 60; basis = 'filename keyword + colour heuristic' }
    if (/exterior|outside|facade|front|backyard|garden|aerial/.test(name)) { scores.Exterior += 70; basis = 'filename keyword + colour heuristic' }
    // guess from colours: bright and cool = bathroom, warm = bedroom etc
    if (mean > 165 && warmth < 10 && saturation < 0.22) scores.Bathroom += 18
    if (warmth > 18 && mean < 165) scores.Bedroom += 14
    if (contrast > 60 && saturation < 0.3) scores.Kitchen += 14
    if (saturation > 0.25 && warmth > 5) scores['Living Room'] += 14
    if (G > R && G > B) scores['Living Room'] += 6
    // blue sky on top or a lot of grass and trees = outside
    const skyShare = sky / Math.max(1, top), greenShare = green / n
    if (skyShare > 0.25) scores.Exterior += 45
    if (greenShare > 0.12) scores.Exterior += 25
    const total = Object.values(scores).reduce((a, b) => a + b, 0)
    const norm = Object.fromEntries(Object.entries(scores).map(([k, v2]) => [k, Math.round((v2 / total) * 100)])) as Record<RoomType, number>
    const room = (Object.entries(norm).sort((a, b) => b[1] - a[1])[0][0]) as RoomType

    return {
      width: img.naturalWidth, height: img.naturalHeight, megapixels: +mp.toFixed(2), brightness: Math.round(mean), contrast: Math.round(contrast),
      sharpness: Math.round(sharpness), warmth: Math.round(warmth), saturation: +saturation.toFixed(2), qualityScore: q, qualityLabel, issues, room, roomScores: norm, roomBasis: basis, dhash,
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function hammingHex(a: string, b: string) {
  let x = BigInt('0x' + a) ^ BigInt('0x' + b)
  let d = 0
  while (x) { d += Number(x & 1n); x >>= 1n }
  return d
}
