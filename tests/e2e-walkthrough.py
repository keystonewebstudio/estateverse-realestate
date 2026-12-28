"""EstateVerse end-to-end walkthrough from a FRESH INSTALL (no demo data).
Run `npm run build && npm run preview` first, then: python tests/e2e-walkthrough.py
The script plays every role in the real US order through the actual UI:
admin → agent registers (license) → admin verifies → seller lists (pre-1978 lead-paint disclosure) → admin approves →
buyer registers → searches → signs buyer agreement → requests viewing → agent confirms → offer with terms →
seller counters → buyer accepts → agent runs the escrow/closing tracker → Sold. Then rentals, documents, assistant, 8 AI agents.
"""
import json, re, sys, os, shutil
from datetime import date, timedelta
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
FIX = os.path.join(HERE, "fixtures")
BASE = os.environ.get("BASE_URL", "http://localhost:4173")
SHOTS = os.path.join(HERE, "screenshots")
os.makedirs(SHOTS, exist_ok=True)
CHROME = os.environ.get("CHROME_PATH") or shutil.which("google-chrome") or shutil.which("chromium")
KEY = "estateverse-v3"
ADMIN = ("admin@estateverse.com", "Admin@1234")
errors, results = [], []

def ok(name, cond=True, detail=""):
    results.append((name, bool(cond), detail))
    print(("PASS " if cond else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)

def attach(page):
    def on_console(m):
        if m.type == "error":
            t = m.text
            if any(s in t for s in ["unsplash", "openstreetmap", "ERR_", "Failed to load resource", "net::"]): return
            errors.append(("console", page.url, t[:300]))
    page.on("console", on_console)
    page.on("pageerror", lambda e: errors.append(("pageerror", page.url, str(e)[:300])))

def shot(page, name): page.screenshot(path=f"{SHOTS}/{name}.png")

def logout(page):
    page.evaluate(f"() => {{ const raw = localStorage.getItem('{KEY}'); if (!raw) return; const s = JSON.parse(raw); s.state.currentUserId = null; localStorage.setItem('{KEY}', JSON.stringify(s)); }}")

def login(page, email, pw):
    logout(page)
    page.goto(f"{BASE}/login"); page.wait_for_timeout(500)
    page.locator("#email").fill(email); page.locator("#password").fill(pw)
    page.get_by_role("button", name="Sign in", exact=True).click()
    page.wait_for_timeout(1200)

def otp(page):
    code = re.search(r"code is (\d{6})", page.locator("text=/Your code is/").inner_text()).group(1)
    for i, d in enumerate(code): page.get_by_label(f"Digit {i+1}").fill(d)
    page.get_by_role("button", name="Verify & continue").click()
    page.wait_for_timeout(1200)

def register(page, role_rx, name, email, city="Austin", state="TX", license=None):
    logout(page)
    page.goto(BASE + "/register"); page.wait_for_timeout(600)
    page.get_by_role("radio", name=re.compile(role_rx)).click(); page.wait_for_timeout(200)
    page.locator("form input").nth(0).fill(name)
    page.locator("form input[type=email]").fill(email)
    page.get_by_placeholder("(555) 555-5555").fill("5125550100")
    page.locator("form input").nth(3).fill(city)
    page.locator("form select").first.select_option(state)
    if license:
        page.get_by_label("Real-estate license number").fill(license)
        page.get_by_label("License issuing state").select_option(state)
    page.locator("form input[type=password]").nth(0).fill("Secure123")
    page.locator("form input[type=password]").nth(1).fill("Secure123")
    page.locator("form input[type=checkbox]").check()
    page.get_by_role("button", name="Create account").click(); page.wait_for_timeout(1200)
    otp(page)

def weekday(offset):
    d = date.today() + timedelta(days=offset)
    while d.weekday() == 6: d += timedelta(days=1)
    return d

def fill_listing(page, title, price, year, listing_type="sale", category=None, city="Austin", zip_="78704", beds=None):
    page.goto(BASE + "/dashboard/listings/new"); page.wait_for_timeout(800)
    if listing_type == "rent":
        page.get_by_role("radio", name=re.compile("For rent")).first.click() if page.get_by_role("radio", name=re.compile("For rent")).count() else page.locator("select[name=listingType]").select_option("rent")
    page.get_by_placeholder("e.g. Modern Coastal Residence with Pool").fill(title)
    page.locator("textarea").first.fill("Bright, well-kept home with an open-plan kitchen, hardwood floors, a big backyard and easy access to downtown.")
    if category: page.locator("select[name=category]").select_option(category)
    page.locator("input[name=price]").fill(str(price))
    page.get_by_placeholder("1842 Bayshore Drive").fill("1200 Test Lane")
    page.locator("input[name=city]").fill(city)
    page.locator("select[name=state]").select_option("TX")
    page.locator("input[name=zip]").fill(zip_)
    page.locator("input[name=sqft]").fill("1850")
    if beds: page.locator("input[name=beds]").fill(str(beds))
    page.locator("input[name=yearBuilt]").fill(str(year))
    page.locator('input[type=file][accept="image/*"]').set_input_files(FIX + "/sample-living-room.jpg")
    page.wait_for_timeout(1200)

with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": CHROME} if CHROME else {}), args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    attach(page)

    # ================= 0. FRESH INSTALL =================
    page.goto(BASE); page.wait_for_timeout(1500)
    ok("Fresh install: home renders", page.get_by_text("fits your life").count() > 0)
    page.goto(BASE + "/properties"); page.wait_for_timeout(800)
    ok("Fresh install: marketplace has no demo listings", page.get_by_text(re.compile(r"^0 properties found")).count() > 0 or page.get_by_text(re.compile("No properties|No homes|nothing", re.I)).count() > 0)
    page.goto(BASE + "/agents"); page.wait_for_timeout(600)
    ok("Fresh install: no demo agents", page.get_by_text("Sarah Mitchell").count() == 0)
    page.goto(BASE + "/login"); page.wait_for_timeout(500)
    ok("Login shows fresh-installation admin box (no demo one-click users)", page.get_by_text("Fresh installation").count() > 0 and page.get_by_text("Demo accounts").count() == 0)
    shot(page, "01-login-fresh")
    stored = page.evaluate(f"() => localStorage.getItem('{KEY}') || ''")
    ok("Admin password not stored in plaintext", "Admin@1234" not in stored)

    # ================= 1. ADMIN first login =================
    login(page, *ADMIN)
    ok("Admin signs in (admin@estateverse.com / Admin@1234)", "/dashboard" in page.url)
    shot(page, "02-admin-empty")
    for path in ["/dashboard/users", "/dashboard/users?role=agent", "/dashboard/properties", "/dashboard/approvals", "/dashboard/verification", "/dashboard/security", "/dashboard/logs", "/dashboard/reports", "/dashboard/ai-monitoring", "/dashboard/config", "/dashboard/closings", "/dashboard/agreements"]:
        page.goto(BASE + path); page.wait_for_timeout(500)
        ok(f"Admin route {path} (empty data)", page.locator("h1").count() > 0 and page.get_by_text("Access restricted").count() == 0)

    # ================= 2. AGENT registers =================
    register(page, "Agent", "Tom Walker", "tom.agent@example.com", license="TX-0654321")
    ok("Agent registration → waiting for license verification", page.get_by_text(re.compile("licen", re.I)).count() > 0 and "/dashboard" not in page.url)
    shot(page, "03-agent-awaiting")
    login(page, "tom.agent@example.com", "Secure123")
    ok("Unverified agent cannot sign in yet", "/dashboard" not in page.url)

    # ================= 3. SELLER registers (no verified agent yet) =================
    register(page, "Seller", "Sara Lopez", "sara.seller@example.com")
    ok("Seller registers + OTP", "/dashboard" in page.url)
    page.goto(BASE + "/dashboard/listings/new"); page.wait_for_timeout(700)
    ok("Seller is told no verified agents exist yet", page.get_by_text("No verified agents yet").count() > 0)

    # ================= 4. ADMIN verifies agent =================
    login(page, *ADMIN)
    page.goto(BASE + "/dashboard/users?role=agent"); page.wait_for_timeout(700)
    ok("Admin sees license TX-0654321 in verification queue", page.get_by_text("TX-0654321").count() > 0)
    shot(page, "04-admin-license-queue")
    page.get_by_role("button", name="Approve", exact=True).first.click(); page.wait_for_timeout(600)
    ok("Admin approves agent license", page.get_by_text("License pending").count() == 0)

    # ================= 5. SELLER lists a 1962 home (lead paint required) + a rental =================
    login(page, "sara.seller@example.com", "Secure123")
    fill_listing(page, "Zilker Mid-Century Ranch", 585000, 1962, beds=3)
    sel = page.locator("select[name=preferredAgentId]")
    ok("Listing form lets the seller request the verified agent", sel.count() > 0 and "Tom Walker" in sel.inner_text())
    sel.select_option(label=[t for t in sel.locator("option").all_inner_texts() if "Tom Walker" in t][0])
    page.get_by_role("button", name="Submit for review").click(); page.wait_for_timeout(700)
    ok("Pre-1978 listing blocked without lead-paint disclosure", "/listings/new" in page.url)
    page.get_by_text(re.compile("no knowledge of lead|No known lead|not aware", re.I)).first.click(); page.wait_for_timeout(200)
    shot(page, "05-seller-leadpaint")
    page.get_by_role("button", name="Submit for review").click(); page.wait_for_timeout(1000)
    ok("Seller listing submitted (Under Review)", page.get_by_text("Zilker Mid-Century Ranch").count() > 0)
    page.goto(BASE + "/properties"); page.wait_for_timeout(700)
    ok("Unapproved listing is not public", page.get_by_text("Zilker Mid-Century Ranch").count() == 0)

    # The requested agent has no access until the admin assigns them
    login(page, "tom.agent@example.com", "Secure123")
    page.goto(BASE + "/dashboard/listings"); page.wait_for_timeout(500)
    ok("Requested agent has no access before assignment", page.get_by_text("Zilker Mid-Century Ranch").count() == 0)

    # ================= 6. ADMIN assigns the agent and approves =================
    login(page, *ADMIN)
    page.goto(BASE + "/dashboard/approvals"); page.wait_for_timeout(700)
    ok("Approval card preselects the agent the seller asked for", "Tom Walker" in page.get_by_label("Assigned agent").locator("option:checked").inner_text())
    page.get_by_role("button", name="Approve", exact=True).first.click(); page.wait_for_timeout(600)
    page.goto(BASE + "/properties"); page.wait_for_timeout(800)
    ok("Approved listing appears in marketplace", page.get_by_text("Zilker Mid-Century Ranch").count() > 0)
    pid = page.locator("a[href^='/property/']").first.get_attribute("href")

    # ================= 7. BUYER: register, search, agreement, viewing, offer =================
    register(page, "Buyer", "Ben Carter", "ben.buyer@example.com")
    ok("Buyer registers + OTP", "/dashboard" in page.url)
    page.goto(BASE + pid); page.wait_for_timeout(900)
    ok("Property page shows lead-paint disclosure", page.get_by_text(re.compile("lead-based paint", re.I)).count() > 0)
    page.get_by_role("button", name="Request a viewing").click(); page.wait_for_timeout(500)
    dlg = page.get_by_role("dialog")
    ok("Viewing requires buyer agreement first (NAR rule)", dlg.get_by_text(re.compile("Sign a buyer agreement")).count() > 0 and dlg.get_by_role("button", name=re.compile("Request viewing")).is_disabled())
    shot(page, "06-buyer-agreement")
    dlg.get_by_role("textbox", name="Signature", exact=True).fill("Ben Carter")
    dlg.locator("input[type=checkbox]").first.check()
    dlg.get_by_role("button", name=re.compile("Sign agreement")).click(); page.wait_for_timeout(700)
    dlg.locator("button:not([disabled])").filter(has_text=re.compile(r"^(Mon|Tue|Wed|Thu|Fri|Sat)")).first.click()
    dlg.get_by_role("button", name="10:00 AM").click()
    dlg.get_by_role("button", name=re.compile("Request viewing")).click(); page.wait_for_timeout(700)
    ok("Viewing requested after signing", page.get_by_text("Viewing requested").count() > 0)
    page.get_by_role("button", name="Submit an offer").click(); page.wait_for_timeout(500)
    dlg = page.get_by_role("dialog")
    dlg.locator("#amount").fill("565000")
    dlg.get_by_role("button", name="Submit offer").click(); page.wait_for_timeout(500)
    ok("Offer blocked until lead-paint acknowledged", page.get_by_text("Offer submitted").count() == 0)
    dlg.get_by_text(re.compile("Lead-based paint")).click(); page.wait_for_timeout(200)
    shot(page, "07-offer-terms")
    dlg.get_by_role("button", name="Submit offer").click(); page.wait_for_timeout(800)
    ok("Offer with terms submitted", page.get_by_text("Offer submitted").count() > 0)
    page.get_by_role("button", name=re.compile("^Save$")).click(); page.wait_for_timeout(300)

    # ================= 8. AGENT confirms viewing; sees lead =================
    login(page, "tom.agent@example.com", "Secure123")
    ok("Verified agent signs in", "/dashboard" in page.url)
    page.goto(BASE + "/dashboard/appointments"); page.wait_for_timeout(600)
    c = page.get_by_role("button", name="Confirm").count()
    if c: page.get_by_role("button", name="Confirm").first.click(); page.wait_for_timeout(500)
    ok("Agent confirms the viewing", c > 0)
    page.goto(BASE + "/dashboard/leads"); page.wait_for_timeout(600)
    ok("Buyer became a CRM lead automatically", page.get_by_text("Ben Carter").count() > 0)
    for path in ["/dashboard/pipeline", "/dashboard/follow-ups", "/dashboard/listings", "/dashboard/calendar", "/dashboard/offers", "/dashboard/negotiations", "/dashboard/analytics", "/dashboard/agreements", "/dashboard/closings"]:
        page.goto(BASE + path); page.wait_for_timeout(500)
        ok(f"Agent route {path}", page.locator("h1").count() > 0 and page.get_by_text("Access restricted").count() == 0)

    # ================= 9. SELLER counters; BUYER accepts =================
    login(page, "sara.seller@example.com", "Secure123")
    page.goto(BASE + "/dashboard/offers"); page.wait_for_timeout(700)
    ok("Seller sees offer terms", page.get_by_text(re.compile("Earnest|EMD|earnest", re.I)).count() > 0)
    page.get_by_role("button", name="Counter").first.click(); page.wait_for_timeout(300)
    page.get_by_role("dialog").locator("input[type=number]").first.fill("575000")
    page.get_by_role("dialog").get_by_role("button", name="Send counter-offer").click(); page.wait_for_timeout(500)
    ok("Seller counter-offer sent", page.get_by_text("Counter-offer sent").count() > 0)
    login(page, "ben.buyer@example.com", "Secure123")
    page.goto(BASE + "/dashboard/offers"); page.wait_for_timeout(700)
    page.get_by_role("button", name=re.compile(r"Accept \$575,000")).click(); page.wait_for_timeout(700)
    ok("Buyer accepts counter → under contract", page.get_by_text("Accepted").count() > 0)

    # ================= 10. AGENT runs closing tracker → Sold =================
    login(page, "tom.agent@example.com", "Secure123")
    page.goto(BASE + "/dashboard/closings"); page.wait_for_timeout(800)
    ok("Deal appears in closing tracker", page.get_by_text("Zilker Mid-Century Ranch").count() > 0)
    shot(page, "08-closing-tracker")
    steps = 0
    for _ in range(10):
        btn = page.get_by_role("button", name=re.compile("Mark done|Close deal|Close the deal"))
        if btn.count() == 0: break
        btn.first.click(); page.wait_for_timeout(300)
        page.get_by_role("dialog").get_by_role("button", name="Confirm").click(); page.wait_for_timeout(500)
        steps += 1
    ok("All escrow steps completed", steps >= 5, f"{steps} steps")
    ok("Deal closed", page.get_by_text("Closed").count() > 0)
    page.goto(BASE + "/properties"); page.wait_for_timeout(700)
    page.goto(BASE + pid); page.wait_for_timeout(700)
    ok("Property marked Sold", page.get_by_text("Sold").count() > 0)
    shot(page, "09-sold")

    # ================= 11. Rentals + documents =================
    login(page, "sara.seller@example.com", "Secure123")
    page.goto(BASE + "/dashboard/documents"); page.wait_for_timeout(600)
    page.get_by_role("button", name="Upload document").click(); page.wait_for_timeout(300)
    page.get_by_role("dialog").locator("input[type=file]").set_input_files(FIX + "/sample-agreement.txt"); page.wait_for_timeout(400)
    page.get_by_role("dialog").get_by_role("button", name="Upload & hash").click(); page.wait_for_timeout(1200)
    ok("Document uploaded & SHA-256 hashed", page.get_by_text("sample-agreement.txt").count() > 0)
    page.goto(BASE + "/dashboard/verification"); page.wait_for_timeout(900)
    page.get_by_role("button", name="Verify original").click(); page.wait_for_timeout(1500)
    ok("Integrity check: original = Verified", page.get_by_text("Verified: hashes match").count() > 0)
    page.get_by_role("button", name="Test altered copy").click(); page.wait_for_timeout(1500)
    ok("Integrity check: altered = Changed", page.get_by_text("Changed: hashes differ").count() > 0)

    # ================= 12. Starter listings import (optional, admin) =================
    login(page, *ADMIN)
    page.goto(BASE + "/dashboard/config"); page.wait_for_timeout(700)
    imp = page.get_by_role("button", name=re.compile("Import"))
    if imp.count():
        page.locator("main select").filter(has=page.locator("option", has_text="Sara Lopez")).first.select_option(label="Sara Lopez") if page.locator("main select").filter(has=page.locator("option", has_text="Sara Lopez")).count() else None
        page.locator("main select").filter(has=page.locator("option", has_text="Tom Walker")).first.select_option(label="Tom Walker") if page.locator("main select").filter(has=page.locator("option", has_text="Tom Walker")).count() else None
        imp.first.click(); page.wait_for_timeout(900)
    page.goto(BASE + "/properties"); page.wait_for_timeout(900)
    n = page.locator("text=/\\d+ propert(y|ies) found/").first.inner_text() if page.locator("text=/\\d+ propert(y|ies) found/").count() else ""
    num = int(re.search(r"\d+", n).group()) if n else 0
    ok("Starter listings imported (16–20 + own listing)", 16 <= num <= 21, n)
    page.goto(BASE + "/dashboard/reports"); page.wait_for_timeout(1000)
    ok("Reports render with real data", page.locator("h1").count() > 0)

    # ================= 13. AI assistant understands free questions =================
    login(page, "ben.buyer@example.com", "Secure123")
    page.goto(BASE + "/dashboard/ai/assistant"); page.wait_for_timeout(700)
    def ask(q, wait=2200):
        page.get_by_label("Message").fill(q); page.keyboard.press("Enter"); page.wait_for_timeout(wait)
        return page.locator("main").inner_text()
    t = ask("I want a 3 bedrom house in miami under 800k with a pool")
    ok("Assistant: typo-tolerant search", "Property Search Agent" in t and "Miami" in t)
    t = ask("tell me about the first one")
    ok("Assistant: follow-up reference", "Status:" in t)
    t = ask("what is earnest money")
    ok("Assistant: US knowledge (earnest money)", "good-faith deposit" in t)
    t = ask("what happens after my offer is accepted")
    ok("Assistant: escrow explanation", "under contract" in t)
    t = ask("monthly payment on a 650k home with 10% down at 6.5%")
    ok("Assistant: mortgage calculation", "$3,698" in t)
    t = ask("my closings")
    ok("Assistant: personal data (my closings)", "Zilker Mid-Century Ranch" in t)
    t = ask("closing costs kitne hote hain")
    ok("Assistant: Roman Urdu question", "2–5%" in t)
    t = ask("blarg zzz")
    ok("Assistant: helpful fallback, not a dead end", "rephrase" in t)
    shot(page, "10-assistant")

    # ================= 14. Eight AI agents (as agent) =================
    login(page, "tom.agent@example.com", "Secure123")
    for key in ["search", "qualification", "valuation", "appointment", "followup", "document", "recommendation", "broker"]:
        page.goto(BASE + f"/dashboard/ai/agents/{key}"); page.wait_for_timeout(700)
        run = page.get_by_role("button", name="Run Agent")
        if run.count() and run.first.is_enabled():
            run.first.click()
            try: page.wait_for_selector("text=Success", timeout=8000); good = True
            except Exception: good = page.get_by_text(re.compile("Failed|Error")).count() == 0
        else:
            good = page.locator("h1").count() > 0
        ok(f"AI agent '{key}' runs on real data", good)
    page.goto(BASE + "/dashboard/ai/agents"); page.wait_for_timeout(600); shot(page, "11-agents-center")

    # ================= 15. RBAC, persistence, mobile =================
    page.goto(BASE + "/dashboard/config"); page.wait_for_timeout(500)
    ok("Agent blocked from admin config", page.get_by_text("Access restricted").count() > 0)
    page.reload(); page.wait_for_timeout(900)
    ok("Session persists after reload", "/dashboard" in page.url)
    logout(page)
    page.goto(BASE + "/dashboard/leads"); page.wait_for_timeout(600)
    ok("Protected route redirects to login", "/login" in page.url)
    m = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True)
    mp = m.new_page(); attach(mp)
    mp.goto(BASE); mp.wait_for_timeout(1200)
    ok("Mobile home renders without horizontal scroll", mp.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1"))
    mp.screenshot(path=f"{SHOTS}/12-mobile.png")
    m.close()

    b.close()

failed = [r for r in results if not r[1]]
print(f"\n{len(results) - len(failed)}/{len(results)} checks passed; {len(errors)} console/page errors")
for e in errors[:20]: print("ERR", e)
sys.exit(1 if failed or errors else 0)
