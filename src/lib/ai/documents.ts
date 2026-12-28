import type { DocCategory } from '@/types'

/** Rule-based (regex) field extraction & summarisation — a demonstration, not an LLM. */
export interface Extracted { label: string; value: string }

const PATTERNS: Array<[string, RegExp]> = [
  ['Property Address', /(?:property address|address|premises)\s*[:-]\s*(.+)/i],
  ['Seller', /(?:seller|grantor|owner)\s*[:-]\s*(.+)/i],
  ['Buyer', /(?:buyer|grantee|purchaser)\s*[:-]\s*(.+)/i],
  ['Landlord', /(?:landlord|lessor)\s*[:-]\s*(.+)/i],
  ['Tenant', /(?:tenant|lessee)\s*[:-]\s*(.+)/i],
  ['Monthly Rent', /(?:monthly rent|rent)\s*[:-]\s*(\$[\d,]+)/i],
  ['Security Deposit', /(?:security deposit|(?<!earnest money )deposit)\s*[:-]\s*(\$[\d,]+)/i],
  ['Purchase Price', /(?:purchase price|sale price|price|assessed value)\s*[:-]\s*(\$[\d,]+(?:\.\d{2})?)/i],
  ['Earnest Money', /(?:earnest money(?: deposit)?|emd)\s*[:-]\s*(\$[\d,]+)/i],
  ['Annual Tax', /(?:annual tax|property tax|tax amount)\s*[:-]\s*(\$[\d,]+)/i],
  ['Closing Date', /(?:closing date|close of escrow)\s*[:-]\s*(\d{2}\/\d{2}\/\d{4})/i],
  ['Inspection Date', /(?:inspection date)\s*[:-]\s*(\d{2}\/\d{2}\/\d{4})/i],
  ['Recording Date', /(?:recording date|recorded)\s*[:-]\s*(\d{2}\/\d{2}\/\d{4})/i],
  ['Due Date', /(?:due date)\s*[:-]\s*(\d{2}\/\d{2}\/\d{4})/i],
  ['Parcel ID', /(?:parcel id|apn|parcel number)\s*[:-]\s*(.+)/i],
  ['County', /(?:county)\s*[:-]\s*(.+)/i],
  ['Financing', /(?:financing|loan type)\s*[:-]\s*(.+)/i],
  ['Inspector', /(?:inspector)\s*[:-]\s*(.+)/i],
  ['Agent', /(?:agent|broker)\s*[:-]\s*(.+)/i],
  ['Recommendation', /(?:recommendation)\s*[:-]\s*(.+)/i],
  ['Known Defects', /(?:known defects)\s*[:-]\s*(.+)/i],
  ['Flood Zone', /(?:flood zone)\s*[:-]\s*(.+)/i],
  ['HOA', /(?:hoa)\s*[:-]\s*(.+)/i],
]

export const REQUIRED_FIELDS: Record<DocCategory, string[]> = {
  'Purchase Agreements': ['Property Address', 'Seller', 'Buyer', 'Purchase Price', 'Earnest Money', 'Closing Date', 'Financing'],
  'Inspection Reports': ['Property Address', 'Inspector', 'Inspection Date', 'Recommendation'],
  Deeds: ['Property Address', 'Seller', 'Buyer', 'County', 'Parcel ID', 'Recording Date'],
  'Ownership Documents': ['Property Address', 'Seller', 'Parcel ID'],
  'Tax Documents': ['Property Address', 'Seller', 'Annual Tax', 'Due Date'],
  Disclosures: ['Property Address', 'Seller', 'Known Defects', 'Flood Zone'],
}

export function extractFields(text: string): Extracted[] {
  const out: Extracted[] = []
  for (const [label, re] of PATTERNS) {
    const m = text.match(re)
    if (m && !out.some((o) => o.label === label)) out.push({ label, value: m[1].trim() })
  }
  return out
}

export function guessCategory(text: string, name = ''): DocCategory {
  const t = (text + ' ' + name).toLowerCase()
  if (/purchase agreement|sale contract|offer to purchase/.test(t)) return 'Purchase Agreements'
  if (/inspection/.test(t)) return 'Inspection Reports'
  if (/deed|grantor|grantee/.test(t)) return 'Deeds'
  if (/tax/.test(t)) return 'Tax Documents'
  if (/disclosure/.test(t)) return 'Disclosures'
  return 'Ownership Documents'
}

export function summarize(text: string, category: DocCategory) {
  const f = Object.fromEntries(extractFields(text).map((e) => [e.label, e.value]))
  const addr = f['Property Address'] ?? 'the property'
  const parts: string[] = []
  switch (category) {
    case 'Purchase Agreements':
      parts.push(`Purchase agreement for ${addr}${f['Purchase Price'] ? ` at ${f['Purchase Price']}` : ''}.`)
      if (f.Buyer || f.Seller) parts.push(`Parties: ${f.Seller ?? 'seller not stated'} (seller) and ${f.Buyer ?? 'buyer not stated'} (buyer).`)
      if (f['Closing Date']) parts.push(`Closing is scheduled for ${f['Closing Date']}${f.Financing ? ` with ${f.Financing.toLowerCase()} financing` : ''}.`)
      break
    case 'Inspection Reports':
      parts.push(`Inspection report for ${addr}${f['Inspection Date'] ? ` dated ${f['Inspection Date']}` : ''}.`)
      if (f.Recommendation) parts.push(`Key recommendation: ${f.Recommendation}.`)
      break
    case 'Tax Documents':
      parts.push(`Property tax statement for ${addr}.`)
      if (f['Annual Tax']) parts.push(`Annual tax of ${f['Annual Tax']}${f['Due Date'] ? ` due ${f['Due Date']}` : ''}.`)
      break
    case 'Deeds':
      parts.push(`Deed transferring ${addr}${f.Seller ? ` from ${f.Seller}` : ''}${f.Buyer ? ` to ${f.Buyer}` : ''}.`)
      if (f['Recording Date']) parts.push(`Recorded ${f['Recording Date']}${f.County ? ` in ${f.County}` : ''}.`)
      break
    case 'Disclosures':
      parts.push(`Seller disclosure for ${addr}.`)
      if (f['Known Defects']) parts.push(`Known defects: ${f['Known Defects']}.`)
      if (f['Flood Zone']) parts.push(`Flood zone: ${f['Flood Zone']}.`)
      break
    default:
      parts.push(`Ownership document for ${addr}.`)
  }
  const lines = text.split('\n').filter((l) => l.trim()).length
  parts.push(`(${lines} lines analysed · ${extractFields(text).length} fields extracted)`)
  return parts.join(' ')
}

export function missingFields(text: string, category: DocCategory) {
  const have = new Set(extractFields(text).map((e) => e.label))
  return REQUIRED_FIELDS[category].map((f) => ({ field: f, present: have.has(f) }))
}
