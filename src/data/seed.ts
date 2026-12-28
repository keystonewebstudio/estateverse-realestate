import type {
  Appointment, AuditLog, DocRecord, FollowUp, Inquiry, Lead, Lease, LoginEvent, MaintenanceRequest, Message, Notification, Offer, OpenHouse, Property,
  PropertyCategory, RentalApplication, RentPayment, SavedSearch, SystemConfig, Thread, User,
} from '@/types'
import { gallery } from './images'
import { addDays, daysAgoIso, isoDate } from '@/lib/utils'

/* ---------------- USERS ----------------
 * All demo accounts use the password "Demo@1234". Only salted PBKDF2-SHA-256 hashes are stored
 * (precomputed with 100,000 iterations); the plaintext is shown on the login page for evaluators only.
 */
export const DEMO_PASSWORD = 'Demo@1234'
const H: Record<string, [string, string]> = {"u_buyer": ["02ded06849934dafe447a4105e6c2d9a", "e6df0bbe99e471b5a62eca2510fbcf7f9da75b75b1a7c6ea945ce3bb409cf087"], "u_seller": ["a9c71e9a76ebef0c0862bd8f4caf13c9", "d90800dc4e18293f4c962bf03acd3b09a46e161d8efa13563854b4fcc08eddcf"], "u_agent": ["0af52c8091e0c966a92398ffc3c8a1cf", "64447ee81851fa90fb9c87b9908a68d3684ab7e74c92e61bce2601f9344e48d5"], "u_admin": ["2718e1d181558eced0bd6563117d5a23", "b50d9a360c06c2c9bf7a2b3aea763d09d8ebaab35d21a1fe3f4b022c2ebc6b5d"], "u_agent2": ["e42a113acfe7ca7df904266019e6e274", "ef708247b01f4352cb89a4aa8ab055a3e3dc194131d3bec30c6e0961b0e6e9f1"], "u_agent3": ["ee3fd8a1de8109de3896d5610a6d00a7", "28433551ce898ae6584b557bb4da8879fbf3856e09850de1365fcb4cb416c7ca"], "u_agent4": ["baab2c32305e66a76cb3c38a67bc6421", "4963381939504a1390a60be0035b997d9cdd27a551a6eb70d29e10d85b9ae265"], "u_agent5": ["a317f6eb999fea1c903292a84fde6b6c", "075d149cbdc8fac111ac5b2c0c67990ccc19f23dbd159bb92377a4b783cb7dc5"], "u_seller2": ["c00a97c9b78d332b58d8a11d673f18d9", "8bb850ec8d706bf54b362433fe7da59826b0231ba5c607a356043bff2d9f1d00"], "u_seller3": ["21f52324a4d1f56bd6479da6db8d9b94", "d2aff4b9963826a3217c9181fa345becaafec1da89949bd3eab3f7d6626bb2b4"], "u_buyer2": ["5735abc57ba035bd2c445443e5d3f1c5", "f3ae0fb3ecbd31ce493b7da7c493debf5a35116913548bc1f9848492e9303a13"], "u_buyer3": ["99f53748974cbd265db5d474f1a1e122", "32d918eca7f3aaadd7ef12ba7eae3b15ce51248b94acfc29ad182379b3daae83"], "u_buyer4": ["76e1c334efdba876fbcf44800e91ced4", "0624b94791bf9368cd42aa8443ad0b1d68d1f7b06bebd2594a89f52e4efd0de7"]}
const baseUser = { active: true, verified: true }
const cred = (id: string) => ({ passwordSalt: H[id][0], passwordHash: H[id][1] })

export const seedUsers: User[] = [
  { ...baseUser, ...cred('u_buyer'), id: 'u_buyer', name: 'Emily Carter', email: 'buyer@estateverse.com', role: 'buyer', phone: '(305) 555-0142', city: 'Miami', state: 'FL', createdAt: daysAgoIso(120), bio: 'Relocating from Atlanta with my family. Looking for a 3–4 bedroom home near good schools.' },
  { ...baseUser, ...cred('u_seller'), id: 'u_seller', name: 'Michael Thompson', email: 'seller@estateverse.com', role: 'seller', phone: '(512) 555-0188', city: 'Austin', state: 'TX', createdAt: daysAgoIso(200), bio: 'Owner of several residential properties in Texas and Florida.' },
  { ...baseUser, ...cred('u_agent'), id: 'u_agent', name: 'Sarah Mitchell', email: 'agent@estateverse.com', role: 'agent', phone: '(212) 555-0167', city: 'New York', state: 'NY', createdAt: daysAgoIso(400), title: 'Managing Broker', company: 'EstateVerse Realty', license: 'NY #10401298765', isBroker: true, teamAccess: true, rating: 4.9, dealsClosed: 142, specialties: ['Luxury Condos', 'First-time Buyers', 'Relocation'], bio: '12 years helping buyers and sellers across New York and South Florida.' },
  { ...baseUser, ...cred('u_admin'), id: 'u_admin', name: 'David Reynolds', email: 'admin@estateverse.com', role: 'admin', phone: '(617) 555-0110', city: 'Boston', state: 'MA', createdAt: daysAgoIso(500), title: 'Platform Administrator' },
  { ...baseUser, ...cred('u_agent2'), id: 'u_agent2', name: 'James Rodriguez', email: 'james.r@estateverse.com', role: 'agent', phone: '(305) 555-0199', city: 'Miami', state: 'FL', createdAt: daysAgoIso(320), title: 'Luxury Waterfront Specialist', company: 'EstateVerse Realty', brokerId: 'u_agent', license: 'FL #SL3398812', rating: 4.8, dealsClosed: 98, specialties: ['Waterfront', 'Luxury Villas', 'Investors'] },
  { ...baseUser, ...cred('u_agent3'), id: 'u_agent3', name: 'Olivia Bennett', email: 'olivia.b@estateverse.com', role: 'agent', phone: '(415) 555-0123', city: 'San Francisco', state: 'CA', createdAt: daysAgoIso(280), title: 'Bay Area Broker', company: 'EstateVerse Realty', brokerId: 'u_agent', license: 'CA DRE #02134567', rating: 4.9, dealsClosed: 121, specialties: ['Tech Relocation', 'Condos', 'Victorian Homes'] },
  { ...baseUser, ...cred('u_agent4'), id: 'u_agent4', name: 'Marcus Lee', email: 'marcus.l@estateverse.com', role: 'agent', phone: '(512) 555-0156', city: 'Austin', state: 'TX', createdAt: daysAgoIso(260), title: 'Texas Residential Agent', company: 'EstateVerse Realty', brokerId: 'u_agent', license: 'TX #0712345', rating: 4.7, dealsClosed: 76, specialties: ['New Construction', 'Suburban Homes', 'Rentals'] },
  { ...baseUser, ...cred('u_agent5'), id: 'u_agent5', name: 'Rachel Kim', email: 'rachel.k@estateverse.com', role: 'agent', phone: '(206) 555-0177', city: 'Seattle', state: 'WA', createdAt: daysAgoIso(240), title: 'Pacific Northwest Agent', company: 'EstateVerse Realty', brokerId: 'u_agent', license: 'WA #23456789', rating: 4.8, dealsClosed: 64, specialties: ['Townhomes', 'Green Homes', 'Downsizing'] },
  { ...baseUser, ...cred('u_seller2'), id: 'u_seller2', name: 'Jennifer Walsh', email: 'jennifer.w@example.com', role: 'seller', phone: '(310) 555-0134', city: 'Los Angeles', state: 'CA', createdAt: daysAgoIso(150) },
  { ...baseUser, ...cred('u_seller3'), id: 'u_seller3', name: 'Robert Hayes', email: 'robert.h@example.com', role: 'seller', phone: '(312) 555-0121', city: 'Chicago', state: 'IL', createdAt: daysAgoIso(90) },
  { ...baseUser, ...cred('u_buyer2'), id: 'u_buyer2', name: 'Daniel Brooks', email: 'daniel.b@example.com', role: 'buyer', phone: '(214) 555-0148', city: 'Dallas', state: 'TX', createdAt: daysAgoIso(60) },
  { ...baseUser, ...cred('u_buyer3'), id: 'u_buyer3', name: 'Sophia Nguyen', email: 'sophia.n@example.com', role: 'buyer', phone: '(619) 555-0163', city: 'San Diego', state: 'CA', createdAt: daysAgoIso(45) },
  { ...baseUser, ...cred('u_buyer4'), id: 'u_buyer4', name: 'Kevin O\'Connor', email: 'kevin.o@example.com', role: 'buyer', phone: '(617) 555-0179', city: 'Boston', state: 'MA', createdAt: daysAgoIso(30), active: false },
]

/* ---------------- PROPERTIES ---------------- */
type Row = [
  title: string, cat: PropertyCategory, type: 'sale' | 'rent', price: number, street: string, city: string, state: string, zip: string,
  lat: number, lng: number, beds: number, baths: number, sqft: number, lot: number, year: number, garage: number, amenities: string[], hoa: number | undefined,
  seller: string, agent: string, featured?: boolean,
]

const rows: Row[] = [
  ['Modern Coastal Residence with Pool', 'House', 'sale', 725000, '1842 Bayshore Drive', 'Miami', 'FL', '33137', 25.8134, -80.1866, 3, 3, 2450, 7200, 2019, 2, ['Swimming Pool', 'Garage', 'Central A/C', 'Smart Home', 'Patio', 'Hardwood Floors'], undefined, 'u_seller', 'u_agent2', true],
  ['Brickell Skyline Condo', 'Condo', 'sale', 689000, '801 Brickell Bay Dr, Unit 2304', 'Miami', 'FL', '33131', 25.7663, -80.1897, 2, 2, 1380, 0, 2016, 1, ['City View', 'Gym', 'Doorman', 'Swimming Pool', 'In-unit Laundry'], 845, 'u_seller', 'u_agent2'],
  ['Waterfront Villa on Biscayne Bay', 'Villa', 'sale', 3450000, '4120 N Bay Road', 'Miami', 'FL', '33140', 25.8126, -80.1388, 5, 6, 5600, 14500, 2021, 3, ['Waterfront', 'Swimming Pool', 'Ocean View', 'Wine Cellar', 'Smart Home', 'Gated Community', 'Garage'], undefined, 'u_seller2', 'u_agent2', true],
  ['Tribeca Loft with Exposed Brick', 'Loft', 'sale', 2195000, '57 Franklin Street, Loft 4', 'New York', 'NY', '10013', 40.7179, -74.0034, 2, 2, 1850, 0, 1910, 0, ['Hardwood Floors', 'City View', 'In-unit Laundry', 'Home Office'], 1650, 'u_seller3', 'u_agent', true],
  ['Upper West Side Classic Six', 'Apartment', 'sale', 1575000, '245 W 85th Street, Apt 6B', 'New York', 'NY', '10024', 40.7867, -73.9771, 3, 2, 1620, 0, 1928, 0, ['Doorman', 'Hardwood Floors', 'Fireplace', 'Pet Friendly'], 2100, 'u_seller', 'u_agent'],
  ['Chelsea One-Bedroom Rental', 'Apartment', 'rent', 4850, '420 W 23rd Street, Apt 5C', 'New York', 'NY', '10011', 40.7466, -74.0019, 1, 1, 720, 0, 2008, 0, ['Doorman', 'Gym', 'In-unit Laundry', 'Rooftop Deck', 'Pet Friendly'], undefined, 'u_seller3', 'u_agent'],
  ['Hollywood Hills Contemporary', 'House', 'sale', 2850000, '7412 Woodrow Wilson Drive', 'Los Angeles', 'CA', '90046', 34.1135, -118.3627, 4, 4, 3900, 9800, 2018, 2, ['City View', 'Swimming Pool', 'Smart Home', 'Garage', 'Home Office', 'Solar Panels'], undefined, 'u_seller2', 'u_agent3', true],
  ['Silver Lake Craftsman Bungalow', 'House', 'sale', 1295000, '2318 Lake View Avenue', 'Los Angeles', 'CA', '90039', 34.0937, -118.2617, 3, 2, 1780, 5600, 1924, 1, ['Hardwood Floors', 'Fireplace', 'Backyard', 'Garage'], undefined, 'u_seller2', 'u_agent3'],
  ['Santa Monica Beach Apartment', 'Apartment', 'rent', 5400, '1530 Ocean Avenue, Unit 8', 'Los Angeles', 'CA', '90401', 34.0127, -118.4958, 2, 2, 1100, 0, 2012, 1, ['Ocean View', 'Central A/C', 'In-unit Laundry', 'Garage'], undefined, 'u_seller2', 'u_agent3'],
  ['River Oaks Estate', 'House', 'sale', 1890000, '3214 Inwood Drive', 'Houston', 'TX', '77019', 29.7514, -95.4185, 5, 5, 5200, 16000, 2005, 3, ['Swimming Pool', 'Garage', 'Wine Cellar', 'Gym', 'Central A/C', 'Backyard'], undefined, 'u_seller', 'u_agent4'],
  ['The Heights Townhome', 'Townhouse', 'sale', 545000, '1108 Heights Blvd, Unit B', 'Houston', 'TX', '77008', 29.7884, -95.3985, 3, 3, 2100, 1900, 2017, 2, ['Garage', 'Rooftop Deck', 'Central A/C', 'Smart Home'], 120, 'u_seller', 'u_agent4'],
  ['Gold Coast Lakeview Condo', 'Condo', 'sale', 865000, '1300 N Lake Shore Drive, Unit 18A', 'Chicago', 'IL', '60610', 41.9068, -87.6262, 2, 2, 1540, 0, 1999, 1, ['City View', 'Doorman', 'Gym', 'Swimming Pool', 'Garage'], 1150, 'u_seller3', 'u_agent'],
  ['Lincoln Park Greystone', 'House', 'sale', 1650000, '2146 N Fremont Street', 'Chicago', 'IL', '60614', 41.9214, -87.6513, 4, 4, 3600, 3125, 1895, 2, ['Hardwood Floors', 'Fireplace', 'Backyard', 'Garage', 'Wine Cellar'], undefined, 'u_seller3', 'u_agent'],
  ['West Loop Loft Rental', 'Loft', 'rent', 3200, '900 W Randolph Street, Unit 404', 'Chicago', 'IL', '60607', 41.8845, -87.6496, 1, 1, 980, 0, 2006, 0, ['Hardwood Floors', 'City View', 'In-unit Laundry', 'Gym'], undefined, 'u_seller3', 'u_agent'],
  ['Uptown Dallas High-Rise Residence', 'Condo', 'sale', 615000, '2555 N Pearl Street, Unit 1702', 'Dallas', 'TX', '75201', 32.7907, -96.8037, 2, 2, 1450, 0, 2014, 2, ['City View', 'Swimming Pool', 'Gym', 'Doorman', 'EV Charging'], 790, 'u_seller', 'u_agent4'],
  ['Preston Hollow Family Home', 'House', 'sale', 1395000, '6011 Northaven Road', 'Dallas', 'TX', '75230', 32.9001, -96.7891, 5, 4, 4450, 18000, 2009, 3, ['Swimming Pool', 'Garage', 'Backyard', 'Home Office', 'Fireplace'], undefined, 'u_seller', 'u_agent4'],
  ['Pacific Heights Victorian', 'House', 'sale', 4250000, '2418 Pacific Avenue', 'San Francisco', 'CA', '94115', 37.7925, -122.4337, 4, 4, 3800, 3400, 1902, 1, ['City View', 'Fireplace', 'Hardwood Floors', 'Wine Cellar', 'Garage'], undefined, 'u_seller2', 'u_agent3', true],
  ['SoMa Modern Condo', 'Condo', 'sale', 1095000, '301 Main Street, Unit 22F', 'San Francisco', 'CA', '94105', 37.7898, -122.3907, 2, 2, 1180, 0, 2015, 1, ['City View', 'Gym', 'Doorman', 'EV Charging', 'In-unit Laundry'], 1240, 'u_seller2', 'u_agent3'],
  ['Mission District Flat', 'Apartment', 'rent', 4300, '3375 19th Street, Unit 2', 'San Francisco', 'CA', '94110', 37.7600, -122.4170, 2, 1, 950, 0, 1915, 0, ['Hardwood Floors', 'Backyard', 'Pet Friendly'], undefined, 'u_seller2', 'u_agent3'],
  ['Capitol Hill Townhouse', 'Townhouse', 'sale', 935000, '1520 E Republican Street', 'Seattle', 'WA', '98112', 47.6235, -122.3115, 3, 3, 1850, 1600, 2019, 1, ['Rooftop Deck', 'City View', 'Smart Home', 'Solar Panels', 'Garage'], 150, 'u_seller', 'u_agent5'],
  ['Lake Washington Waterfront Home', 'House', 'sale', 3150000, '8840 Lake Washington Blvd NE', 'Seattle', 'WA', '98004', 47.6201, -122.2087, 4, 5, 4600, 15200, 2012, 3, ['Waterfront', 'Garage', 'Home Office', 'Gym', 'Fireplace', 'EV Charging'], undefined, 'u_seller', 'u_agent5', true],
  ['South Lake Union Apartment', 'Apartment', 'rent', 2950, '500 Terry Ave N, Unit 610', 'Seattle', 'WA', '98109', 47.6229, -122.3372, 1, 1, 760, 0, 2018, 0, ['Gym', 'Rooftop Deck', 'In-unit Laundry', 'Pet Friendly', 'EV Charging'], undefined, 'u_seller', 'u_agent5'],
  ['Barton Hills Modern Farmhouse', 'House', 'sale', 1185000, '2207 Barton Hills Drive', 'Austin', 'TX', '78704', 30.2504, -97.7845, 4, 3, 2950, 9500, 2020, 2, ['Swimming Pool', 'Garage', 'Smart Home', 'Backyard', 'Solar Panels', 'Home Office'], undefined, 'u_seller', 'u_agent4', true],
  ['East Austin Contemporary', 'House', 'sale', 685000, '1406 E 12th Street', 'Austin', 'TX', '78702', 30.2747, -97.7271, 3, 2, 1720, 4800, 2021, 1, ['Garage', 'Patio', 'Smart Home', 'Central A/C'], undefined, 'u_seller', 'u_agent4'],
  ['Domain Area Luxury Rental', 'Apartment', 'rent', 2650, '11400 Domain Drive, Unit 335', 'Austin', 'TX', '78758', 30.4021, -97.7253, 2, 2, 1150, 0, 2019, 1, ['Swimming Pool', 'Gym', 'Garage', 'Pet Friendly', 'Central A/C'], undefined, 'u_seller', 'u_agent4'],
  ['Back Bay Brownstone', 'Townhouse', 'sale', 3650000, '184 Commonwealth Avenue', 'Boston', 'MA', '02116', 42.3519, -71.0806, 4, 4, 3400, 2200, 1880, 1, ['Fireplace', 'Hardwood Floors', 'Wine Cellar', 'Patio'], undefined, 'u_seller3', 'u_agent'],
  ['Seaport District Condo', 'Condo', 'sale', 1295000, '22 Liberty Drive, Unit 11C', 'Boston', 'MA', '02210', 42.3505, -71.0446, 2, 2, 1290, 0, 2016, 1, ['Ocean View', 'Gym', 'Doorman', 'Swimming Pool', 'Garage'], 1480, 'u_seller3', 'u_agent'],
  ['La Jolla Ocean-View Retreat', 'House', 'sale', 2675000, '7920 Prospect Place', 'San Diego', 'CA', '92037', 32.8436, -117.2756, 4, 3, 2850, 6500, 2010, 2, ['Ocean View', 'Patio', 'Fireplace', 'Garage', 'Solar Panels'], undefined, 'u_seller2', 'u_agent3'],
  ['North Park Craftsman', 'House', 'sale', 975000, '3841 Kansas Street', 'San Diego', 'CA', '92104', 32.7480, -117.1310, 3, 2, 1560, 5000, 1926, 1, ['Hardwood Floors', 'Backyard', 'Garage', 'Pet Friendly'], undefined, 'u_seller2', 'u_agent3'],
  ['Lake Nona Family Residence', 'House', 'sale', 589000, '9123 Lakeshore Pointe Drive', 'Orlando', 'FL', '32827', 28.3772, -81.2433, 4, 3, 2600, 8200, 2018, 2, ['Swimming Pool', 'Garage', 'Gated Community', 'Smart Home', 'Backyard'], 210, 'u_seller', 'u_agent2'],
  ['Downtown Orlando Apartment', 'Apartment', 'rent', 2150, '155 S Court Avenue, Unit 1810', 'Orlando', 'FL', '32801', 28.5398, -81.3756, 2, 2, 1080, 0, 2017, 1, ['City View', 'Swimming Pool', 'Gym', 'Pet Friendly'], undefined, 'u_seller', 'u_agent2'],
  ['Winter Park Lakefront Home', 'House', 'sale', 1450000, '1290 Via Tuscany', 'Orlando', 'FL', '32789', 28.6000, -81.3392, 4, 4, 3500, 12000, 2006, 2, ['Waterfront', 'Swimming Pool', 'Garage', 'Fireplace', 'Patio'], undefined, 'u_seller', 'u_agent2'],
]

const describe = (r: Row) => {
  const [title, cat, type, , , city, state, , , , beds, baths, sqft, , year, , amen] = r
  const highlights = amen.slice(0, 3).join(', ').toLowerCase()
  return `${title} is a ${beds}-bedroom, ${baths}-bath ${cat.toLowerCase()} offering ${sqft.toLocaleString('en-US')} sq ft of thoughtfully designed living space in ${city}, ${state}. Built in ${year}, the residence features ${highlights}, generous natural light, and refined finishes throughout. ${
    type === 'rent'
      ? 'Available for a 12-month lease; tenant pays electricity and internet. Professionally managed building with responsive maintenance.'
      : 'An excellent opportunity in one of the city\'s most sought-after neighborhoods, close to dining, parks, and major commuter routes.'
  }`
}

export const seedProperties: Property[] = rows.map((r, i) => {
  const [title, category, listingType, price, address, city, state, zip, lat, lng, beds, baths, sqft, lotSqft, yearBuilt, garage, amenities, hoaFee, sellerId, agentId, featured] = r
  return {
    id: `p_${(i + 1).toString().padStart(3, '0')}`,
    title, category, listingType, price, address, city, state, zip, lat, lng, beds, baths, sqft, lotSqft, yearBuilt, garage, amenities, hoaFee,
    description: describe(r),
    propertyTax: listingType === 'rent' ? 0 : Math.round(price * (state === 'TX' ? 0.019 : state === 'IL' ? 0.021 : state === 'CA' ? 0.0115 : state === 'NY' ? 0.0098 : state === 'MA' ? 0.0102 : state === 'WA' ? 0.0094 : 0.0108)),
    images: gallery(i),
    availableFrom: isoDate(addDays((i % 5) * 7)),
    status: i === 30 ? 'Under Review' : i === 28 ? 'Pending' : i === 24 ? 'Rented' : i === 23 ? 'Draft' : 'Active',
    submittedAt: daysAgoIso((i * 3) % 60 + 1),
    sellerId, agentId, featured: !!featured,
    createdAt: daysAgoIso((i * 3) % 60 + 1),
    views: 180 + ((i * 137) % 1900),
  }
})

/* ---------------- LEADS ---------------- */
const lead = (
  id: string, name: string, email: string, phone: string, source: Lead['source'], budget: number, intent: Lead['intent'], city: string,
  timeline: Lead['timeline'], pre: boolean, stage: Lead['stage'], priority: Lead['priority'], score: number, agentId: string, propertyId: string | undefined, days: number, closedValue?: number,
): Lead => ({
  id, name, email, phone, source, budget, intent, preferredCity: city, timeline, preApproved: pre, stage, priority, score, agentId, propertyId,
  notes: [{ id: id + '_n1', text: `Initial inquiry received via ${source.toLowerCase()}. Interested in ${city}.`, at: daysAgoIso(days), by: 'System' }],
  communications: days > 2 ? [{ id: id + '_c1', channel: 'Call', summary: 'Intro call — discussed budget, timeline and must-haves.', at: daysAgoIso(days - 1, 14) }] : [],
  createdAt: daysAgoIso(days), updatedAt: daysAgoIso(Math.max(0, days - 2)), closedValue,
})

export const seedLeads: Lead[] = [
  lead('l_01', 'Emily Carter', 'buyer@estateverse.com', '(305) 555-0142', 'Website', 750000, 'Buy', 'Miami', '1-3 months', true, 'Property Viewing', 'High', 86, 'u_agent', 'p_001', 18),
  lead('l_02', 'Daniel Brooks', 'daniel.b@example.com', '(214) 555-0148', 'Zillow Referral', 650000, 'Buy', 'Dallas', '1-3 months', true, 'Qualified', 'High', 79, 'u_agent', 'p_015', 12),
  lead('l_03', 'Sophia Nguyen', 'sophia.n@example.com', '(619) 555-0163', 'AI Assistant', 1000000, 'Buy', 'San Diego', '3-6 months', false, 'Contacted', 'Medium', 58, 'u_agent', 'p_029', 9),
  lead('l_04', 'Brandon Scott', 'brandon.scott@example.com', '(646) 555-0187', 'Open House', 1600000, 'Buy', 'New York', 'Immediately', true, 'Offer', 'High', 91, 'u_agent', 'p_005', 25),
  lead('l_05', 'Ashley Martinez', 'ashley.m@example.com', '(917) 555-0135', 'Social Media', 5000, 'Rent', 'New York', 'Immediately', false, 'New Lead', 'Medium', 52, 'u_agent', 'p_006', 1),
  lead('l_06', 'Christopher Lane', 'chris.lane@example.com', '(312) 555-0191', 'Referral', 900000, 'Buy', 'Chicago', '1-3 months', true, 'Negotiation', 'High', 88, 'u_agent', 'p_012', 34),
  lead('l_07', 'Megan Foster', 'megan.f@example.com', '(617) 555-0144', 'Website', 1300000, 'Buy', 'Boston', '3-6 months', true, 'Qualified', 'Medium', 71, 'u_agent', 'p_027', 15),
  lead('l_08', 'Tyler Washington', 'tyler.w@example.com', '(773) 555-0176', 'Walk-in', 3300, 'Rent', 'Chicago', 'Immediately', false, 'New Lead', 'Low', 38, 'u_agent', 'p_014', 0),
  lead('l_09', 'Hannah Price', 'hannah.p@example.com', '(718) 555-0152', 'Referral', 2200000, 'Buy', 'New York', '1-3 months', true, 'Closed', 'High', 94, 'u_agent', 'p_004', 60, 2150000),
  lead('l_10', 'Jason Patel', 'jason.p@example.com', '(312) 555-0128', 'Zillow Referral', 1700000, 'Buy', 'Chicago', '6+ months', false, 'Contacted', 'Low', 44, 'u_agent', 'p_013', 6),
  lead('l_11', 'Natalie Cooper', 'natalie.c@example.com', '(617) 555-0193', 'Open House', 3700000, 'Buy', 'Boston', '1-3 months', true, 'Closed', 'High', 92, 'u_agent', 'p_026', 75, 3580000),
  lead('l_12', 'Ryan Mitchell', 'ryan.m@example.com', '(212) 555-0117', 'Website', 1550000, 'Buy', 'New York', '3-6 months', true, 'Property Viewing', 'Medium', 74, 'u_agent', 'p_005', 20),
  lead('l_13', 'Lauren Hughes', 'lauren.h@example.com', '(305) 555-0172', 'Social Media', 700000, 'Buy', 'Miami', '1-3 months', false, 'New Lead', 'Medium', 61, 'u_agent2', 'p_002', 2),
  lead('l_14', 'Ethan Rivera', 'ethan.r@example.com', '(512) 555-0136', 'Website', 1200000, 'Buy', 'Austin', 'Immediately', true, 'Offer', 'High', 87, 'u_agent4', 'p_023', 22),
]

/* ---------------- APPOINTMENTS ---------------- */
export const seedAppointments: Appointment[] = [
  { id: 'a_01', propertyId: 'p_001', buyerId: 'u_buyer', agentId: 'u_agent2', date: isoDate(addDays(2)), time: '10:00', status: 'Confirmed', note: 'Would like to see the pool area and garage.', createdAt: daysAgoIso(3) },
  { id: 'a_02', propertyId: 'p_005', buyerId: 'u_buyer2', agentId: 'u_agent', date: isoDate(addDays(1)), time: '14:00', status: 'Confirmed', createdAt: daysAgoIso(4) },
  { id: 'a_03', propertyId: 'p_012', buyerId: 'u_buyer3', agentId: 'u_agent', date: isoDate(addDays(3)), time: '11:00', status: 'Requested', createdAt: daysAgoIso(1) },
  { id: 'a_04', propertyId: 'p_004', buyerId: 'u_buyer', agentId: 'u_agent', date: isoDate(addDays(5)), time: '16:00', status: 'Requested', note: 'Interested in the home office setup.', createdAt: daysAgoIso(0) },
  { id: 'a_05', propertyId: 'p_027', buyerId: 'u_buyer2', agentId: 'u_agent', date: isoDate(addDays(-4)), time: '13:00', status: 'Completed', createdAt: daysAgoIso(9) },
  { id: 'a_06', propertyId: 'p_023', buyerId: 'u_buyer', agentId: 'u_agent4', date: isoDate(addDays(-2)), time: '09:00', status: 'Cancelled', createdAt: daysAgoIso(7) },
]

/* ---------------- OFFERS ---------------- */
export const seedOffers: Offer[] = [
  {
    id: 'o_01', propertyId: 'p_001', buyerId: 'u_buyer', sellerId: 'u_seller', agentId: 'u_agent2', amount: 695000, counterAmount: 715000,
    message: 'Pre-approved with Chase. Flexible on closing date.', status: 'Countered', createdAt: daysAgoIso(6), updatedAt: daysAgoIso(4),
    history: [
      { id: 'oe1', at: daysAgoIso(6), by: 'Emily Carter', action: 'Submitted', amount: 695000, message: 'Pre-approved with Chase. Flexible on closing date.' },
      { id: 'oe2', at: daysAgoIso(5), by: 'Michael Thompson', action: 'Under Review' },
      { id: 'oe3', at: daysAgoIso(4), by: 'Michael Thompson', action: 'Countered', amount: 715000, message: 'We can meet at $715,000 with a 30-day close.' },
    ],
  },
  {
    id: 'o_02', propertyId: 'p_011', buyerId: 'u_buyer2', sellerId: 'u_seller', agentId: 'u_agent4', amount: 530000, message: 'Cash offer, 21-day close.', status: 'Submitted',
    createdAt: daysAgoIso(1), updatedAt: daysAgoIso(1), history: [{ id: 'oe4', at: daysAgoIso(1), by: 'Daniel Brooks', action: 'Submitted', amount: 530000, message: 'Cash offer, 21-day close.' }],
  },
  {
    id: 'o_03', propertyId: 'p_023', buyerId: 'u_buyer3', sellerId: 'u_seller', agentId: 'u_agent4', amount: 1150000, message: 'Conventional loan with 20% down.', status: 'Under Review',
    createdAt: daysAgoIso(3), updatedAt: daysAgoIso(2),
    history: [
      { id: 'oe5', at: daysAgoIso(3), by: 'Sophia Nguyen', action: 'Submitted', amount: 1150000, message: 'Conventional loan with 20% down.' },
      { id: 'oe6', at: daysAgoIso(2), by: 'Michael Thompson', action: 'Under Review' },
    ],
  },
  {
    id: 'o_04', propertyId: 'p_005', buyerId: 'u_buyer2', sellerId: 'u_seller', agentId: 'u_agent', amount: 1490000, message: 'Includes inspection contingency.', status: 'Rejected',
    createdAt: daysAgoIso(14), updatedAt: daysAgoIso(12),
    history: [
      { id: 'oe7', at: daysAgoIso(14), by: 'Daniel Brooks', action: 'Submitted', amount: 1490000 },
      { id: 'oe8', at: daysAgoIso(12), by: 'Michael Thompson', action: 'Rejected', message: 'Thank you, but the offer is below our minimum.' },
    ],
  },
]

/* ---------------- DOCUMENTS (hashes are real SHA-256 of the textContent; computed at seed time) ---------------- */
export const seedDocTexts: Array<Omit<DocRecord, 'hash' | 'size' | 'simulatedTx' | 'simulatedBlock' | 'history' | 'status' | 'reviewStatus'>> = [
  {
    id: 'd_01', name: 'Purchase_Agreement_1842_Bayshore.txt', category: 'Purchase Agreements', propertyId: 'p_001', ownerId: 'u_seller', visibleTo: ['seller', 'agent', 'admin', 'buyer'],
    mime: 'text/plain', uploadedAt: daysAgoIso(5),
    textContent: `RESIDENTIAL PURCHASE AGREEMENT (DEMO)
Property Address: 1842 Bayshore Drive, Miami, FL 33137
Seller: Michael Thompson
Buyer: Emily Carter
Purchase Price: $715,000
Earnest Money Deposit: $21,450
Closing Date: 01/30/2027
Financing: Conventional loan
Inspection Period: 10 days
Agent: James Rodriguez, EstateVerse Realty`,
  },
  {
    id: 'd_02', name: 'Inspection_Report_River_Oaks.txt', category: 'Inspection Reports', propertyId: 'p_010', ownerId: 'u_seller', visibleTo: ['seller', 'agent', 'admin'],
    mime: 'text/plain', uploadedAt: daysAgoIso(20),
    textContent: `HOME INSPECTION REPORT (DEMO)
Property Address: 3214 Inwood Drive, Houston, TX 77019
Inspector: Lone Star Home Inspections, TREC #11234
Inspection Date: 11/12/2026
Roof: Good condition, approx. 6 years old
HVAC: Two units serviced 2025; functional
Plumbing: Minor leak under guest bath sink
Electrical: Panel up to code
Recommendation: Repair guest bath plumbing before closing`,
  },
  {
    id: 'd_03', name: 'Warranty_Deed_Barton_Hills.txt', category: 'Deeds', propertyId: 'p_023', ownerId: 'u_seller', visibleTo: ['seller', 'agent', 'admin'],
    mime: 'text/plain', uploadedAt: daysAgoIso(40),
    textContent: `GENERAL WARRANTY DEED (DEMO)
Grantor: Michael Thompson
Grantee: Michael Thompson Living Trust
Property Address: 2207 Barton Hills Drive, Austin, TX 78704
County: Travis County, Texas
Parcel ID: 0102030405
Recording Date: 03/14/2021`,
  },
  {
    id: 'd_04', name: 'Property_Tax_Statement_2026.txt', category: 'Tax Documents', propertyId: 'p_011', ownerId: 'u_seller', visibleTo: ['seller', 'admin'],
    mime: 'text/plain', uploadedAt: daysAgoIso(30),
    textContent: `PROPERTY TAX STATEMENT 2026 (DEMO)
Property Address: 1108 Heights Blvd, Unit B, Houston, TX 77008
Owner: Michael Thompson
Assessed Value: $528,000
Annual Tax: $10,355
Due Date: 01/31/2027`,
  },
  {
    id: 'd_05', name: 'Sellers_Disclosure_Lake_Nona.txt', category: 'Disclosures', propertyId: 'p_030', ownerId: 'u_seller', visibleTo: ['seller', 'agent', 'admin', 'buyer'],
    mime: 'text/plain', uploadedAt: daysAgoIso(10),
    textContent: `SELLER'S PROPERTY DISCLOSURE (DEMO)
Property Address: 9123 Lakeshore Pointe Drive, Orlando, FL 32827
Seller: Michael Thompson
Known Defects: None known
Flood Zone: X (minimal risk)
HOA: Lake Nona Pointe HOA, $210/month
Roof Replaced: 2018`,
  },
]

/* ---------------- NOTIFICATIONS ---------------- */
export const seedNotifications: Notification[] = [
  { id: 'n_01', userId: 'u_buyer', kind: 'counter', title: 'Counter-offer received', body: 'Seller countered your offer on 1842 Bayshore Drive at $715,000.', link: '/dashboard/offers', read: false, at: daysAgoIso(4) },
  { id: 'n_02', userId: 'u_buyer', kind: 'appointment', title: 'Viewing confirmed', body: 'Your viewing at Modern Coastal Residence is confirmed.', link: '/dashboard/appointments', read: false, at: daysAgoIso(2) },
  { id: 'n_03', userId: 'u_buyer', kind: 'match', title: '3 new property matches', body: 'New listings in Miami match your saved preferences.', link: '/dashboard/recommended', read: true, at: daysAgoIso(6) },
  { id: 'n_04', userId: 'u_seller', kind: 'offer', title: 'New offer received', body: 'Daniel Brooks offered $530,000 on The Heights Townhome.', link: '/dashboard/offers', read: false, at: daysAgoIso(1) },
  { id: 'n_05', userId: 'u_seller', kind: 'message', title: 'New inquiry', body: 'A buyer asked about HOA fees for Brickell Skyline Condo.', link: '/dashboard/inquiries', read: false, at: daysAgoIso(1) },
  { id: 'n_06', userId: 'u_agent', kind: 'lead', title: 'New lead assigned', body: 'Tyler Washington (Walk-in) is interested in West Loop Loft Rental.', link: '/dashboard/leads', read: false, at: daysAgoIso(0) },
  { id: 'n_07', userId: 'u_agent', kind: 'appointment', title: 'Viewing requested', body: 'Emily Carter requested a viewing at Tribeca Loft.', link: '/dashboard/appointments', read: false, at: daysAgoIso(0) },
  { id: 'n_08', userId: 'u_agent', kind: 'followup', title: 'Follow-up due today', body: 'Call Christopher Lane about Gold Coast counter-offer.', link: '/dashboard/follow-ups', read: true, at: daysAgoIso(1) },
  { id: 'n_09', userId: 'u_admin', kind: 'system', title: 'Listing awaiting approval', body: 'Downtown Orlando Apartment was submitted for review.', link: '/dashboard/approvals', read: false, at: daysAgoIso(1) },
  { id: 'n_10', userId: 'u_admin', kind: 'document', title: 'Document integrity check', body: '5 documents registered with SHA-256 fingerprints.', link: '/dashboard/verification', read: true, at: daysAgoIso(3) },
]

/* ---------------- FOLLOW-UPS ---------------- */
export const seedFollowUps: FollowUp[] = [
  { id: 'f_01', leadId: 'l_06', agentId: 'u_agent', title: 'Call Christopher Lane re: counter-offer', channel: 'Call', dueDate: isoDate(addDays(0)), dueTime: '15:00', done: false, createdBy: 'manual' },
  { id: 'f_02', leadId: 'l_03', agentId: 'u_agent', title: 'Send San Diego listings to Sophia', channel: 'Email', dueDate: isoDate(addDays(1)), dueTime: '10:00', done: false, createdBy: 'manual' },
  { id: 'f_03', leadId: 'l_05', agentId: 'u_agent', title: 'Text Ashley about Chelsea rental availability', channel: 'SMS', dueDate: isoDate(addDays(-1)), dueTime: '11:30', done: false, createdBy: 'Follow-Up Agent' },
  { id: 'f_04', leadId: 'l_09', agentId: 'u_agent', title: 'Closing gift & review request — Hannah Price', channel: 'Email', dueDate: isoDate(addDays(-5)), dueTime: '09:00', done: true, createdBy: 'manual' },
]

/* ---------------- INQUIRIES ---------------- */
export const seedInquiries: Inquiry[] = [
  { id: 'i_01', propertyId: 'p_002', fromName: 'Lauren Hughes', fromEmail: 'lauren.h@example.com', message: 'Hi, what are the monthly HOA fees and are pets allowed?', at: daysAgoIso(1), replied: false },
  { id: 'i_02', propertyId: 'p_001', fromName: 'Emily Carter', fromEmail: 'buyer@estateverse.com', fromUserId: 'u_buyer', message: 'Is the pool heated? Also curious about flood insurance costs.', at: daysAgoIso(8), replied: true },
  { id: 'i_03', propertyId: 'p_023', fromName: 'Sophia Nguyen', fromEmail: 'sophia.n@example.com', fromUserId: 'u_buyer3', message: 'Are the solar panels owned or leased?', at: daysAgoIso(3), replied: false },
  { id: 'i_04', propertyId: 'p_011', fromName: 'Daniel Brooks', fromEmail: 'daniel.b@example.com', fromUserId: 'u_buyer2', message: 'Can we schedule a second showing this weekend?', at: daysAgoIso(2), replied: false },
]

/* ---------------- AUDIT + LOGIN ---------------- */
const log = (i: number, actorId: string, actorName: string, action: string, target: string, category: AuditLog['category'], severity: AuditLog['severity'] = 'info'): AuditLog =>
  ({ id: `log_${i}`, at: daysAgoIso(i % 9, 8 + (i % 10)), actorId, actorName, action, target, category, severity })

export const seedAuditLogs: AuditLog[] = [
  log(1, 'u_seller', 'Michael Thompson', 'Created listing', 'Downtown Orlando Apartment', 'property'),
  log(2, 'u_buyer', 'Emily Carter', 'Submitted offer', '1842 Bayshore Drive — $695,000', 'offer'),
  log(3, 'u_seller', 'Michael Thompson', 'Countered offer', '1842 Bayshore Drive — $715,000', 'offer'),
  log(4, 'u_agent', 'Sarah Mitchell', 'Moved lead to Negotiation', 'Christopher Lane', 'crm'),
  log(5, 'system', 'System', '5 failed login attempts', 'kevin.o@example.com', 'auth', 'warning'),
  log(6, 'u_admin', 'David Reynolds', 'Deactivated user', "Kevin O'Connor", 'admin', 'warning'),
  log(7, 'u_seller', 'Michael Thompson', 'Registered document hash', 'Purchase_Agreement_1842_Bayshore.txt', 'document'),
  log(8, 'u_agent', 'Sarah Mitchell', 'Ran Broker Agent', 'CRM pipeline analysis', 'ai'),
  log(9, 'system', 'System', 'Login from new device', 'agent@estateverse.com · Chrome on macOS', 'auth'),
  log(10, 'u_admin', 'David Reynolds', 'Approved listing', 'Capitol Hill Townhouse', 'admin'),
  log(11, 'system', 'System', 'Document hash mismatch detected', 'Inspection_Report_v2.pdf', 'document', 'critical'),
]

export const seedLogins: LoginEvent[] = [
  { id: 'le1', userId: 'u_buyer', at: daysAgoIso(1, 9), device: 'Chrome 131 · macOS', location: 'Miami, FL', success: true },
  { id: 'le2', userId: 'u_buyer', at: daysAgoIso(4, 20), device: 'Safari · iPhone', location: 'Miami, FL', success: true },
  { id: 'le3', userId: 'u_buyer', at: daysAgoIso(9, 18), device: 'Chrome 131 · macOS', location: 'Atlanta, GA', success: false },
  { id: 'le4', userId: 'u_agent', at: daysAgoIso(0, 8), device: 'Chrome 131 · macOS', location: 'New York, NY', success: true },
  { id: 'le5', userId: 'u_seller', at: daysAgoIso(2, 12), device: 'Edge · Windows 11', location: 'Austin, TX', success: true },
  { id: 'le6', userId: 'u_admin', at: daysAgoIso(0, 7), device: 'Firefox · Ubuntu', location: 'Boston, MA', success: true },
]

export const seedConfig: SystemConfig = {
  allowRegistrations: true, requireListingApproval: true, maintenanceBanner: false, aiAgentsEnabled: true, maxUploadMb: 10, demoLatencyMs: 900,
}

/* ---------------- RENTALS ---------------- */
// Emily Carter (buyer/tenant) currently rents Domain Area Luxury Rental (p_025) from Michael Thompson while she house-hunts.
const monthStart = (offset: number) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + offset); return d }
export const seedLeases: Lease[] = [
  { id: 'ls_01', propertyId: 'p_025', landlordId: 'u_seller', tenantId: 'u_buyer', startDate: isoDate(monthStart(-5)), endDate: isoDate(addDays(-1, monthStart(7))), monthlyRent: 2650, deposit: 2650, dueDay: 1, status: 'Active', createdAt: daysAgoIso(160) },
]
export const seedRentPayments: RentPayment[] = [-5, -4, -3, -2, -1, 0].map((off, i) => {
  const due = monthStart(off)
  const paid = off < 0
  return {
    id: `rp_0${i + 1}`, leaseId: 'ls_01', period: due.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }), amount: 2650, dueDate: isoDate(due),
    paidDate: paid ? isoDate(addDays(off === -2 ? 6 : 0, due)) : undefined, method: paid ? 'ACH transfer' : undefined, status: paid ? 'Paid' : new Date().getDate() > 5 ? 'Late' : 'Due',
  }
})
export const seedMaintenance: MaintenanceRequest[] = [
  {
    id: 'mr_01', leaseId: 'ls_01', propertyId: 'p_025', tenantId: 'u_buyer', landlordId: 'u_seller', title: 'Kitchen sink draining slowly', category: 'Plumbing', priority: 'Medium',
    description: 'The kitchen sink takes several minutes to drain after running the dishwasher.', status: 'In Progress', createdAt: daysAgoIso(4),
    updates: [
      { id: 'mu_1', at: daysAgoIso(4), by: 'Emily Carter', status: 'Open', note: 'Request submitted.' },
      { id: 'mu_2', at: daysAgoIso(3), by: 'Michael Thompson', status: 'In Progress', note: 'Plumber scheduled for Friday morning.' },
    ],
  },
  {
    id: 'mr_02', leaseId: 'ls_01', propertyId: 'p_025', tenantId: 'u_buyer', landlordId: 'u_seller', title: 'Replace HVAC air filter', category: 'HVAC', priority: 'Low',
    description: 'Filter indicator light is on.', status: 'Resolved', createdAt: daysAgoIso(40),
    updates: [
      { id: 'mu_3', at: daysAgoIso(40), by: 'Emily Carter', status: 'Open', note: 'Request submitted.' },
      { id: 'mu_4', at: daysAgoIso(38), by: 'Michael Thompson', status: 'Resolved', note: 'Filter replaced.' },
    ],
  },
]
export const seedApplications: RentalApplication[] = [
  { id: 'ra_01', propertyId: 'p_022', applicantId: 'u_buyer3', landlordId: 'u_seller', monthlyIncome: 9800, moveInDate: isoDate(addDays(30)), occupants: 1, hasPets: false, employer: 'Qualcomm', message: 'Relocating for work; excellent rental history.', status: 'Submitted', createdAt: daysAgoIso(2) },
]

/* ---------------- OPEN HOUSES ---------------- */
export const seedOpenHouses: OpenHouse[] = [
  { id: 'oh_01', propertyId: 'p_001', hostId: 'u_agent2', date: isoDate(addDays(3)), start: '13:00', end: '16:00', capacity: 25, attendees: ['u_buyer2'], notes: 'Pool area and guest suite open for viewing.', cancelled: false, createdAt: daysAgoIso(5) },
  { id: 'oh_02', propertyId: 'p_013', hostId: 'u_agent', date: isoDate(addDays(6)), start: '11:00', end: '14:00', capacity: 15, attendees: [], notes: 'Light refreshments served.', cancelled: false, createdAt: daysAgoIso(2) },
  { id: 'oh_03', propertyId: 'p_023', hostId: 'u_seller', date: isoDate(addDays(9)), start: '10:00', end: '12:00', capacity: 20, attendees: ['u_buyer3'], notes: '', cancelled: false, createdAt: daysAgoIso(1) },
]

/* ---------------- MESSAGES ---------------- */
export const seedThreads: Thread[] = [
  { id: 't_01', propertyId: 'p_001', participantIds: ['u_buyer', 'u_agent2'], subject: 'Modern Coastal Residence with Pool', createdAt: daysAgoIso(8), updatedAt: daysAgoIso(7) },
  { id: 't_02', propertyId: 'p_025', participantIds: ['u_buyer', 'u_seller'], subject: 'Lease renewal question', createdAt: daysAgoIso(3), updatedAt: daysAgoIso(2) },
]
export const seedMessages: Message[] = [
  { id: 'm_01', threadId: 't_01', fromId: 'u_buyer', text: 'Is the pool heated? Also curious about flood insurance costs.', at: daysAgoIso(8), readBy: ['u_buyer', 'u_agent2'] },
  { id: 'm_02', threadId: 't_01', fromId: 'u_agent2', text: 'Yes, it has a gas heater. Flood insurance for this zone is typically around $1,800/yr; I can connect you with a broker.', at: daysAgoIso(7), readBy: ['u_buyer', 'u_agent2'] },
  { id: 'm_03', threadId: 't_02', fromId: 'u_buyer', text: 'Hi Michael, would a 6-month renewal be possible if we haven\'t closed on a home by then?', at: daysAgoIso(3), readBy: ['u_buyer'] },
  { id: 'm_04', threadId: 't_02', fromId: 'u_seller', text: 'That should be fine. I\'ll send renewal terms next month.', at: daysAgoIso(2), readBy: ['u_seller'] },
]

export const seedSavedSearches: SavedSearch[] = [
  { id: 'ss_01', userId: 'u_buyer', name: 'Miami houses under $800K with pool', params: { city: 'Miami', listingType: 'sale', category: 'House', max: '800000', amenities: 'Swimming Pool' }, createdAt: daysAgoIso(10), alerts: true },
]
