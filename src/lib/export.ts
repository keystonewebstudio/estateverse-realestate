/** Browser-side export helpers: RFC-4180 CSV and a minimal, valid PDF 1.4 writer (no external dependency). */

export function toCSV(headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v ?? '')
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n')
}

export function download(filename: string, content: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Escape text for a PDF literal string and drop characters outside WinAnsi. */
const pdfText = (s: string) => s.replace(/[^\x20-\x7E]/g, (c) => ({ '–': '-', '—': '-', '→': '->', '·': '-', '’': "'", '“': '"', '”': '"' })[c] ?? '').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')

/**
 * Builds a multi-page US Letter PDF with a title, subtitle and a monospaced table.
 * Returns the PDF as a binary string (Latin-1); pass to `download(..., 'application/pdf')` via Uint8Array.
 */
export function makePDF(title: string, subtitle: string, headers: string[], rows: (string | number)[][]): Uint8Array<ArrayBuffer> {
  const widths = headers.map((h, i) => Math.min(28, Math.max(h.length, ...rows.map((r) => String(r[i] ?? '').length))))
  const fmtRow = (r: (string | number)[]) => r.map((c, i) => { const s = String(c ?? ''); return (s.length > widths[i] ? s.slice(0, widths[i] - 1) + '~' : s).padEnd(widths[i]) }).join('  ')
  const lineLen = widths.reduce((a, b) => a + b + 2, 0)
  const fontSize = Math.max(5.5, Math.min(9, 560 / (lineLen * 0.6)))
  const leading = fontSize * 1.35
  const perPage = Math.floor((792 - 120) / leading)
  const body = rows.map(fmtRow)
  const pages: string[][] = []
  for (let i = 0; i < Math.max(1, body.length); i += perPage) pages.push(body.slice(i, i + perPage))

  const objs: string[] = []
  const add = (s: string) => { objs.push(s); return objs.length }
  const catalog = add('') // placeholder 1
  const pagesObj = add('') // placeholder 2
  const fontMono = add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>')
  const fontBold = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>')
  const fontReg = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  const kids: number[] = []
  pages.forEach((lines, pi) => {
    let y = 750
    let c = `BT /F2 15 Tf 40 ${y} Td (${pdfText(title)}) Tj ET\n`
    y -= 18
    c += `BT /F3 9 Tf 40 ${y} Td (${pdfText(`${subtitle}  |  Page ${pi + 1} of ${pages.length}`)}) Tj ET\n`
    y -= 22
    c += `BT /F1 ${fontSize.toFixed(2)} Tf 40 ${y} Td (${pdfText(fmtRow(headers))}) Tj ET\n`
    y -= 4
    c += `40 ${y} m 572 ${y} l 0.5 w S\n`
    y -= leading
    lines.forEach((l) => { c += `BT /F1 ${fontSize.toFixed(2)} Tf 40 ${y.toFixed(2)} Td (${pdfText(l)}) Tj ET\n`; y -= leading })
    if (!lines.length) c += `BT /F3 10 Tf 40 ${y} Td (No records match the selected filters.) Tj ET\n`
    c += `BT /F3 7 Tf 40 30 Td (EstateVerse demo export - illustrative data generated in the browser) Tj ET\n`
    const stream = add(`<< /Length ${c.length} >>\nstream\n${c}endstream`)
    const page = add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontMono} 0 R /F2 ${fontBold} 0 R /F3 ${fontReg} 0 R >> >> /Contents ${stream} 0 R >>`)
    kids.push(page)
  })
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`
  objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`

  let out = '%PDF-1.4\n'
  const offsets: number[] = []
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n` })
  const xref = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  const bytes = new Uint8Array(new ArrayBuffer(out.length))
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff
  return bytes
}
