/**
 * EstateVerse knowledge base: general US residential real-estate facts and how-to guides for the platform.
 * Answers are educational, not legal, tax or financial advice. Rules differ by state; the assistant says so where relevant.
 */
export interface KBEntry { id: string; title: string; keywords: string[]; answer: string; links?: { label: string; to: string }[] }

export const KB: KBEntry[] = [
  /* ---------------- buying ---------------- */
  {
    id: 'buy-process', title: 'How buying a home works in the US',
    keywords: ['buy', 'process', 'steps', 'first time', 'first-time', 'how to buy', 'buying process', 'start', 'begin', 'journey'],
    answer: `**Buying a home in the US, step by step**
1. **Budget and pre-approval:** a lender checks income, debts and credit and issues a pre-approval letter.
2. **Choose an agent:** sign a written buyer agreement (required before touring since Aug 17, 2024).
3. **Search and tour:** request viewings or visit open houses.
4. **Make an offer:** price, earnest money (typically 1–3%), financing, contingencies and closing date.
5. **Negotiate:** the seller accepts, rejects or counters.
6. **Under contract (escrow):** earnest money deposit → inspection → appraisal → loan approval → title search → final walk-through.
7. **Closing:** sign documents, pay closing costs (often 2–5% for buyers), receive the keys.

In EstateVerse each of these steps is a real screen: Discover → Buyer Agreements → viewing → offer → Closings.`,
    links: [{ label: 'Discover homes', to: '/dashboard/discover' }, { label: 'Buyer agreements', to: '/dashboard/agreements' }],
  },
  {
    id: 'preapproval', title: 'Pre-qualification vs pre-approval',
    keywords: ['preapproval', 'pre-approval', 'pre approval', 'prequalification', 'pre-qualified', 'prequalify', 'approved', 'lender letter'],
    answer: `**Pre-qualification** is a quick estimate based on what you tell a lender. **Pre-approval** is stronger: the lender verifies income, assets, debts and pulls your credit, then issues a letter with a maximum loan amount. Sellers take offers with a pre-approval letter more seriously, and it shows you a realistic budget before you tour.`,
  },
  {
    id: 'down-payment', title: 'Down payment',
    keywords: ['down payment', 'down', 'deposit needed', 'how much down', '20 percent', '20%', 'downpayment'],
    answer: `Typical minimum down payments: **Conventional 3–5%** (some first-time programs), **FHA 3.5%** (with a 580+ credit score), **VA 0%** for eligible veterans and service members, **USDA 0%** in eligible rural areas. Putting down **20% on a conventional loan avoids PMI** (private mortgage insurance). Use the Calculators page to see how the down payment changes your monthly payment.`,
    links: [{ label: 'Mortgage calculator', to: '/calculators' }],
  },
  {
    id: 'pmi', title: 'PMI (private mortgage insurance)',
    keywords: ['pmi', 'mortgage insurance', 'private mortgage insurance', 'mip'],
    answer: `**PMI** protects the lender when a conventional loan has less than 20% down. It usually costs roughly 0.3–1.5% of the loan per year. You can ask to cancel it when you reach 20% equity, and it ends automatically at 22% under the Homeowners Protection Act. FHA loans have their own mortgage insurance (MIP) with different rules.`,
  },
  {
    id: 'loan-types', title: 'Loan types',
    keywords: ['loan types', 'conventional', 'fha', 'va loan', 'usda', 'jumbo', 'fixed', 'arm', 'adjustable', '30 year', '15 year', 'which loan'],
    answer: `**Common US mortgage types**
• **Conventional:** not government-backed; 3%+ down; PMI below 20% down.
• **FHA:** government-insured; 3.5% down; flexible credit; has MIP.
• **VA:** for eligible veterans and service members; often 0% down, no monthly mortgage insurance.
• **USDA:** 0% down in eligible rural areas, income limits apply.
• **Jumbo:** loans above the conforming limit; stricter requirements.
**Fixed-rate** loans (30 or 15 years) keep the same rate; **ARMs** start lower and adjust later.`,
  },
  {
    id: 'interest-rates', title: 'Mortgage interest rates',
    keywords: ['interest rate', 'rates', 'current rate', 'apr', 'mortgage rate', 'rate today'],
    answer: `EstateVerse doesn't connect to live rate feeds, so it can't quote today's rate. Rates depend on the market, your credit score, down payment, loan type and points; a lender's Loan Estimate shows your actual APR. The Calculators page lets you try any rate to see the monthly payment.`,
    links: [{ label: 'Mortgage calculator', to: '/calculators' }],
  },
  {
    id: 'credit', title: 'Credit score',
    keywords: ['credit', 'credit score', 'fico', 'score needed', 'bad credit'],
    answer: `Lenders use your FICO score to price a loan. Rough guide: **620+** for most conventional loans, **580+** for FHA with 3.5% down (500–579 may need 10% down), and the best rates usually start around **740+**. Paying on time, keeping card balances low and avoiding new debt before closing all help.`,
  },
  {
    id: 'dti', title: 'How much house can I afford',
    keywords: ['afford', 'affordability', 'how much house', 'budget', 'dti', 'debt to income', 'income needed', 'salary'],
    answer: `Lenders often use the **28/36 rule**: housing costs (principal, interest, taxes, insurance, HOA) under about **28%** of gross monthly income, and all debts under about **36%**. Example: $120,000/year = $10,000/month → about $2,800 for housing. Tell me your income and debts (e.g. "I earn $120k and pay $600 a month on a car") and I'll estimate a price range, or use the Affordability calculator.`,
    links: [{ label: 'Affordability calculator', to: '/calculators' }],
  },
  {
    id: 'closing-costs', title: 'Closing costs',
    keywords: ['closing costs', 'closing cost', 'fees at closing', 'cash to close', 'settlement costs'],
    answer: `Buyers typically pay **2–5% of the price** in closing costs: lender fees, appraisal, title insurance, escrow/settlement fees, recording fees, prepaid taxes and insurance. Sellers usually pay agent commissions (if they agreed to) and transfer taxes in many states. Your lender's **Loan Estimate** (within 3 business days of applying) and **Closing Disclosure** (at least 3 business days before closing) list exact amounts.`,
  },
  {
    id: 'earnest', title: 'Earnest money',
    keywords: ['earnest', 'earnest money', 'emd', 'good faith deposit', 'deposit escrow'],
    answer: `**Earnest money** is a good-faith deposit, typically **1–3% of the price**, paid into escrow within a few days of acceptance. It's credited toward your down payment or closing costs at closing. If a **contingency** fails (inspection, appraisal, financing) within its deadline, you can usually cancel and get it back. Backing out without a contingency can forfeit it. In EstateVerse it is set in the offer form and is the first step in the Closing tracker.`,
  },
  {
    id: 'contingency', title: 'Contingencies',
    keywords: ['contingency', 'contingencies', 'conditions', 'back out', 'walk away', 'cancel contract'],
    answer: `**Contingencies** are conditions in the purchase contract that let the buyer cancel and keep their earnest money:
• **Inspection:** cancel or renegotiate if the inspection finds problems (often 7–10 days).
• **Appraisal:** if the home appraises below the price.
• **Financing:** if the loan isn't approved.
• Others: title, home sale, HOA document review.
Waiving contingencies makes an offer stronger but riskier. In EstateVerse a failed contingency in the Closing tracker cancels the deal and refunds the earnest money.`,
  },
  {
    id: 'inspection', title: 'Home inspection',
    keywords: ['inspection', 'inspector', 'home inspection', 'inspect'],
    answer: `A licensed **home inspector** checks structure, roof, foundation, plumbing, electrical, HVAC and more, usually within the 7–10 day inspection period. Typical cost is $300–$600. After the report the buyer can accept, ask for repairs or credits, or cancel under the inspection contingency. Homes built before 1978 also give buyers a chance to test for lead-based paint.`,
  },
  {
    id: 'appraisal', title: 'Appraisal',
    keywords: ['appraisal', 'appraiser', 'appraised', 'appraisal gap', 'low appraisal'],
    answer: `Lenders order an **appraisal** to confirm the home is worth the loan amount. If it comes in low the buyer can renegotiate, pay the gap in cash, challenge it, or cancel under an appraisal contingency. EstateVerse's valuation tool gives an illustrative estimate only; it is not an appraisal.`,
  },
  {
    id: 'escrow', title: 'Escrow and what happens after an offer is accepted',
    keywords: ['escrow', 'under contract', 'after offer accepted', 'offer is accepted', 'offer accepted', 'accepted offer', 'accepted', 'after acceptance', 'what happens after', 'pending', 'what happens next', 'title company'],
    answer: `Once an offer is accepted the home is **under contract** (listed as *Pending*). A neutral **escrow/title company** (or attorney, in some states) holds funds and documents. Typical order: earnest money deposit → inspection → appraisal → loan approval ("clear to close") → title search and title insurance → final walk-through → closing. Financed deals usually close in **30–45 days**. EstateVerse tracks every step under **Closings**.`,
    links: [{ label: 'Closings', to: '/dashboard/closings' }],
  },
  {
    id: 'title', title: 'Title and title insurance',
    keywords: ['title', 'title insurance', 'title search', 'deed', 'lien', 'ownership record'],
    answer: `A **title search** checks public records for liens, judgments or ownership disputes. **Lender's title insurance** is required with a mortgage; **owner's title insurance** is optional but protects you if a hidden claim appears later. The **deed** transferring ownership is recorded with the county after closing.`,
  },
  {
    id: 'walkthrough', title: 'Final walk-through',
    keywords: ['walkthrough', 'walk through', 'final walk', 'final walk-through'],
    answer: `The **final walk-through** happens 24–48 hours before closing. The buyer confirms agreed repairs are done, included appliances and fixtures are present, and the home is in the expected condition.`,
  },
  {
    id: 'closing-day', title: 'Closing day',
    keywords: ['closing day', 'close', 'closing', 'settlement', 'get keys', 'keys'],
    answer: `On **closing day** the buyer signs the loan and transfer documents, pays the remaining funds (by wire or cashier's check), the seller signs the deed, the lender funds the loan, the deed is recorded and the keys are handed over. In EstateVerse the agent marks "Closing" in the Closing tracker, the listing becomes **Sold**, and the buyer's CRM lead closes at the contract price.`,
  },
  {
    id: 'offer-strategy', title: 'Making a strong offer',
    keywords: ['strong offer', 'how much to offer', 'offer strategy', 'bidding war', 'multiple offers', 'lowball', 'offer below', 'negotiate', 'negotiation', 'counter'],
    answer: `A strong offer combines **price** (based on recent comparable sales), a **pre-approval or proof of funds**, a solid **earnest money** deposit, reasonable **contingency periods** and a **closing date** that suits the seller. In multiple-offer situations buyers sometimes shorten contingencies or add an escalation clause. Sellers can accept, reject or **counter**; each round is recorded in EstateVerse's negotiation history.`,
  },
  {
    id: 'cash-offer', title: 'Cash offers',
    keywords: ['cash', 'cash offer', 'all cash', 'pay cash'],
    answer: `A **cash offer** has no loan, so there is no financing contingency and it can close in 1–3 weeks. Sellers usually like the certainty. Buyers often still order an inspection and sometimes an appraisal. A cash buyer provides proof of funds (e.g. a bank statement).`,
  },
  /* ---------------- representation & rules ---------------- */
  {
    id: 'buyer-agreement', title: 'Buyer agreements and agent commission (NAR settlement)',
    keywords: ['buyer agreement', 'agreement', 'commission', 'agent fee', 'who pays agent', 'pays the agent', 'agent commission', 'nar settlement', 'representation', 'buyer broker', 'compensation', 'sign agreement'],
    answer: `Since **August 17, 2024**, agents who use an MLS must sign a **written agreement with a buyer before touring** a home (in person or live virtual). It states the agent's services and **how much they're paid**. Compensation is negotiable: the buyer may pay it, or the seller may agree to cover it. Offers of compensation are no longer posted on the MLS. EstateVerse asks buyers to sign a non-exclusive agreement with the listing agent before the first viewing or offer on a for-sale home; see **Buyer Agreements**.`,
    links: [{ label: 'Buyer agreements', to: '/dashboard/agreements' }],
  },
  {
    id: 'lead-paint', title: 'Lead-based paint disclosure',
    keywords: ['lead', 'lead paint', 'lead-based', '1978', 'epa pamphlet', 'lead disclosure'],
    answer: `For most housing **built before 1978**, federal law (EPA/HUD) requires sellers and landlords to disclose known lead-based paint and hazards, give the EPA pamphlet *Protect Your Family From Lead in Your Home*, and include disclosure language in the contract or lease. Buyers usually get a 10-day chance to test. EstateVerse requires the disclosure on pre-1978 listings and an acknowledgment in the offer form.`,
  },
  {
    id: 'seller-disclosure', title: "Seller's disclosures",
    keywords: ['disclosure', 'disclosures', 'seller disclosure', 'disclose', 'defects', 'known issues'],
    answer: `Most states require sellers to complete a **property disclosure** of known material defects (roof leaks, foundation, flooding, pests, past repairs and so on). Requirements vary by state. Federal law adds the **lead-based paint** disclosure for pre-1978 homes. Upload disclosures under **Documents** so they're fingerprinted (SHA-256) and reviewed by the admin.`,
    links: [{ label: 'Documents', to: '/dashboard/documents' }],
  },
  {
    id: 'fair-housing', title: 'Fair housing',
    keywords: ['fair housing', 'discrimination', 'discriminate', 'protected class', 'equal housing'],
    answer: `The federal **Fair Housing Act** prohibits discrimination in sales, rentals and lending based on **race, color, religion, sex (including sexual orientation and gender identity), national origin, familial status and disability**. Many states and cities add more protected classes. EstateVerse's search and recommendations use only property features and your stated preferences, never personal characteristics.`,
  },
  {
    id: 'mls', title: 'MLS and how listings work',
    keywords: ['mls', 'multiple listing', 'zillow', 'listing service', 'days on market'],
    answer: `The **MLS** (Multiple Listing Service) is the local database where member brokers share listings; portals like Zillow and Realtor.com syndicate much of it. EstateVerse works like a brokerage's own platform: a seller lists **with a verified agent**, the admin approves the listing, and it appears in the marketplace.`,
  },
  /* ---------------- selling ---------------- */
  {
    id: 'sell-process', title: 'How selling works',
    keywords: ['sell', 'selling', 'list my home', 'list my house', 'sell my house', 'sell my home', 'seller'],
    answer: `**Selling in the US**
1. Choose a licensed listing agent and agree on the listing terms and commission.
2. Price it with comparable sales (try EstateVerse's valuation).
3. Prepare: repairs, staging, professional photos, required disclosures (lead paint if built before 1978).
4. List: in EstateVerse, *Add Property* → submit → admin approval → live.
5. Showings and open houses.
6. Review offers: accept, reject or counter.
7. Under contract: the buyer's inspection, appraisal and loan.
8. Close: sign the deed and receive your proceeds.`,
    links: [{ label: 'Add a property', to: '/dashboard/listings/new' }],
  },
  {
    id: 'pricing', title: 'Pricing a home',
    keywords: ['price my home', 'pricing', 'list price', 'cma', 'comparable', 'comps', 'how much is my house', 'set price'],
    answer: `Agents price homes with a **CMA** (comparative market analysis) of recent nearby sales of similar size, age and condition, adjusted for differences. Overpricing tends to lead to long market time and price cuts. EstateVerse's **Property Valuation Agent** gives an illustrative estimate with a factor breakdown (metro $/sq ft × type, age, layout, amenities); ask me "what is a 3-bed 2,000 sq ft house in Austin worth?"`,
  },
  {
    id: 'capital-gains', title: 'Taxes when you sell',
    keywords: ['capital gains', 'tax when selling', 'section 121', '250000', '500000', 'exclusion'],
    answer: `If you owned and lived in the home as your main residence for **2 of the last 5 years**, you can generally exclude up to **$250,000** of gain ($500,000 for married filing jointly) under IRS Section 121. Investment property sales may qualify for a **1031 exchange** instead. Tax situations vary, so check with a CPA.`,
  },
  {
    id: '1031', title: '1031 exchange',
    keywords: ['1031', 'like-kind', 'like kind exchange', 'defer taxes'],
    answer: `A **1031 exchange** lets investors defer capital-gains tax by reinvesting sale proceeds from an investment property into another "like-kind" investment property. Key deadlines: identify replacement property within **45 days** and close within **180 days**, using a qualified intermediary. It doesn't apply to your primary home.`,
  },
  /* ---------------- ownership costs ---------------- */
  {
    id: 'hoa', title: 'HOA fees',
    keywords: ['hoa', 'homeowners association', 'association fee', 'condo fee', 'hoa fees'],
    answer: `An **HOA** (homeowners association) maintains shared areas and amenities and enforces community rules (CC&Rs). Fees are usually monthly and common for condos and townhomes. Lenders count HOA dues in your debt-to-income ratio. Each EstateVerse listing shows its HOA fee; ask me "what's the HOA on [property]?"`,
  },
  {
    id: 'property-tax', title: 'Property tax',
    keywords: ['property tax', 'taxes', 'tax rate', 'millage', 'assessed'],
    answer: `Property tax is set locally from the **assessed value** × the local rate, so it varies widely by state and county (very roughly 0.3%–2%+ of value per year). Texas and Illinois are on the higher side. Many lenders collect it monthly through escrow. Each EstateVerse listing shows an estimated annual tax.`,
  },
  {
    id: 'insurance', title: 'Homeowners insurance',
    keywords: ['insurance', 'homeowners insurance', 'hazard insurance', 'flood insurance', 'flood zone', 'renters insurance'],
    answer: `Lenders require **homeowners (hazard) insurance**. Homes in FEMA high-risk **flood zones** also need flood insurance with a federally backed loan. Condo owners carry an HO-6 policy. Tenants should consider **renters insurance** for belongings and liability.`,
  },
  {
    id: 'rent-vs-buy', title: 'Rent vs. buy',
    keywords: ['rent or buy', 'rent vs buy', 'should i buy', 'should i rent', 'better to rent', 'better to buy'],
    answer: `Buying usually makes sense when you plan to stay **5+ years** (to spread closing costs), have a down payment plus emergency savings, and the monthly cost of owning (mortgage, tax, insurance, HOA, maintenance at about 1% of value per year) is reasonable against local rents. Renting keeps flexibility and avoids maintenance. Use the Calculators page to compare.`,
  },
  {
    id: 'investment', title: 'Rental property investing',
    keywords: ['investment', 'investor', 'cap rate', 'cash flow', 'roi', 'rental property', 'invest'],
    answer: `Investors look at **NOI** (rent minus operating expenses), **cap rate** (NOI ÷ price), **cash flow** (NOI minus mortgage payments) and **cash-on-cash return** (annual cash flow ÷ cash invested). Allow for vacancy (5–8%), maintenance, management and insurance. The Investment tab on the Calculators page computes all of these.`,
    links: [{ label: 'Investment calculator', to: '/calculators' }],
  },
  /* ---------------- renting ---------------- */
  {
    id: 'renting', title: 'How renting works',
    keywords: ['rent', 'renting', 'tenant', 'apply to rent', 'rental application', 'lease', 'apartment hunting'],
    answer: `**Renting in EstateVerse:** open a rental listing → **Apply to rent** (income, move-in date, occupants) → the landlord reviews and approves → a **12-month lease** and monthly **rent ledger** are created → you see them under **My Rental**, where you can also submit **maintenance requests**. Landlords usually check income (often 2.5–3× the rent), credit and references with your consent. Homes built before 1978 come with the lead-paint disclosure.`,
    links: [{ label: 'Rentals', to: '/rent' }],
  },
  {
    id: 'security-deposit', title: 'Security deposits',
    keywords: ['security deposit', 'deposit back', 'deposit limit', 'move out'],
    answer: `Security-deposit rules are **set by each state**: many cap the deposit (commonly 1–2 months' rent) and require it to be returned within a deadline (often 14–30 days) with an itemized list of deductions for damage beyond normal wear and tear. Check your state's landlord-tenant law.`,
  },
  {
    id: 'maintenance', title: 'Maintenance requests',
    keywords: ['maintenance', 'repair', 'broken', 'leak', 'fix', 'not working', 'landlord repair'],
    answer: `Tenants report problems under **My Rental → Maintenance**: choose a category and priority (Urgent for safety issues like no heat, gas or flooding). The landlord is notified, moves it to *In Progress* and then *Resolved* with notes, and you're notified at each step. In real life, landlords must keep a rental habitable under state law.`,
    links: [{ label: 'My Rental', to: '/dashboard/my-rental' }],
  },
  /* ---------------- using EstateVerse ---------------- */
  {
    id: 'app-roles', title: 'Who does what in EstateVerse',
    keywords: ['roles', 'who does what', 'estateverse', 'this app', 'app work', 'app works', 'the app', 'platform', 'system', 'step by step', 'workflow', 'sequence', 'whole process', 'how it works', 'overview'],
    answer: `**EstateVerse workflow (in order)**
1. **Admin** signs in (fresh install) and manages the platform.
2. **Agent** registers with a license number → admin verifies → agent can work.
3. **Seller/Landlord** registers → *Add Property* with a verified agent (and required disclosures) → submits.
4. **Admin** approves the listing → it appears in the marketplace.
5. **Buyer/Tenant** registers → searches → signs a **buyer agreement** with the agent → requests a **viewing** → agent confirms.
6. Buyer makes an **offer** (price, earnest money, financing, contingencies, closing date) → seller **accepts or counters**.
7. **Closing tracker:** earnest money → inspection → appraisal → loan → title → walk-through → closing → **Sold**.
8. For rentals: tenant **applies** → landlord approves → lease, rent ledger and maintenance.
The agent's CRM (leads, pipeline, follow-ups) updates automatically along the way.`,
  },
  {
    id: 'how-register', title: 'Creating an account',
    keywords: ['register', 'sign up', 'signup', 'create account', 'new account', 'join', 'registration'],
    answer: `Click **Get Started**, choose **Buyer/Tenant, Seller/Landlord or Agent/Broker**, fill in your details (US phone format, strong password), then enter the 6-digit code from the simulated inbox. **Agents** also enter a real-estate **license number and issuing state**; they can sign in only after the administrator verifies the license.`,
    links: [{ label: 'Create account', to: '/register' }],
  },
  {
    id: 'become-agent', title: 'Becoming an agent on EstateVerse',
    keywords: ['become agent', 'become an agent', 'join as agent', 'agent account', 'agent registration', 'register as agent', 'license', 'licensed', 'verify agent', 'agent approval', 'license verification', 'realtor license'],
    answer: `Register as **Agent/Broker** with your license number and issuing state. The **administrator** sees you under *Agent Management → License verification* and approves (or rejects with a reason). Once approved you can sign in, be chosen as a listing agent, sign buyer agreements, run viewings, manage leads in the CRM and run closings. Admins can also make an agent a **managing broker** with a team.`,
  },
  {
    id: 'how-list', title: 'Listing a property',
    keywords: ['add property', 'list property', 'create listing', 'new listing', 'post property', 'upload property', 'how to list'],
    answer: `Sign in as **Seller/Landlord** → **Add Property**. Enter title, description, type, sale or rent, price (USD), US address and ZIP, beds, baths, sq ft, lot, year built, garage, HOA and tax; choose a **verified listing agent**; upload up to 8 photos. Homes built before 1978 need the **lead-paint disclosure**. Then choose **Save as draft** or **Submit for review**. The admin approves it and it goes live.`,
    links: [{ label: 'Add property', to: '/dashboard/listings/new' }],
  },
  {
    id: 'how-approve', title: 'Listing approval',
    keywords: ['approve', 'approval', 'under review', 'pending approval', 'rejected listing', 'why not live', 'not showing'],
    answer: `New listings are **Under Review** until the admin opens **Listing Approvals** and approves or rejects them (with a reason). Approved listings appear in the marketplace and alert buyers with matching saved searches. A rejected listing can be edited and resubmitted. Drafts are visible only to the seller.`,
    links: [{ label: 'Listing approvals', to: '/dashboard/approvals' }],
  },
  {
    id: 'how-tour', title: 'Booking a viewing',
    keywords: ['book viewing', 'schedule viewing', 'request viewing', 'see the house', 'visit house', 'tour', 'schedule tour'],
    answer: `Open the property → **Request a viewing**. For homes for sale you first sign the **buyer agreement** with the listing agent (one click and a typed signature). Then pick a date (Mon–Sat) and a free time slot; slots already booked for that agent are blocked. The agent confirms, declines or reschedules, and you're notified each time.`,
  },
  {
    id: 'how-offer', title: 'Making an offer in EstateVerse',
    keywords: ['make offer', 'submit offer', 'how to offer', 'place offer', 'send offer'],
    answer: `Open the property → **Submit an offer** (buyer accounts, with a buyer agreement). Enter price, **earnest money**, **financing** (Cash, Conventional, FHA, VA) and down payment, **contingencies** (inspection, appraisal, financing) with the contingency period, and the **closing date**. Pre-1978 homes also need the lead-paint acknowledgment. The seller and agent are notified and can accept, reject or counter. If you accept a counter, the deal moves to **Closings**.`,
  },
  {
    id: 'how-closing', title: 'Using the Closing tracker',
    keywords: ['closing tracker', 'closings page', 'mark step', 'close deal', 'deal status', 'transaction status'],
    answer: `After acceptance, **Closings** lists each escrow step with its due date. The **listing agent** marks them done in order. If an inspection, appraisal or financing **contingency fails**, the buyer or agent records it: the deal is cancelled, earnest money is refunded and the listing returns to Active. When **Closing** is marked done the property becomes **Sold**.`,
    links: [{ label: 'Closings', to: '/dashboard/closings' }],
  },
  {
    id: 'how-crm', title: 'Agent CRM pipeline',
    keywords: ['crm', 'pipeline', 'kanban', 'lead stage', 'leads', 'lead', 'follow up', 'follow-up', 'qualify'],
    answer: `Every buyer who contacts an agent, signs a buyer agreement or books a viewing becomes a **lead**. The pipeline runs **New Lead → Contacted → Qualified → Property Viewing → Offer → Negotiation → Closed**. Leads move one stage at a time (drag or arrows), some moves happen automatically (offer → Offer, counter → Negotiation, closing → Closed), and **follow-up tasks** are created for each stage. The Lead Qualification Agent scores leads from 0 to 100.`,
    links: [{ label: 'Pipeline', to: '/dashboard/pipeline' }],
  },
  {
    id: 'how-docs', title: 'Documents and verification',
    keywords: ['document', 'upload document', 'verify document', 'hash', 'sha-256', 'sha256', 'blockchain', 'tamper', 'integrity'],
    answer: `Upload PDFs, images or text under **Documents**. EstateVerse computes a real **SHA-256 fingerprint** in your browser, the admin reviews it, and later anyone can re-upload a file under **Verification** to check whether it changed (*Verified* vs *Changed*). The "blockchain" transaction ID is a labelled simulation. A matching hash proves the file is unchanged; it does not prove legal ownership.`,
    links: [{ label: 'Documents', to: '/dashboard/documents' }],
  },
  {
    id: 'password', title: 'Password help',
    keywords: ['password', 'forgot password', 'reset password', 'change password', 'cannot login', 'cant login', 'locked out', 'sign in problem'],
    answer: `Use **Forgot password** on the sign-in page: enter your email, type the 6-digit code from the simulated inbox and set a new password (8+ characters with an uppercase letter and a number). Signed-in users can change their password under **Profile**. Agents can't sign in until the admin verifies their license.`,
  },
  {
    id: 'open-house', title: 'Open houses',
    keywords: ['open house', 'open houses', 'event'],
    answer: `Sellers and agents schedule **open houses** (future date, 8 AM–8 PM, up to 6 hours, capacity limit) under **Open Houses**. Buyers register with one click and the attendee count updates. Buyers who saved the home are notified.`,
    links: [{ label: 'Open houses', to: '/dashboard/open-houses' }],
  },
  {
    id: 'ai-agents', title: 'The eight AI agents',
    keywords: ['ai agents', 'agents center', 'eight agents', '8 agents', 'what agents', 'ai features', 'what can you do', 'capabilities', 'help'],
    answer: `EstateVerse has **8 AI agents**, and you can ask me in plain English and I'll route the question:
1. **Property Search**: "3-bed house in Miami under $750k with a pool"
2. **Lead Qualification**: "score my leads" or "who are my hottest leads?"
3. **Property Valuation**: "what is a 2,000 sq ft house in Austin worth?"
4. **Appointment**: "my upcoming viewings" (book from a property page)
5. **Follow-Up**: "which follow-ups are due?"
6. **Document**: "summarise my documents" (or use the Document Agent)
7. **Recommendation**: "recommend homes for me"
8. **Broker**: "how is my pipeline doing?"
They're local deterministic simulations (no external AI model), and their results come from real EstateVerse data.`,
    links: [{ label: 'AI Agents Center', to: '/dashboard/ai/agents' }],
  },
]
