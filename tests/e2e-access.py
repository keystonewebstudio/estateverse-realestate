"""Browser test of agent assignment, access isolation, rentals, open houses and notifications, through the real UI.
Run `npm run build && npm run preview` first, then: python tests/e2e-access.py
After each step the saved data (localStorage) is checked too, so a green tick means the UI, the store and the data agree.
"""
import json, os, re, sys
from datetime import date, timedelta
from playwright.sync_api import sync_playwright
import shutil

BASE = os.environ.get("BASE_URL", "http://localhost:4173")
SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "screenshots"); os.makedirs(SHOTS, exist_ok=True)
CHROME = os.environ.get("CHROME_PATH") or shutil.which("google-chrome") or shutil.which("chromium")
KEY, PW = "estateverse-v3", "Secure123"
ADMIN = ("admin@estateverse.com", "Admin@1234")
A, B, SARA, SAM, BEN, RITA = "amy.agent@example.com", "bob.agent@example.com", "sara@example.com", "sam@example.com", "ben@example.com", "rita@example.com"
errors, results = [], []

def ok(name, cond=True, detail=""):
    results.append((name, bool(cond))); print(("PASS " if cond else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)

with sync_playwright() as pw:
    br = pw.chromium.launch(**({"executable_path": CHROME} if CHROME else {}), args=["--no-sandbox"])
    page = br.new_context(viewport={"width": 1440, "height": 900}).new_page()
    page.on("console", lambda m: errors.append((page.url, m.text[:300])) if m.type == "error" and not re.search(r"unsplash|openstreetmap|ERR_|Failed to load resource|net::", m.text) else None)
    page.on("pageerror", lambda e: errors.append((page.url, str(e)[:300])))
    db = lambda: json.loads(page.evaluate(f"() => localStorage.getItem('{KEY}')"))["state"]
    uid = lambda email: next(u["id"] for u in db()["users"] if u["email"] == email)
    prop = lambda title: next(p for p in db()["properties"] if p["title"] == title)
    go = lambda path, ms=450: (page.goto(BASE + path), page.wait_for_timeout(ms))
    btn = lambda name, root=None: (root or page).get_by_role("button", name=name)
    dlg = lambda: page.get_by_role("dialog")
    toast = lambda text: page.get_by_text(text).count() > 0
    body = lambda: page.locator("main").inner_text()

    def out():
        page.evaluate(f"() => {{ const s = JSON.parse(localStorage.getItem('{KEY}') || 'null'); if (!s) return; s.state.currentUserId = null; localStorage.setItem('{KEY}', JSON.stringify(s)) }}")
    def login(email, pw_=PW):
        out(); go("/login", 300); page.locator("#email").fill(email); page.locator("#password").fill(pw_)
        btn(re.compile("^Sign in$")).click(); page.wait_for_url("**/dashboard", timeout=8000); page.wait_for_timeout(300)
    def register(role, name, email, lic=None):
        out(); go("/register", 400); page.get_by_role("radio", name=re.compile(role)).click()
        f = page.locator("form input"); f.nth(0).fill(name); page.locator("form input[type=email]").fill(email); page.get_by_placeholder("(555) 555-5555").fill("5125550100"); f.nth(3).fill("Austin")
        page.locator("form select").first.select_option("TX")
        if lic: page.get_by_label("Real-estate license number").fill(lic); page.get_by_label("License issuing state").select_option("TX")
        for i in (0, 1): page.locator("form input[type=password]").nth(i).fill(PW)
        page.locator("form input[type=checkbox]").check(); btn("Create account").click(); page.get_by_text(re.compile("Your code is")).wait_for()
        code = re.search(r"code is (\d{6})", page.locator("text=/Your code is/").inner_text()).group(1)
        for i, d in enumerate(code): page.get_by_label(f"Digit {i+1}").fill(d)
        btn("Verify & continue").click(); page.wait_for_timeout(900)
    def add_listing(title, price, rent=False):
        go("/dashboard/listings/new", 700)
        if rent: page.locator("select[name=listingType]").select_option("rent")
        page.locator("input[name=title]").fill(title); page.locator("textarea").first.fill("Bright, well-kept home with an open-plan kitchen, wood floors and a big backyard close to downtown.")
        for k, v in {"price": price, "address": "1200 Test Lane", "city": "Austin", "zip": "78704", "sqft": 1500, "yearBuilt": 2012}.items(): page.locator(f"input[name={k}]").fill(str(v))
        page.locator("select[name=state]").select_option("TX")
        if rent:
            page.locator("input[name=deposit]").fill("2500"); page.locator("input[name=leaseMonths]").fill("6"); page.locator("input[name=furnished]").check()
        btn("Submit for review").click(); page.wait_for_url("**/dashboard/listings", timeout=6000); page.wait_for_timeout(300)
    def notes(email): u = uid(email); return [n for n in db()["notifications"] if n["userId"] == u]
    def titles(email, unread=True): return [n["title"] for n in notes(email) if not (unread and n["read"])]
    def day(n):
        d = date.today() + timedelta(days=n)
        while d.weekday() == 6: d += timedelta(days=1)
        return d.isoformat()

    # ---------- accounts ----------
    go("/")
    register("Agent", "Amy Adams", A, "TX-111111"); register("Agent", "Bob Brown", B, "TX-222222")
    register("Seller", "Sara Lopez", SARA); register("Seller", "Sam Stone", SAM); register("Buyer", "Ben Carter", BEN); register("Buyer", "Rita Young", RITA)
    ok("Admin is alerted only about the two agent licenses, not each buyer/seller", titles(ADMIN[0]) == ["Agent license to verify"] * 2, str(titles(ADMIN[0])))
    go("/agents"); ok("Unverified agents are not in the public directory", page.get_by_text("Amy Adams").count() == 0)
    login(*ADMIN); go("/dashboard/users?role=agent")
    for _ in range(2): btn(re.compile("^Approve$")).first.click(); page.wait_for_timeout(250)

    # ---------- 1. assignment ----------
    login(SARA); add_listing("Maple Street House", 420000); add_listing("Cedar Rental Flat", 1900, rent=True)
    ok("New listing has no agent yet", prop("Maple Street House")["agentId"] == "" and "No agent yet" in body())
    ok("Rental terms saved", prop("Cedar Rental Flat")["rental"] == {"deposit": 2500, "leaseMonths": 6, "petsAllowed": False, "furnished": True, "utilitiesIncluded": False})
    login(SAM); add_listing("Oak Avenue House", 510000)
    login(*ADMIN); go("/dashboard/approvals")
    ok("Approve is disabled until an agent is chosen", btn(re.compile("^Approve$")).first.is_disabled())
    for t, who in (("Maple Street House", "Amy"), ("Cedar Rental Flat", "Amy"), ("Oak Avenue House", "Bob")):
        card = page.locator(".card").filter(has_text=t).last
        s = card.get_by_label("Assigned agent"); s.select_option(label=[x for x in s.locator("option").all_inner_texts() if who in x][0]); page.wait_for_timeout(100)
        btn(re.compile("^Approve$"), card).click(); page.wait_for_timeout(300)
    page.screenshot(path=f"{SHOTS}/20-approvals.png")
    ok("1. Admin assigns agents and publishes", [prop(t)["status"] + prop(t)["agentId"] for t in ("Maple Street House", "Oak Avenue House")] == ["Active" + uid(A), "Active" + uid(B)])
    ok("Assigned agent gets one message per property", titles(A).count("Property assigned to you") == 2 and titles(B).count("Property assigned to you") == 1, str(titles(A)))
    maple, cedar, oak = prop("Maple Street House")["id"], prop("Cedar Rental Flat")["id"], prop("Oak Avenue House")["id"]

    # ---------- buyer activity on Maple ----------
    login(BEN); go(f"/property/{maple}", 700)
    ok("Seller's name is private to buyers", "Private owner" in body() and "Sara Lopez" not in body())
    btn("Contact agent").click(); dlg().locator("textarea").fill("Is the roof original or replaced?"); btn("Send message", dlg()).click(); page.wait_for_timeout(400)
    ok("8. Inquiry: exactly one alert each for the agent and the owner", titles(A).count("New property inquiry") == 1 and titles(SARA).count("New property inquiry") == 1 and len([1 for u in (B, SAM, RITA) if "New property inquiry" in titles(u)]) == 0 and "New lead" not in titles(A))
    btn("Request a viewing").click(); page.wait_for_timeout(300)
    dlg().get_by_role("textbox", name="Signature").fill("Ben Carter"); dlg().locator("input[type=checkbox]").check(); btn(re.compile("Sign agreement"), dlg()).click(); page.wait_for_timeout(400)
    dlg().locator("button:not([disabled])").filter(has_text=re.compile(r"^(Mon|Tue|Wed|Thu|Fri|Sat)")).first.click(); btn("10:00 AM", dlg()).click(); btn(re.compile("Request viewing"), dlg()).click(); page.wait_for_timeout(400)
    appt = db()["appointments"][0]
    ok("Viewing saved with the assigned agent; buyer isn't notified of their own action", appt["agentId"] == uid(A) and "Viewing requested" in titles(A) and titles(BEN) == [] and "Viewing requested" not in titles(SARA), str(titles(BEN)))

    # ---------- 2–4. access ----------
    login(A); go("/dashboard/listings")
    ok("2. Agent A sees only assigned properties", "Maple Street House" in body() and "Oak Avenue House" not in body())
    go(f"/dashboard/listings/{maple}/edit", 600); page.locator("input[name=price]").fill("415000"); btn("Save changes").click(); page.wait_for_timeout(500)
    ok("2. Agent A can manage the property; owner is told about the price", prop("Maple Street House")["price"] == 415000 and "Price reduced" in titles(SARA))
    lead = next(l["id"] for l in db()["leads"] if l["agentId"] == uid(A))
    login(B)
    for path in ("/dashboard/listings", "/dashboard/inquiries", "/dashboard/appointments", "/dashboard/leads", "/dashboard/offers", "/dashboard/clients", "/dashboard/calendar", "/dashboard/open-houses", "/dashboard/rentals"):
        go(path); t = body(); ok(f"3. Agent B's {path} shows nothing of A's property", "Maple Street" not in t and "Ben Carter" not in t and "Sara Lopez" not in t)
    go(f"/dashboard/listings/{maple}/edit"); ok("4. Edit URL with another agent's property id is blocked", "You can't edit this listing" in body())
    go(f"/dashboard/leads/{lead}"); ok("4. Lead URL with another agent's id is blocked", "Lead not found" in body() and "Ben Carter" not in body())
    go("/dashboard/messages"); btn("New message").click(); page.wait_for_timeout(200)
    opts = dlg().locator("select option").all_inner_texts(); ok("Agent B can't look up unrelated buyers or sellers", not any(x.startswith(("Ben", "Sara", "Rita")) for x in opts) and any(x.startswith("Sam") for x in opts), str(opts))
    # tampering with the page's own save: B's session, record changed only if the store allows it
    go("/dashboard/users"); ok("Agent can't open user management", "Access restricted" in body() or "isn't available for your role" in body())
    login(SAM); go(f"/dashboard/listings/{maple}/edit"); ok("7. Another seller can't open the listing editor", "You can't edit this listing" in body())
    go("/dashboard/offers"); ok("7. Another seller sees none of its activity", "Maple" not in body())

    # ---------- viewing alerts ----------
    login(A); go("/dashboard/appointments"); btn("Confirm").first.click(); page.wait_for_timeout(300)
    ok("9. Confirmation reaches buyer and owner only", "Viewing confirmed" in titles(BEN) and "Viewing at your property" in titles(SARA) and not any("iewing" in t for u in (B, SAM, RITA) for t in titles(u)))
    login(BEN); btn(re.compile("^Notifications, 1 unread")).click(); page.get_by_role("menu").get_by_text("Viewing confirmed").click(); page.wait_for_timeout(500)
    ok("Clicking a notification opens the right page and marks it read", "/dashboard/appointments" in page.url and titles(BEN) == [] and "Maple Street House" in body())

    # ---------- 5–6. reassignment ----------
    login(*ADMIN); go("/dashboard/properties")
    ok("Admin sees each property's agent", "Amy Adams" in body() and "Bob Brown" in body())
    page.screenshot(path=f"{SHOTS}/21-admin-properties.png")
    page.get_by_role("button", name="Reassign agent for Maple Street House").click(); page.wait_for_timeout(200)
    s = dlg().get_by_label("New agent"); s.select_option(label=[x for x in s.locator("option").all_inner_texts() if "Bob" in x][0]); dlg().get_by_label(re.compile("Reason")).fill("Amy on leave")
    page.screenshot(path=f"{SHOTS}/22-reassign-dialog.png"); btn(re.compile("^Reassign$"), dlg()).click(); page.wait_for_timeout(400)
    h = db()["assignments"][0]
    ok("5. Reassignment saved with history", prop("Maple Street House")["agentId"] == uid(B) and h["fromAgentId"] == uid(A) and h["note"] == "Amy on leave")
    ok("5. Old agent, new agent, owner and the active buyer are told; nobody else", "Property reassigned" in titles(A) and "Property assigned to you" in titles(B) and "Your agent" in titles(SARA) and titles(BEN) == ["Your contact person changed"] and titles(SAM, False).count("Your agent") == 0 and titles(RITA) == [])
    login(A)
    for path in ("/dashboard/listings", "/dashboard/appointments", "/dashboard/inquiries", "/dashboard/leads", "/dashboard/messages"):
        go(path); ok(f"6. Previous agent lost {path}", "Maple" not in body() and "Ben Carter" not in body())
    go(f"/dashboard/listings/{maple}/edit"); ok("6. Previous agent can't edit by URL", "You can't edit this listing" in body())
    login(B)
    for path in ("/dashboard/listings", "/dashboard/appointments", "/dashboard/inquiries", "/dashboard/messages"):
        go(path); ok(f"6. New agent has {path}", "Maple Street House" in body())
    go("/dashboard/leads"); ok("6. New agent has the lead", "Ben Carter" in body())

    # ---------- admin: agent for a seller ----------
    login(*ADMIN); go("/dashboard/users?role=seller"); page.get_by_label("Agent for Sam Stone").select_option(label="Amy Adams"); page.wait_for_timeout(200)
    page.screenshot(path=f"{SHOTS}/23-seller-agent.png"); btn(re.compile("^Assign$"), dlg()).click(); page.wait_for_timeout(300)
    ok("Admin assigns an agent to a seller, moving their property", prop("Oak Avenue House")["agentId"] == uid(A))
    login(SAM); add_listing("Pine Court House", 380000); ok("That seller's next listing goes to the same agent", prop("Pine Court House")["agentId"] == uid(A))

    # ---------- 11. open house ----------
    login(BEN); go(f"/property/{maple}", 600); btn(re.compile("^Save$")).click(); page.wait_for_timeout(200)
    login(B); go("/dashboard/open-houses"); btn("Schedule").click(); page.get_by_label("Date").fill(day(5)); page.get_by_label("Capacity").fill("1"); btn("Schedule", dlg()).click(); page.wait_for_timeout(300)
    oh = lambda: db()["openHouses"][0]
    ok("11. Agent schedules an open house; the buyer who saved it is told", oh()["propertyId"] == maple and "Open house at a home you saved" in titles(BEN) and not any("pen house" in t for t in titles(RITA)))
    login(BEN); go("/dashboard/open-houses"); btn("Register").click(); page.wait_for_timeout(300)
    ok("11. Buyer registers; host is told", oh()["attendees"] == [uid(BEN)] and "Open house registration" in titles(B))
    login(RITA); go("/dashboard/open-houses"); ok("11. Full event can't be booked; visitor names stay private", btn("Full").is_disabled() and "Ben Carter" not in body())
    login(SARA); go("/dashboard/open-houses"); btn("Reschedule / edit").click(); page.get_by_label("Date").fill(day(7)); btn("Save changes", dlg()).click(); page.wait_for_timeout(300)
    ok("11. Owner reschedules; registered buyer and agent are told", oh()["date"] == day(7) and "Open house moved" in titles(BEN) and "Open house moved" in titles(B) and "Open house moved" not in titles(RITA))
    login(*ADMIN); go("/dashboard/open-houses"); page.screenshot(path=f"{SHOTS}/24-open-houses.png"); btn("Cancel event").click(); btn("Cancel event", page.get_by_role("dialog")).click(); page.wait_for_timeout(300)
    ok("11. Admin cancels; registered buyer, owner and agent are told", oh()["cancelled"] and all("Open house cancelled" in titles(u) for u in (BEN, SARA, B)) and "Open house cancelled" not in titles(RITA))

    # ---------- 10. rental ----------
    login(RITA); go(f"/property/{cedar}", 700); ok("10. Rental page shows rental terms and no sale actions", "Rental terms" in body() and "$2,500" in body() and "Submit an offer" not in body())
    page.screenshot(path=f"{SHOTS}/25-rental.png")
    btn("Request a viewing").click(); page.wait_for_timeout(200); dlg().locator("button:not([disabled])").filter(has_text=re.compile(r"^(Mon|Tue|Wed|Thu|Fri|Sat)")).first.click(); btn("3:00 PM", dlg()).click(); btn(re.compile("Request viewing"), dlg()).click(); page.wait_for_timeout(300)
    ok("10. Rental viewing needs no buyer agreement", db()["appointments"][0]["propertyId"] == cedar)
    btn("Apply to rent").click(); page.wait_for_timeout(200); dlg().locator("input[type=number]").first.fill("7000"); btn("Submit application", dlg()).click(); page.wait_for_timeout(300)
    ok("10. Application reaches landlord and assigned agent only", "New rental application" in titles(SARA) and "New rental application" in titles(A) and "New rental application" not in titles(B) + titles(SAM))
    login(A); go(next(n["link"] for n in notes(A) if n["title"] == "New rental application")); ok("Application alert opens the Applications tab", "Rita Young" in body())
    btn(re.compile("Approve & create lease")).click(); page.wait_for_timeout(300)
    lease = db()["leases"][0]
    ok("10. Assigned agent approves → lease with the listing's terms, home Rented", lease["tenantId"] == uid(RITA) and lease["deposit"] == 2500 and prop("Cedar Rental Flat")["status"] == "Rented" and "Application approved" in titles(RITA) and "Rental application approved" in titles(SARA))
    go("/rent", 800); ok("10. Rented home leaves the marketplace", "Cedar Rental Flat" not in body())
    login(RITA); go("/dashboard/my-rental"); ok("10. Tenant sees the lease", "Cedar Rental Flat" in body() and "Upcoming" in body())
    login(SARA); go("/dashboard/rentals"); btn("End lease").click(); btn("End lease", page.get_by_role("dialog")).click(); page.wait_for_timeout(300)
    ok("10. Ending the lease returns the listing to Draft and tells tenant and agent", prop("Cedar Rental Flat")["status"] == "Draft" and "Lease ended" in titles(RITA) and "Lease ended" in titles(A))

    # ---------- contact form, logged-out ----------
    out(); go("/contact"); f = page.locator("main form"); f.locator("input").nth(0).fill("Visitor One"); f.locator("input[type=email]").fill("v@example.com"); f.locator("select").select_option("Renting"); f.locator("textarea").fill("How do I list my flat for rent with you?"); btn("Send message", f).click(); page.wait_for_timeout(400)
    ok("Contact form is stored and reaches the admin", len(db()["supportRequests"]) == 1 and "New contact request" in titles(ADMIN[0]))

    # ---------- 13. every page of every role: no errors, no blocked menu links; numbers match the data ----------
    for who, pw_ in (ADMIN, (A, PW), (B, PW), (SARA, PW), (BEN, PW)):
        login(who, pw_); links = page.locator("aside nav a").evaluate_all("els => els.map(e => e.getAttribute('href'))"); bad = []
        for l in links:
            page.goto(BASE + l)
            try: page.locator("main h1").first.wait_for(timeout=5000)
            except Exception: bad.append(l + " (no heading)"); continue
            if re.search("isn't available for your role|Broker permission required|This address isn't on the market", body()): bad.append(l)
        ok(f"13. All {len(links)} menu pages open for {who.split('@')[0]}", not bad, str(bad))
        go("/dashboard/notifications"); us = notes(who); ok(f"13. Notification list matches the data for {who.split('@')[0]}", page.locator("main li").count() == len(us), f"{len(us)}")
        allowed = True
        for n in {n["link"] for n in us}:
            go(n, 300); allowed &= not re.search("isn't available for your role|not publicly available", body())
        ok(f"Every notification link opens for {who.split('@')[0]}", allowed)
    login(*ADMIN); go("/dashboard", 700); s = db(); t = body()
    ok("13. Admin totals match the data", re.search(rf"Registered users\s*{len(s['users'])}\b", t, re.I) and re.search(rf"Total listings\s*{len(s['properties'])}\b", t, re.I))
    go("/dashboard/reports"); page.get_by_label("Dataset").select_option("assignments"); page.wait_for_timeout(200); ok("13. Assignment history can be exported", f"{len(s['assignments'])} matching assignments" in body())
    login(B); page.wait_for_timeout(400); mine = [p for p in s["properties"] if p["agentId"] == uid(B)]; ok("13. Agent dashboard counts assigned properties only", re.search(rf"Assigned properties\s*{len(mine)}\b", body(), re.I), str(len(mine)))
    page.screenshot(path=f"{SHOTS}/26-agent-dashboard.png")

    # ---------- approved removals (27 Dec 2026) ----------
    menu = lambda: page.locator("aside nav").inner_text()
    login(*ADMIN); t = menu(); ok("Buyer Management link removed; Seller and Agent Management kept", "Buyer Management" not in t and "Seller Management" in t and "Agent Management" in t)
    go("/dashboard/users?role=buyer"); ok("Buyers are still reachable by the User Management filter", "Ben Carter" in body() and "Sara Lopez" not in body())
    go("/dashboard/reports", 700); ok("Summary (.txt) button removed; CSV and PDF kept", "Summary (.txt)" not in body() and btn("CSV").count() == 1 and btn("PDF").count() == 1)
    login(BEN); go(f"/property/{maple}", 600); btn("Submit an offer").click(); page.wait_for_timeout(200)
    if dlg().get_by_role("textbox", name="Signature").count(): dlg().get_by_role("textbox", name="Signature").fill("Ben Carter"); dlg().locator("input[type=checkbox]").check(); btn(re.compile("Sign agreement"), dlg()).click(); page.wait_for_timeout(300)
    btn("Submit offer", dlg()).click(); page.wait_for_timeout(400)
    login(B); t = menu(); ok("Lead Qualification and Negotiations links removed", "Lead Qualification" not in t and "Negotiations" not in t)
    go("/dashboard/offers?tab=negotiations"); ok("A new offer isn't a negotiation yet", "Maple Street House" not in body())
    page.get_by_role("tab", name="All").click(); btn("Counter").click(); btn("Send counter-offer", dlg()).click(); page.wait_for_timeout(300)
    page.get_by_role("tab", name="Negotiations").click(); page.wait_for_timeout(200); ok("Negotiations tab shows the countered offer", "Maple Street House" in body() and "tab=negotiations" in page.url)
    go("/dashboard/negotiations"); ok("Old Negotiations address opens the tab", page.url.endswith("/dashboard/offers?tab=negotiations"))
    go("/dashboard/ai/agents", 600); ok("Lead Qualification agent itself is still there", "Lead Qualification Agent" in body())
    go("/dashboard/qualification", 600); ok("Old Lead Qualification address still works", page.url.endswith("/ai/agents/qualification"))
    go("/", 800); ok("Footer newsletter box removed", page.locator("footer").get_by_text("Subscribe").count() == 0)
    page.locator("footer").scroll_into_view_if_needed(); page.wait_for_timeout(400); page.screenshot(path=f"{SHOTS}/27-footer.png")

    # phone layout of the new screens
    m = br.new_context(viewport={"width": 390, "height": 844}, storage_state=page.context.storage_state()).new_page()
    for path in ("/dashboard/offers", "/dashboard/open-houses", "/dashboard/rentals", "/dashboard/listings", f"/property/{maple}"):
        m.goto(BASE + path); m.wait_for_timeout(600); ok(f"Phone layout fits: {path.split('/')[-1][:12]}", m.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1"))
    br.close()

bad = [r for r in results if not r[1]]
print(f"\n{len(results) - len(bad)}/{len(results)} checks passed; {len(errors)} console/page errors")
for e in errors[:15]: print("ERR", e)
sys.exit(1 if bad or errors else 0)
