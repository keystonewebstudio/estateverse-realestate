# EstateVerse

### AI-Powered Intelligent Real Estate Brokerage and Property Management Platform

Frontend demonstration for the EstateVerse Final Year Project. This is a US real estate platform that **starts empty** (administrator only) so every account and listing is created live, in the same order as a real US transaction. It has four user roles (Buyer/Tenant, Seller/Landlord, Agent/Broker, Administrator), eight specialised AI agents, a CRM, offers and negotiations, appointments, rental management, open houses, messaging, document management with SHA-256 integrity checks, finance calculators, and CSV/PDF reporting.

> **Frontend-only.** No backend, database or paid API is required. All data lives in the browser's `localStorage`. AI, ML and blockchain components are deterministic local simulations and are labelled as such throughout the UI.

See **AUDIT.md** for the audit checklist and **PRESENTATION-GUIDE.md** (Roman Urdu) for a step-by-step FYP demo script.

---

## 1. Quick start

Requirements: **Node.js 20.19+ or 22.12+** and npm.

```bash
cd estateverse          # the folder that contains package.json (not src/)
npm install
npm run dev
```

Open **http://localhost:5173**.

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite dev server with hot reload |
| `npm run typecheck` | TypeScript check (`tsc -b`) |
| `npm test` | Run the Vitest unit and workflow test suite |
| `npm run build` | Type-check and build the production bundle to `dist/` |
| `npm run preview` | Serve the production build locally (http://localhost:4173) |
| `npm run test:e2e` | Browser walkthrough (needs `npm run preview` running, Python and `pip install playwright`) |

Property photos load from Unsplash's CDN and map tiles from OpenStreetMap, so an internet connection makes the demo look its best. Offline, every image falls back automatically to a generated architectural illustration.

### Windows desktop app (.exe)
`EstateVerse-2.0.0-Portable.exe` is a self-contained Windows 10/11 (64-bit) build made with Electron. Double-click it to run; no installation, Node.js or internet is required (photos and maps still need internet). Data is saved in `%APPDATA%\EstateVerse`, so it persists between launches.

- **Windows SmartScreen** may warn that the app is from an unknown publisher because it isn't code-signed. Choose **More info → Run anyway**.
- The first launch takes a few seconds while the portable file unpacks.
- To rebuild: `npm run dist:win` (output in `release/`). To run the desktop shell from source: `npm run desktop`.

### Troubleshooting `npm install`
- **`ECONNRESET` / network errors:** run `npm install` again. If it keeps failing, run `npm cache clean --force`, check `npm config get registry` shows `https://registry.npmjs.org/`, remove any stale proxy (`npm config delete proxy` and `npm config delete https-proxy`), or switch networks (campus Wi-Fi often blocks npm; a mobile hotspot usually works).
- **`'vite' is not recognized`:** `npm install` didn't finish. Re-run it until it ends with `added … packages`.
- **PowerShell "running scripts is disabled":** run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or use Command Prompt.

### Deploying
This is a single-page app. Static hosts need an SPA fallback that rewrites unknown paths to `/index.html` so deep links such as `/dashboard/leads` work on refresh.

---

## 2. Fresh start and the only built-in account

The app ships with **no demo data**: no buyers, sellers, agents or listings. The only account is the administrator:

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@estateverse.com` | `Admin@1234` (stored only as a PBKDF2 hash) |

Everyone else registers through **Register** (with a simulated email code). **Erase data** (header, admin only) or *Admin → System Configuration → Erase everything* returns to this fresh state.

### The sequence (as in the US)
1. **Agent/Broker** registers with a **license number and state** → cannot sign in until the **admin verifies the license** (*Agent Management*).
2. **Seller/Landlord** registers → *Add Property* → may request an agent (only a request) → homes built **before 1978** require the federal **lead-based paint disclosure** → *Submit for review*.
3. **Admin** assigns an agent and approves the listing (*Listing Approvals*); only that agent gets access → it appears in the marketplace.
4. **Buyer/Tenant** registers → searches → before the first viewing or offer signs a **written buyer agreement** with the agent (required since the NAR settlement, August 17, 2024) → requests a viewing → the agent confirms it.
5. Buyer submits an **offer with terms**: price, earnest money, financing (Conventional/FHA/VA/Cash), down payment, inspection/appraisal/financing contingencies, closing date, lead-paint acknowledgment.
6. Seller accepts, rejects or counters → when accepted the home becomes **Pending** and a deal opens under **Closings**.
7. The listing agent completes the escrow steps in order: earnest money → inspection → appraisal → loan approval → title → final walk-through → closing. Then the home is **Sold** and the agent's deal count and CRM lead update. A failed contingency cancels the deal, refunds earnest money and relists the home.
8. Rentals: tenant applies → landlord or the assigned agent approves → lease and rent ledger → maintenance requests.

*Optional:* to have 18 ready-made listings (14 for sale, 4 for rent, across 12 US cities) for the presentation, the admin can use *System Configuration → Starter listings* after creating one seller and verifying one agent. They are assigned to that seller and agent.

---

## 3. Tech stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · Framer Motion · React Router · Zustand (centralised store with `persist` → localStorage) · shadcn/ui-style components on Radix UI + `class-variance-authority` · Lucide React · Recharts · React Hook Form + Zod · Leaflet / React-Leaflet with OpenStreetMap · Sonner toasts · Web Crypto API · Vitest + jsdom · Playwright (E2E script).

## 4. Project structure

```
src/
├── App.tsx                     # Routes (lazy-loaded), route guards, theme, toasts
├── index.css                   # Design tokens (navy / gold / teal), light & dark themes
├── types/                      # Shared TypeScript domain types
├── data/                       # initial.ts (admin-only fresh install, 18 optional starter listings), seed.ts (test fixture), images
├── store/useStore.ts           # Centralised store: every action checks permissions, persists, notifies and audits; useScoped.ts gives pages only the records the user may see
├── config/
│   ├── nav.ts                  # Role-based sidebar navigation
│   ├── notifications.ts        # Notification map: each event, who receives it, why, and the page it opens
│   └── access.ts               # Single route-permission map (roles + broker-only routes)
├── lib/
│   ├── scope.ts                # Read-side access: what each user may see, look up and message
│   ├── permissions.ts          # Listing / offer / CRM / appointment transition rules, document validation
│   ├── crypto.ts               # SHA-256 + PBKDF2 password hashing (Web Crypto); simulated ledger IDs
│   ├── calculators.ts          # Mortgage, affordability (28/36) and investment formulas
│   ├── export.ts               # RFC-4180 CSV and a dependency-free PDF 1.4 writer
│   ├── utils.ts                # USD, MM/DD/YYYY, 12-hour time, US phone formatting, US states
│   └── ai/                     # Local AI: nlu.ts (typos, synonyms, Roman Urdu), knowledge.ts (US real-estate KB),
│                               # assistant.ts (intent router), search, valuation, recommend, documents, vision
├── components/                 # UI kit, layouts, property cards/marketplace/map/dialogs, price history & open-house widgets
└── pages/
    ├── public/                 # Home, property details, compare, sell, agents, about, contact, calculators, 404
    ├── auth/                   # Login, register + OTP (agents add license), forgot/reset password
    ├── dashboard/              # Overviews, buyer, seller, agent CRM, admin, documents, transactions, Closings.tsx (escrow tracker + buyer agreements),
    │                           # Rentals.tsx (leases, rent, maintenance, applications),
    │                           # Modules.tsx (open houses, messages, saved searches, clients, broker team, announcements)
    └── ai/                     # Agents Center (8 agents), assistant, AI search, valuation, vision
tests/
├── unit/                       # Vitest: lib + end-to-end workflow tests against the real store
├── e2e-walkthrough.py          # Playwright browser walkthrough of every role and workflow
└── fixtures/                   # Sample images and documents used by the tests
```

---

## 5. Features by role

**Public:** homepage, open houses page, Buy/Rent/All marketplaces (filters, sorting, grid/list/map, suggestions, chips, pagination), property details (gallery and lightbox, specs, HOA, tax, monthly cost, price history, open houses, map, related homes), compare, agents directory, Sell page, AI Assistant, home-finance calculators, About, Contact, 404.

**Authentication:** registration with validation and duplicate-email prevention, simulated email OTP, login, logout, forgot → OTP → reset password, profile and avatar, password change (requires the current password), login history, 8-hour sliding sessions, cross-tab sign-out sync, inactive accounts blocked, role-checked post-login redirect.

**Buyer / Tenant:** buyer agreements, closing tracker, overview, discover, recommendations, saved properties, saved searches and search history (with new-match alerts), recently viewed, compare, viewing requests, offers (accept/decline counters, withdraw), messages, documents, rental applications, **My Rental** (lease, rent ledger, maintenance requests), open-house registration, notifications, profile.

**Seller / Landlord:** overview and analytics; listings with draft → submit for review → approved/rejected → resubmit; edit (price changes logged and alerts sent); delete; inquiries; interested buyers; offers and counter-offers; appointments; open houses; **Rentals** (leases, tenant links, rent ledger, maintenance, applications); documents; verification records.

**Agent / Broker:** license verification on sign-up; buyer agreements; closing (escrow) tracker; CRM leads (create, edit, delete, search, filter, score, notes, communication log); Kanban pipeline enforcing New Lead → Contacted → Qualified → Property Viewing → Offer → Negotiation → Closed; follow-up tasks (auto-created for new leads); clients (buyers and sellers); appointments (confirm, decline, reschedule, complete); calendar; offers and negotiations; open houses; analytics; **broker-only** team page (reassignment within the team only if the admin grants team access); rentals assigned to them. An agent sees and works on assigned properties only.

**Administrator:** agent assignment per property or per seller, with history; agent license verification queue (approve / reject with reason); user management (search, filter, activate/deactivate, **change role**, **broker flag**); agent/seller/buyer views; property management; listing approvals; **document review queue**; document verification; rentals oversight; security monitoring; activity logs (CSV); reports with **filtered CSV and PDF export**; platform announcements; AI service monitoring; system configuration; reset.

Every mutating action is permission-checked in the store (not just hidden in the UI), persisted, and recorded in the audit log, and it notifies the affected users.

---

## 6. What's real browser-side functionality

- **SHA-256 document hashing** with `crypto.subtle.digest`; verification recomputes and compares, so altered content shows **Changed**.
- **Password hashing**: PBKDF2-SHA-256, 100,000 iterations, per-user salt. Plaintext passwords are never stored.
- **Image analysis**: resolution, brightness, contrast and sharpness computed from pixels; perceptual-hash duplicate detection.
- **Persistence** in `localStorage` (key `estateverse-v3`), synced across tabs, with a safe reset option.
- **Workflow state machines** for listings, offers, CRM stages, appointments, documents, leases and maintenance.
- **Calculators**: standard amortisation, 28/36 affordability rule, NOI / cap rate / cash-on-cash.
- **Exports**: RFC-4180 CSV and valid PDF files generated in the browser from exactly the filtered rows.

## 7. What's simulated (and labelled in the UI)

| Feature | How it works |
|---|---|
| 8 AI agents | Deterministic rules and templates. They really change app data (score leads, book viewings, create follow-ups) without creating duplicates on re-runs. No LLM or external AI is called. |
| AI assistant, NL search | Local language understanding (typo correction, synonyms, common Roman-Urdu words), a ~50-topic US real-estate knowledge base, live app data (your offers, viewings, closings, leads), mortgage/affordability/valuation formulas, and follow-up references ("the first one", "compare these"). Each answer shows which of the 8 agents handled it. No LLM is called, so it answers real-estate and app questions, not general chat. |
| Valuation | Transparent formula: metro $/sq ft × type, age, layout and amenity factors. **Illustrative only; not an appraisal or an ML model.** |
| Recommendations | Weighted similarity over budget, location, type, rooms, amenities and saved homes. No protected characteristics or proxies are used. |
| Room classification | Colour-feature and filename heuristic. **No trained deep-learning model is loaded.** |
| Blockchain ledger | Display-only transaction ID and block number derived from the hash. **No blockchain network; localStorage is not a blockchain.** |
| Email / OTP / home-page newsletter | Codes appear in an on-screen "simulated inbox"; nothing is sent. |
| Rent payments | Recorded in the ledger only; no payment processing. |
| Authentication | Hashed, but still client-side. **Not production-secure**: anyone with browser access can edit localStorage. A real deployment needs server-side auth. |

Document integrity verification shows a file is unchanged since registration. It does **not** establish legal ownership or the document's original legal authenticity. Calculator and valuation outputs are estimates, not financial advice.

---

## 8. Testing results

| Check | Result |
|---|---|
| `npm run typecheck` | **0 TypeScript errors** |
| `npm test` (Vitest) | **88 / 88 passed**: agent assignment and isolation, every notification event, rental and open-house lifecycles, auth, RBAC, state machines, buyer agreements, offer-terms validation, closing tracker (success and failed contingency), agent license verification, lead-paint rules, starter import, erase-to-fresh-install, the full from-zero sequence, assistant understanding (typos, Roman Urdu, follow-ups, calculations, empty data), calculators, CSV/PDF, crypto |
| `npm run build` | **Success** |
| `npm run test:e2e` (Playwright + Chrome) | **81 / 81 passed, 0 console or runtime errors** |
| `npm run test:e2e:access` (Playwright + Chrome) | **92 / 92 passed, 0 console or runtime errors** |

The browser walkthrough starts from an empty install and plays every role through the real UI: admin login; agent registration with license and OTP; sign-in blocked until verification; seller told that no verified agent exists yet; admin license approval; pre-1978 listing blocked without lead-paint disclosure; listing approval → marketplace; buyer registration; viewing blocked until the buyer agreement is signed; viewing; offer blocked until lead paint is acknowledged; offer with terms; agent confirms the viewing and gets the lead automatically; seller counter; buyer accepts; 7 escrow steps → Sold; document hashing and integrity check; starter-listing import; eight assistant questions (typos, Roman Urdu, personal data, calculations, fallback); all 8 AI agents; RBAC; persistence; mobile layout. The 8 agents were also checked on an empty install: each one runs, or explains what data it needs, instead of failing.

## 9. Known limitations

- Frontend-only: data is per-browser, and clearing site data or switching browser starts fresh. Data from earlier versions is discarded automatically (storage version 3).
- `localStorage` is about 5 MB, so listing photos are compressed (max 8 per listing) and file previews are stored only for documents ≤ 1.5 MB. Larger files are still hashed and registered, and the app warns if storage is full.
- AI, ML, vision, blockchain, email and payments are simulated as described above.
- The E2E script requires Python, Playwright and Chrome. It isn't part of `npm test`.
- The optional starter listings are fictional. Home-page statistics are computed from the data you enter.
- The buyer agreement, offer terms and closing steps model US practice for the demo; they are not legal documents and no money moves.
