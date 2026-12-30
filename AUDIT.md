# EstateVerse — Audit Checklist

Audit of the existing EstateVerse frontend (React 19 + TypeScript + Vite + Zustand/localStorage), performed before repairs.
Severity: **C** critical · **H** high · **M** medium · **L** low. Status is updated after repair and re-test.

## Authentication & sessions
| # | Sev | Issue (root cause) | Status |
|---|---|---|---|
| A1 | C | Passwords stored and compared in **plain text** in `users[].password` (seed, register, reset, profile change). | Fixed: PBKDF2-SHA-256 (100k iterations, per-user salt) via Web Crypto; plaintext never stored |
| A2 | H | No session lifetime; a session never expires and is never re-validated. | Fixed: 8-hour sliding session, validated on every dashboard render |
| A3 | H | A user deactivated by an admin (or deleted by reset) **stays signed in**. | Fixed: session guard signs out inactive/missing users |
| A4 | M | Tabs don't sync: logging out in one tab leaves others signed in, and stale tabs overwrite newer data. | Fixed: `storage` event re-hydrates every tab |
| A5 | M | Post-login redirect honours any `from` path, even pages the role can't open. | Fixed: redirect only to routes the role can access |
| A6 | L | Role label "Seller" should read "Seller / Landlord". | Fixed |

## Authorisation (RBAC)
| # | Sev | Issue | Status |
|---|---|---|---|
| R1 | C | Seller's status dropdown offers **Active**, which **bypasses admin approval**. | Fixed: role-aware listing transition table enforced in the store |
| R2 | C | Store actions have **no permission checks**; only hidden buttons protect update, delete, offer decisions, appointment confirmation, lead moves and admin actions. | Fixed: central `permissions.ts`, checked in every mutating action |
| R3 | H | Property details page shows **Draft / Under Review / Rejected** listings to anyone with the URL. | Fixed: non-public listings are visible only to the owner, assigned agent or admin |
| R4 | H | Every buyer can see **all** buyer-visible documents, including other buyers' purchase agreements. | Fixed: buyers see only their own documents or those tied to their own offers or viewings |
| R5 | M | Broker and agent permissions are identical; no team concept. | Fixed: broker flag, team scope and lead/property reassignment for brokers only |
| R6 | M | Route permissions are duplicated across `App.tsx` and the nav config. | Fixed: single `config/access.ts` route-permission map |

## Workflow integrity
| # | Sev | Issue | Status |
|---|---|---|---|
| W1 | H | Listing has no **Save as draft vs Submit for review** step; a rejected listing can't be resubmitted. | Fixed |
| W2 | H | Offers: duplicate open offers allowed; offers allowed on Pending/Sold listings; accepting one offer leaves the others open; transitions are not validated. | Fixed: transition table, one open offer per buyer, competing offers auto-closed |
| W3 | H | CRM leads can jump from any stage to any other (e.g. New Lead → Closed). | Fixed: forward one stage at a time, back any number of stages, Closed is terminal unless reopened |
| W4 | M | Agents can't **decline** a viewing request; past/Sunday slots aren't blocked server-side. | Fixed: `Declined` status and date validation in the store |
| W5 | M | New leads don't create a follow-up task automatically. | Fixed: 24-hour first-contact task |
| W6 | M | Documents: no file-type validation and no **admin review** step separate from the hash check. | Fixed: type and size validation, review status, admin approval, owner notified |
| W7 | M | Price edits aren't tracked and don't alert interested buyers. | Fixed: price history, "Price reduced" badge, alerts to savers and open offers |
| W8 | M | AI agents create **duplicate records** when re-run (appointments, follow-ups, notifications). | Fixed: idempotent upserts and duplicate checks |
| W9 | L | Reports export ignores filters; there's no PDF export. | Fixed: filtered dataset, CSV + PDF |

## Missing modules required by the specification
| # | Sev | Module | Status |
|---|---|---|---|
| M1 | H | Rental management: leases, rent ledger, maintenance requests (landlord + tenant views) | Added |
| M2 | H | Rental applications (tenant applies → landlord approves → lease created) | Added |
| M3 | M | Open houses (create, validate, register, attendee count) | Added |
| M4 | M | Messages (threads between buyers, agents and sellers; inquiry replies) | Added |
| M5 | M | Saved searches and search history | Added |
| M6 | M | Mortgage, affordability and investment calculators | Added |
| M7 | M | Admin role management, broker management, platform announcements, document review | Added |
| M8 | L | Agent client records (buyers and sellers) | Added |

## Technical
| # | Sev | Issue | Status |
|---|---|---|---|
| T1 | M | No unit test suite; only an E2E script. | Fixed: Vitest suite added and executed |
| T2 | L | Persisted state has no version or migration. | Fixed: versioned storage key (now `estateverse-v3`); older data is discarded |
| T3 | L | Production hosting needs an SPA fallback for deep links. | Documented |
| T4 | H | `ListingForm` declared a React hook **after** an early return (hooks-order violation), which can crash the edit-listing page when a listing is missing or not permitted. | Fixed: hook moved above the early returns |
| T5 | M | A full localStorage quota (large listing photos) made the persist write **throw**, so the triggering action failed with no explanation. | Fixed: quota-safe storage wrapper keeps the app running and warns the user that the change won't survive a reload; legacy v1 data is removed to free space |
| T6 | L | Two E2E assertions were wrong: the CSV check read the file in text mode (which turns CRLF into LF), and the "Approve" locator also matched the "Approved (n)" tab. | Fixed in `tests/e2e-walkthrough.py`; the app behaviour was correct |

## Round 2: clean start, US transaction sequence, assistant understanding
| # | Sev | Issue | Status |
|---|---|---|---|
| U1 | H | The app opened full of fictional buyers, sellers, agents and offers, so the owner could not demonstrate the workflow from zero. | Fixed: fresh install contains only the administrator; *Erase data* returns to that state; 18 starter listings are an optional admin import |
| U2 | H | Agents could self-register and work immediately; no license check. | Fixed: license number and state required; account is pending until the admin approves or rejects (with reason) |
| U3 | H | Buyers could tour and make offers with no written buyer agreement (required for MLS agents since Aug 17, 2024). | Fixed: non-exclusive 90-day agreement with typed signature, fee %, end/expiry; enforced in the store |
| U4 | H | Offers were a price and a message only. | Fixed: earnest money, financing, down payment, contingencies, contingency period, closing date; validated (EMD 0.5–10%, FHA ≥3.5% / Conventional ≥3% down, no financing contingency on cash, closing 7/21–120 days) |
| U5 | H | Accepting an offer ended the process; nothing between "Pending" and "Sold". | Fixed: Closings tracker (earnest → inspection → appraisal → loan → title → walk-through → closing), in order, by listing agent/admin; failed contingency cancels, refunds earnest money and relists |
| U6 | M | No lead-based paint disclosure for pre-1978 homes (EPA/HUD). | Fixed: required on listing, shown on the property page, acknowledged in the offer |
| U7 | H | The assistant misunderstood ordinary questions and fell back to a fixed list of 4–5 things it could do. | Fixed: new NLU (typos, synonyms, Roman Urdu), ~50-topic US knowledge base, role-aware answers from live data, calculators, follow-up references, honest fallback with suggestions; 40+ question probe reviewed by hand |
| U8 | M | On an empty install, 5 of the 8 AI agents failed with "Invalid input". | Fixed: each agent states what data it needs (leads, listings, buyers) and links to where to create it; the Document Agent defaults to pasted text |
| U9 | L | Dashboard charts used fabricated baseline numbers. | Fixed: analytics, reports, security and AI-monitoring charts are computed from real records |
| U10 | L | Lease fields (tenant, rent, security deposit) were extracted as buyer / earnest money. | Fixed: lease-aware extraction patterns |

## Final verification (round 2, executed)
| Check | Result |
|---|---|
| `tsc -b` | 0 errors |
| `npm test` (Vitest, 43 tests, incl. the full from-zero sequence and assistant intents) | 43 passed, 0 failed |
| `npm run build` | Success |
| `tests/e2e-walkthrough.py` (Playwright + Chrome, from an empty install through every role) | 79 passed, 0 failed, 0 console/runtime errors |
| 8 AI agents on an empty install (separate browser script) | 3 run, 5 show a clear prerequisite message; 0 errors |

## Remaining limitations (not fixable in a frontend-only build)
- Authentication is hashed but client-side; it is not production-secure without a backend.
- AI agents, valuation, room classification, blockchain ledger, email/OTP and rent payments are simulated (labelled in the UI).
- Data is per-browser `localStorage` (≈5 MB); IndexedDB is not used.


---

# Round 3: agent assignment, isolation, notifications, rentals, open houses (27 December 2026)

**Architecture note.** This project has no server or database: all data is in the browser's localStorage, and `src/store/useStore.ts` plays the part of the backend. Every rule below is enforced inside the store actions (write side) and in `src/lib/scope.ts` (read side), not only by hiding buttons. A technical user can still open the browser's developer tools and read or edit localStorage. Only a real server can prevent that.

## Issues found and fixed
| # | Sev | Issue | Fix |
|---|---|---|---|
| V1 | C | After reassignment the previous agent could still decide offers and manage viewings, open houses and deals | Access follows the property's current agent; all open work moves |
| V2 | C | Sellers chose the agent themselves; an agent could give a listing to another agent | Seller can only request; only the admin assigns |
| V3 | C | Any signed-in user could erase the whole platform by calling the store action | Admin only |
| V4 | C | "Forgot password" shows the code on screen, so anyone at the browser could take over the admin account | Not available for admin accounts |
| V5 | H | `/dashboard/leads/<id>` opened any agent's lead | Not found unless it is yours |
| V6 | H | The Document Agent listed every user's text documents | Only documents you may see |
| V7 | H | New-message, booking and recommendation pickers listed every buyer/seller on the platform | Only people you work with |
| V8 | H | Purchase agreements and other buyers' files were visible to any buyer with a viewing | Buyer-specific |
| V9 | H | An expired or deactivated session could keep acting for up to a minute | Checked on every action |
| V10 | H | The store accepted listings with negative prices, empty titles, unsafe links | Full validation in the store |
| V11 | H | Email verification and reset codes were checked only in the page | Checked in the store; 10-minute expiry, 5 attempts |
| V12 | M | Unlimited password guessing | Pause after 5 failures in 10 minutes |
| V13 | M | Unverified agents appeared in the public directory with contact details | Verified agents only |
| V14 | M | Seller names were public and labelled "Verified owner" although nothing was verified | Private; label removed |
| V15 | M | Managing brokers had automatic access to the whole team's properties | Off by default; admin grants per broker |
| N1 | H | One inquiry sent the agent two alerts; one accepted offer sent buyer and agent two each; every chat message sent a new one | One per person per event; chat alerts merge |
| N2 | M | Users were notified of their own actions | Never |
| N3 | M | Missing alerts: previous agent, owner on confirmed viewing, agent on withdrawn/declined offers and applications, agent on maintenance, buyers when a listing is removed | Added |
| N4 | M | Admin was alerted to every registration | Only agent licenses, after email confirmation |
| R1 | H | Agents had no rental page and could not work on assigned rentals | Rentals page for assigned agents |
| R2 | H | No rental-specific fields | Deposit, lease term, pets, furnished, utilities; used in applications and leases |
| R3 | H | When a lease expired the home stayed "Rented" forever | Returns to Draft; people told |
| R4 | M | First month's rent could be "Late" on the day a lease started | Due date never before the start |
| R5 | M | A lease could be created on an unapproved listing, which then became public | Must be live |
| O1 | H | Open houses could not be rescheduled; admin could not schedule; owner/agent could not cancel each other's event | Added |
| O2 | M | Capacity accepted invalid numbers; finished events could still be booked the same day | Validated |
| O3 | M | No attendance record | Host marks who came |
| D1 | H | Unpublishing or deleting a listing left its offers, viewings, applications and open houses open | Closed, each buyer told once |
| D2 | H | Admin could set Sold/Rented by hand with no deal or lease | Only from deals and leases |
| D3 | M | Agent dashboard "New leads trend" used invented numbers | Real counts |
| D4 | M | The public contact form discarded messages | Saved; admin inbox |
| D5 | M | Saved searches ignored bathrooms, size, ZIP, garage and year | Included |
| D6 | M | A user who left before entering the email code could never finish | Sign-in resumes it |
| D7 | L | "Test altered copy" flagged the real document and alarmed the admin | Demonstration only |
| D8 | L | Phone number on inquiries and video tour link were collected but never shown; dates used UTC in Appointments | Fixed |

## Notification map
The code source is `src/config/notifications.ts`. The person who acted is never notified.

| Event | Who receives it | Why |
|---|---|---|
| `agent.license_pending` | Administrators | Must verify the license before the agent can work |
| `agent.approved` | The agent | Can start working |
| `user.role_changed` | The affected user | Their pages and permissions changed |
| `support.request` | Administrators | Someone used the public contact form and needs an answer |
| `platform.announcement` | The audience the admin chose (not the sender) | Admin announcement |
| `assignment.new_agent` | Newly assigned agent | Is now responsible for the property |
| `assignment.previous_agent` | Previous agent | No longer responsible; access was removed |
| `assignment.seller` | Property owner | Needs to know who represents the property |
| `assignment.buyer` | Buyers with an open viewing, offer, deal, application or lease on it | Their contact person changed |
| `assignment.admin` | Administrators, only when a broker reassigned | Admins control assignments |
| `listing.submitted` | Administrators | Must assign an agent and approve |
| `listing.approved` | Owner; assigned agent | The property is live |
| `listing.rejected` | Owner | Must fix and resubmit |
| `listing.status` | Owner or assigned agent (whoever did not make the change) | Someone else changed their listing |
| `listing.price` | Buyers who saved it or have an open offer; owner or agent if the other one changed it | The price affects their decision |
| `listing.unavailable` | Buyers whose viewing, offer, application or open house was closed by it | Their request can no longer go ahead |
| `listing.match` | Buyers with a matching saved search (alerts on) or preferences | They asked for alerts |
| `recommendation.shared` | The buyer it was made for | Their agent prepared recommendations |
| `inquiry.new` | Assigned agent and owner | Either can answer it |
| `message.new` | The other person in the conversation | They received a message |
| `lead.new` | The agent who received the lead (not if they added it) | Must make first contact |
| `lead.assigned` | The agent the lead was moved to | Is now responsible |
| `agreement.signed` | The agent in the agreement | A buyer is now represented by them |
| `agreement.ended` | The other party | Representation ended |
| `viewing.requested` | Assigned agent | Must confirm or decline |
| `viewing.booked` | The buyer, only when someone booked for them | A visit was booked in their name |
| `viewing.confirmed` | Buyer and owner | The visit is on: one attends, the other prepares the home |
| `viewing.declined` | Buyer | Needs another time |
| `viewing.changed` | The other participants (the owner only if the visit had been confirmed) | Cancelled or moved |
| `offer.new` | Owner and assigned agent | Must respond |
| `offer.reviewing` | The buyer | Progress on their offer |
| `offer.countered` | The buyer; owner or agent if the other one countered | The buyer must respond |
| `offer.declined` | The other parties to that offer | The offer is closed |
| `offer.outbid` | Buyers whose offer lost | Another offer was accepted |
| `offer.withdrawn` | Owner and assigned agent | No response needed any more |
| `deal.opened` | The other parties to the deal | Offer accepted; closing steps start |
| `deal.step` | The other parties to the deal | Closing progress |
| `deal.closed` | The other parties to the deal | The sale is complete |
| `deal.cancelled` | The other parties to the deal | The sale fell through |
| `rental.application` | Landlord and assigned agent | Must decide |
| `rental.application_withdrawn` | Landlord and assigned agent | No decision needed any more |
| `rental.approved` | Tenant; landlord or agent if the other one decided | A lease was created |
| `rental.declined` | The applicant | Their application is closed |
| `rental.lease_ended` | Tenant, landlord and assigned agent (not whoever ended it) | The home becomes vacant |
| `rental.rent_paid` | The other side of the lease | The ledger changed |
| `rental.rent_late` | Tenant and landlord | Rent is more than 5 days overdue |
| `maintenance.new` | Landlord and assigned agent | Must arrange the repair |
| `maintenance.update` | The tenant who reported it | Progress on their request |
| `openhouse.scheduled` | Buyers who saved the home; owner or agent if the other one scheduled it | They can attend or must prepare |
| `openhouse.registered` | Host and assigned agent | One more visitor to expect |
| `openhouse.changed` | Registered buyers; host, owner and agent if someone else changed it | Date or time moved |
| `openhouse.cancelled` | Registered buyers; host, owner and agent if someone else cancelled it | The event is off |
| `document.uploaded` | Administrators | Must review it |
| `document.reviewed` | The uploader | Approved, or must be replaced |
| `document.mismatch` | The uploader and administrators | A compared file does not match: possible tampering |

Silent on purpose: Sign-in, sign-out, profile and password changes; Buyer or seller registration; Saving, comparing or viewing a home; Draft created or edited (no price change); Viewing marked completed; Open house registration cancelled by the buyer; Open house attendance marked; Lead edited, moved, noted or deleted; Reminders; Document integrity check that matches; Saved searches; User activated or deactivated; Broker/team settings; System configuration; Report exports; Rejected agent registration (the reason is shown at sign-in, which is the only page they can reach).

## Feature removal review (approved by the owner on 27 December 2026)
| Feature | Decision | What happens now |
|---|---|---|
| "Lead Qualification" menu link (Agent) | Removed | The AI agent stays in AI Agents Center; the old address still opens it |
| "Buyer Management" menu link (Admin) | Removed | Use the Buyer filter in User Management |
| "Summary (.txt)" button (Admin Reports) | Removed | CSV and PDF exports stay |
| Newsletter box in the footer | Removed | It saved nothing |
| "Negotiations" page | Merged | It is a tab in Offers; the old address opens that tab |
| Seller Management, Agent Management, Broker Team, Image Analysis | Kept | In use |
| "Weekly market brief" subscribe section on the home page | **Waiting for the owner's decision** | Same problem as the footer box: it shows success but saves nothing |

## Tests run
| Check | Result |
|---|---|
| Type check and production build | 0 errors |
| `npm test` | 88 / 88 |
| `npm run test:e2e` (full sale from an empty install) | 81 / 81, 0 console errors |
| `npm run test:e2e:access` (assignment, isolation, rentals, open houses, notifications, removals) | 92 / 92, 0 console errors |

## Final fixes (30 December 2026)
| Problem | Now |
|---|---|
| Large valuation price did not fit its card | Price has a full-width card |
| Filled OTP box could not be retyped | Typing replaces the digit |
| Assistant showed normal houses for "open houses this weekend" | Lists open houses for that date and city |
| Saved homes vanished from Recommended | They stay, with a "Saved" label |
| Own photo was added after the sample photos | Own photos replace the sample ones |
| Agent with no leads still got recommendations | Shows "No open leads" |
| Header was cut off on phones | Fits from 320px |
| Follow-ups stayed open after a lead closed | They are marked done |
| Views went up on every refresh | One view per visitor per browser session; owner and agent are not counted |
| Very large photo when comparing one home | Photo has a maximum size |
| Text cut off in My Rental | Text wraps |
| Image Analysis had no exterior type | "Exterior" added |
| Empty site showed zeros everywhere | Zeros hidden; admin has a shortcut to the 18 sample listings |
| Open houses were not public | New page `/open-houses`, sign in to register |
| Grid/list/map button lost its highlight | Highlight stays |
| Some dashboard pages were wider than a phone screen | All pages fit at 375px |
| Rent for a new month appeared only after 12 noon on the 1st | Appears from the start of the day |
