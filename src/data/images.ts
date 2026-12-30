// free photos from unsplash
// SmartImage shows a drawing if a photo cannot load
const u = (id: string, w = 1400) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`

export const EXTERIORS = [
  '1600596542815-ffad4c1539a9', '1600585154340-be6161a56a0c', '1512917774080-9991f1c4c750', '1613490493576-7fde63acd811',
  '1570129477492-45c003edd2be', '1564013799919-ab600027ffc6', '1580587771525-78b9dba3b914', '1605276374104-dee2a0ed3cd6',
  '1583608205776-bfd35f0d9f83', '1600047509807-ba8f99d2cdde', '1449844908441-8829872d2607', '1568605114967-8130f3a36994',
  '1576941089067-2de3c901e126', '1545324418-cc1a3fa10c00', '1460317442991-0ec209397118', '1486406146926-c627a92ad1ab',
].map((id) => u(id))

export const INTERIORS = [
  '1600607687939-ce8a6c25118c', '1600566753190-17f0baa2a6c3', '1600210492486-724fe5c67fb0', '1502672260266-1c1ef2d93688',
  '1522708323590-d24dbb6b0267', '1560448204-e02f11c3d0e2', '1484154218962-a197022b5858', '1556911220-bff31c812dba',
  '1616594039964-ae9021a400a0', '1505693416388-ac5ce068fe85', '1552321554-5fefe8c9ef14', '1584622650111-993a426fbf0a',
].map((id) => u(id))

const STOCK = new Set([...EXTERIORS, ...INTERIORS])
export const isStockPhoto = (src: string) => STOCK.has(src)

export const HERO_IMAGE = u('1613490493576-7fde63acd811', 2200)
export const ABOUT_IMAGE = u('1600607687939-ce8a6c25118c', 1600)
export const SELL_IMAGE = u('1600585154340-be6161a56a0c', 1800)

export const CITY_IMAGES: Record<string, string> = {
  'New York': u('1496442226666-8d4d0e62e6e9', 900),
  'Los Angeles': u('1534190760961-74e8c1c5c3da', 900),
  Miami: u('1533106497176-45ae19e68ba2', 900),
  Chicago: u('1494522855154-9297ac14b55f', 900),
  'San Francisco': u('1501594907352-04cda38ebc29', 900),
  Seattle: u('1502175353174-a7a70e73b362', 900),
  Austin: u('1531218150217-54595bc2b934', 900),
  Boston: u('1501979376754-f4c5a3f0a3e7', 900),
}

export function gallery(seed: number): string[] {
  const ext = EXTERIORS[seed % EXTERIORS.length]
  const ints = [0, 1, 2, 3].map((k) => INTERIORS[(seed * 3 + k * 5) % INTERIORS.length])
  return [ext, ...ints]
}
