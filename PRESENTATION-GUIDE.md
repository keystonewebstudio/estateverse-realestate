# EstateVerse: FYP Presentation Guide (Roman Urdu)

Yeh guide aap ko step by step batati hai ke presentation mein kya karna hai, kis order mein, aur panel ko kya bolna hai.
App **bilkul khaali (fresh)** start hoti hai: sirf Admin ka account hota hai. Baqi sab kuch aap khud live banayenge, bilkul usi order mein jaise USA mein real estate ka kaam hota hai.

---

## 0. Shuru karne se pehle

| Cheez | Detail |
|---|---|
| Admin email | `admin@estateverse.com` |
| Admin password | `Admin@1234` |
| Naye accounts | Register page se. Email code (OTP) screen par hi dikhta hai ("simulated inbox"); asli email nahi jati |
| Sab kuch mita kar dobara shuru | Admin login → header mein **Erase data**, ya *System Configuration → Erase everything* |

**Tip:** Presentation se pehle ek baar poora sequence practice kar lein, phir **Erase data** daba kar fresh kar dein.

**Tip 2 (alag browser windows):** Ek hi browser mein ek waqt mein ek hi user login hota hai. Roles badalne ke liye logout → doosre account se login karein. (Data sab users ke liye wahi rehta hai kyunki sab isi browser mein save hai.)

---

## 1. USA mein kaam kaise hota hai (panel ko yeh pehle samjhayein)

1. **Agent/Broker** ke paas state ka **license** hona zaroori hai.
2. **Seller** apna ghar ek licensed **listing agent** ke zariye list karta hai. 1978 se pehle bane ghar par **lead-based paint disclosure** federal law (EPA/HUD) ke tehat zaroori hai.
3. Listing **MLS / marketplace** par aati hai (yahan Admin approval ke baad).
4. **Buyer** ghar dekhne (tour) se pehle agent ke saath **written buyer agreement** sign karta hai (NAR settlement, 17 August 2024 se zaroori).
5. Buyer **offer** deta hai: price, **earnest money** (1–3% deposit), financing (loan type), **contingencies** (inspection, appraisal, financing), closing date.
6. Seller **accept / reject / counter** karta hai.
7. Accept hone par ghar **Pending / Under contract** ho jata hai aur **escrow** shuru hota hai: earnest money → inspection → appraisal → loan approval → title → final walk-through → **closing** → ghar **Sold**.

EstateVerse yeh sab isi order mein enforce karta hai: koi step skip nahi ho sakta.

---

## 2. Live demo: step by step

### Step 1: Admin (platform ka maalik)
1. Login: `admin@estateverse.com` / `Admin@1234`.
2. Dikhayein: Overview khaali hai, **User Management** mein sirf admin hai, marketplace mein koi ghar nahi.
3. **Bolein:** "System fresh hai. Ab hum real sequence follow karenge."

### Step 2: Agent register karta hai
1. Logout → **Register** → role **Agent / Broker**.
2. Name, email, phone, city, state, password bharein. **Real-estate license number** (jaise `TX-0654321`) aur **License issuing state** bharein.
3. Screen par aaya code (6 digits) daal kar verify karein.
4. Message aata hai: *license verification pending*. Agent abhi login **nahi** kar sakta.
5. **Bolein:** "USA mein unlicensed agent kaam nahi kar sakta, is liye admin pehle license verify karta hai."

### Step 3: Seller register karta hai
1. **Register** → role **Seller / Landlord** → OTP verify → dashboard.
2. **Add Property** kholein: message aata hai *No verified agents yet*. (Agent abhi approve nahi hua. Seller phir bhi submit kar sakta hai; agent admin assign karta hai.)

### Step 4: Admin agent ka license verify karta hai
1. Admin login → **Agent Management** (sidebar). Upar **License verification** queue mein agent ka naam aur license number dikhta hai.
2. **Approve** dabayein. (Ya **Reject** + reason; agent ko reason sign-in par dikhta hai.)

### Step 5: Seller property list karta hai
1. Seller login → **Add Property**.
2. Title, description, price, address, city, state, ZIP, beds, baths, sq ft bharein, photo upload karein. **Request an agent** mein agent maang sakte hain, lekin yeh sirf request hai: faisla admin karta hai.
3. **Year built** 1978 se pehle rakhein (jaise 1962): **Lead-based paint disclosure** card aata hai. Pehle bina chune *Submit for review* dabayein: form rukta hai (yeh dikhana achha hai). Phir *"no knowledge of lead-based paint"* chunein.
4. **Submit for review** → status **Under Review**. Abhi yeh public marketplace mein nahi dikhegi.
5. (Rental dikhana ho to doosri property *Sale or rent → For rent* ke saath add karein.)

### Step 6: Admin agent assign karta hai aur listing approve karta hai
1. Admin → **Listing Approvals** → **Assigned agent** chunein → **Approve**.
   Sirf yehi agent is property par kaam kar sakta hai. Baad mein badalna ho: **Property Management** → **Reassign** (purane agent ka access foran khatam).
2. Public **Buy** / **All properties** page par ghar ab dikh raha hai.

### Step 7: Buyer register karta hai, ghar dhoondta hai
1. **Register** → role **Buyer / Tenant** → OTP → dashboard.
2. Search karein (jaise city "Austin") ya **AI Assistant** mein likhein: *"3 bedroom house in Austin under 600k"*.
3. Property kholein: price, details, map, monthly cost, **lead-paint disclosure** section dikhayein. **Save** aur **Compare** bhi daba sakte hain.

### Step 8: Buyer agreement + viewing
1. **Request a viewing** dabayein. Pehle **Step 1: Sign a buyer agreement** aata hai (agent, fee %, 90 din, non-exclusive).
2. Apna poora naam type karein (account wala naam hi chalega), checkbox tick → **Sign agreement**.
3. Ab din aur time chunein → **Request viewing**.
4. **Bolein:** "Aug 2024 ke NAR settlement ke baad USA mein agreement ke bagair tour nahi hota."

### Step 9: Agent viewing confirm karta hai
1. Agent login → **Appointments** → **Confirm**.
2. **Leads** kholein: buyer khud-ba-khud **lead** ban gaya hai (agreement aur viewing se), follow-up task bhi bana.
3. **CRM Pipeline** dikhayein (New Lead → Contacted → Qualified → Viewing → Offer → Negotiation → Closed; stage skip nahi hoti).

### Step 10: Buyer offer deta hai
1. Buyer login → property → **Submit an offer**.
2. Price, **earnest money**, **financing** (Conventional/FHA/VA/Cash), down payment %, **closing date**, **contingencies** bharein.
3. Pre-1978 ghar par **lead-based paint acknowledgment** tick karna zaroori hai: bina tick submit nahi hoga.
4. **Submit offer**.

### Step 11: Seller counter, buyer accept
1. Seller → **Offers & Counter-Offers**: offer ki terms dikhti hain → **Counter** (jaise thori zyada price) → *Send counter-offer*.
2. Buyer → **My Offers** → **Accept $…**.
3. Ghar ab **Pending (Under contract)** hai.

### Step 12: Closing (escrow) tracker
1. Agent → **Closings**: deal ke saath 7 steps dikhte hain (due dates ke saath).
2. Har step par **Mark done** → Confirm, order mein. (Order todne ki koshish karein: system nahi karne deta.)
3. Aakhri step **Closing** ke baad: deal **Closed**, ghar **Sold**, agent ka deals count barh jata hai, lead **Closed** ho jati hai, sab ko notification.
4. (Optional: kisi doosri deal par **Contingency failed** dabayein: deal cancel, earnest money refund, ghar wapas Active.)

### Step 13: Documents aur integrity check
1. Seller → **Documents** → **Upload document** → file chunein → **Upload & hash** (asli SHA-256 hash banta hai).
2. **Verification Records** → **Verify original** = *Verified*; **Test altered copy** = *Changed*.
3. **Bolein:** "Hash yeh saabit karta hai ke file badli nahi. Yeh legal ownership ka saboot nahi, aur blockchain ID simulation hai."

### Step 14: AI Assistant (sawal poochein, apne alfaaz mein)
Assistant har jawab ke neeche batata hai ke kis agent ne jawab diya. Yeh sawal try karein:
- `I want a 3 bedrom house in miami under 800k with a pool` (spelling ghalat ho tab bhi samajhta hai)
- `tell me about the first one` / `is it pet friendly` / `compare these`
- `what is earnest money` / `how does escrow work` / `what happens after my offer is accepted`
- `monthly payment on a 650k home with 10% down at 6.5%`
- `how much house can i afford if i earn 120k a year`
- `my offers` / `my viewings` / `my closings` (buyer) · `my leads` / `follow ups due` (agent) · `what is pending for me` (admin)
- Roman Urdu: `closing costs kitne hote hain`, `kiraye pe flat new york`

Agar sawal samajh na aaye to woh seedha "main sirf 4-5 kaam kar sakta hoon" nahi kehta: rephrase karne ko kehta hai aur milte-julte topics suggest karta hai.

### Step 15: 8 AI Agents
**AI Agents Center** mein har agent kholein aur **Run Agent** dabayein:

| # | Agent | Kya karta hai |
|---|---|---|
| 1 | Property Search | Natural-language request se city, budget, rooms, amenities nikal kar listings rank karta hai |
| 2 | Lead Qualification | Lead ko 0–100 score deta hai (budget, pre-approval, timeline, engagement) aur CRM update karta hai |
| 3 | Property Valuation | Metro $/sq ft × type, umar, layout, amenities se andaza (appraisal nahi) |
| 4 | Appointment | Agent ka calendar check, conflict rok kar viewing book/reschedule/cancel |
| 5 | Follow-Up | Lead ke stage ke hisaab se message draft + reminder |
| 6 | Document | Document se fields nikalna, summary, missing-field checklist |
| 7 | Recommendation | Buyer ki preferences aur saved homes se match % |
| 8 | Broker | Poori pipeline ka analysis, hot leads, stale leads, next actions |

Data na ho to agent saaf batata hai ke kya chahiye (jaise "no open leads yet") aur wahan ka link deta hai.

### Step 16: Admin reports
**Reports** (city filter → CSV / PDF export), **Activity Logs**, **Security Monitoring**, **AI Service Monitoring**: sab real data se bante hain.

---

## 3. Optional: 18 ready listings (agar har ghar haath se nahi bana sakte)
Kam se kam ek **seller** aur ek **verified agent** banane ke baad: Admin → **System Configuration** → **Starter listings** → seller aur agent chunein → **Import 18 listings**. 18 ghar (14 sale, 4 rent, 12 US cities) usi seller/agent ke naam par Active ho jate hain. Yeh sirf ek baar hota hai.

---

## 4. Panel ke mushkil sawal (viva) aur sachche jawab

**Q: Kya AI asli hai?**
A: Assistant aur 8 agents local, deterministic rules aur formulas par chalte hain; koi bahar ka AI model (LLM) call nahi hota. Yeh UI par likha bhi hai. Assistant spelling ghaltiyan theek karta hai, synonyms aur Roman Urdu samajhta hai, ~50 US real-estate topics ka knowledge base rakhta hai aur app ka live data parhta hai. Production mein inhein ML models/LLM se replace kiya ja sakta hai.

**Q: Database kahan hai?**
A: Yeh frontend demonstration hai; data browser ke localStorage mein save hota hai. Production ke liye backend (jaise Node + database) aur server-side authentication chahiye.

**Q: Passwords safe hain?**
A: Plain text kabhi save nahi hota; PBKDF2-SHA-256 (100,000 iterations, har user ka alag salt). Lekin client-side auth production-secure nahi hota: is liye backend chahiye.

**Q: Blockchain?**
A: Document ka SHA-256 hash asli hai. Transaction ID / block number sirf display simulation hai; koi blockchain network nahi.

**Q: Buyer agreement kyun?**
A: NAR settlement (17 Aug 2024) ke baad MLS use karne wale agents ko tour se pehle buyer ke saath written agreement karna zaroori hai, jismein agent ki fee likhi ho.

**Q: Lead paint kya hai?**
A: 1978 se pehle bane gharon mein lead-based paint ho sakta hai; federal law seller/landlord se disclosure aur EPA pamphlet maangta hai, aur buyer ko test ka mauqa deta hai.

**Q: Valuation kitni sahi hai?**
A: Illustrative formula hai, appraisal nahi. Asli appraisal licensed appraiser comparable sales se karta hai.

**Q: Testing?**
A: 88 unit/workflow tests (Vitest) aur 173 browser checks (Playwright, do scripts) jo khaali app se poora sequence chalate hain: sab pass, 0 console errors.

**Q: Agar agent URL mein doosri property ka ID likh de?**
A: Rule sirf button chhupane tak nahi, store ke andar bhi check hota hai, is liye page aur action dono block hote hain. Lekin server na hone ki wajah se developer tools se localStorage dekha ja sakta hai; production mein yeh check server par hona chahiye.

---

## 5. Agar kuch ghalat ho jaye
- Kisi step par message aaye to woh batata hai kya missing hai (jaise agreement, lead-paint, verified agent).
- Sab dobara shuru karna ho: Admin → **Erase data**.
- Desktop app (.exe) ka data `%APPDATA%\EstateVerse` mein hota hai; browser version ka data usi browser mein.
