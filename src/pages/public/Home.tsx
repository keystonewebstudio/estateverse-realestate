import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  Building,
  Building2,
  Calculator,
  CalendarCheck2,
  Castle,
  Fingerprint,
  Home as HomeIcon,
  KeyRound,
  LineChart,
  MapPin,
  ScanEye,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Warehouse,
  Users,
  Workflow,
} from "lucide-react";
import { toast } from "sonner";
import { usePublicProperties, useStore } from "@/store/useStore";
import { PropertyCard } from "@/components/property/PropertyCard";
import { SmartImage } from "@/components/ui/SmartImage";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { Avatar, Badge, Segmented } from "@/components/ui/misc";
import { CITY_IMAGES, HERO_IMAGE } from "@/data/images";
import { cn, plural } from "@/lib/utils";
import { isWorkingAgent } from "@/lib/permissions";
import "./Home.css";

// sections fade in on scroll
const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.6, ease: [0.2, 0.8, 0.2, 1] as const },
};

function SectionHead({
  eyebrow,
  title,
  sub,
  action,
}: {
  eyebrow: string;
  title: string;
  sub?: string;
  action?: React.ReactNode;
}) {
  return (
    <motion.div
      {...fadeUp}
      className="section-head-stack"
    >
      <div className="max-w-2xl">
        <p className="home-eyebrow">{eyebrow}</p>
        <h2 className="section-head-heading">
          {title}
        </h2>
        {sub && <p className="section-head-note">{sub}</p>}
      </div>
      {action}
    </motion.div>
  );
}

function HeroSearch() {
  const nav = useNavigate();
  const [mode, setMode] = useState<"buy" | "rent" | "sell">("buy");
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [max, setMax] = useState("");
  const go = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "sell") return nav("/sell");
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (type) p.set("type", type);
    if (max) p.set("max", max);
    nav(`/${mode}?${p.toString()}`);
  };
  return (
    <div className="hero-search-box">
      <div className="hero-search-row">
        <div className="hero-search-box-2">
          {(["buy", "rent", "sell"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={cn(
                "hero-search-btn",
                mode === m ? "hero-search-btn-on" : "hero-search-btn-off",
              )}
            >
              {mode === m && (
                <motion.span
                  layoutId="hero-mode"
                  className="hero-search-label"
                />
              )}
              <span className="relative">{m}</span>
            </button>
          ))}
        </div>
        <Link
          to="/ai-assistant"
          className="hero-search-try-ai-natural-link"
        >
          <Sparkles className="size-3.5" /> Try AI natural-language search
        </Link>
      </div>
      <form
        onSubmit={go}
        className="hero-search-form"
      >
        <label className="hero-search-label-2">
          <MapPin className="hero-search-map-pin-icon" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={
              mode === "sell"
                ? "Your property address"
                : "City, neighborhood or ZIP code"
            }
            className="h-12 border-0 px-0 focus:ring-0"
            aria-label="Location"
          />
        </label>
        <Select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="h-12 border-0 surface-2"
          aria-label="Property type"
          disabled={mode === "sell"}
        >
          <option value="">Any type</option>
          {["House", "Condo", "Townhouse", "Apartment", "Villa", "Loft"].map(
            (t) => (
              <option key={t}>{t}</option>
            ),
          )}
        </Select>
        <Select
          value={max}
          onChange={(e) => setMax(e.target.value)}
          className="h-12 border-0 surface-2"
          aria-label="Max price"
          disabled={mode === "sell"}
        >
          <option value="">Max price</option>
          {(mode === "rent"
            ? [2500, 3500, 5000, 7500]
            : [500000, 750000, 1000000, 2000000, 5000000]
          ).map((v) => (
            <option key={v} value={v}>
              ${v.toLocaleString("en-US")}
              {mode === "rent" ? "/mo" : ""}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="gold" size="lg" className="h-12 px-7">
          <Search /> {mode === "sell" ? "Get started" : "Search"}
        </Button>
      </form>
    </div>
  );
}

export default function Home() {
  const props = usePublicProperties();
  const users = useStore((s) => s.users);
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<"sale" | "rent">("sale");
  const featured = useMemo(
    () =>
      props
        .filter((p) => p.listingType === tab)
        .sort(
          (a, b) =>
            Number(!!b.featured) - Number(!!a.featured) || b.views - a.views,
        )
        .slice(0, 6),
    [props, tab],
  );
  const allAgents = users.filter(isWorkingAgent);
  const agents = allAgents.slice(0, 4);
  const liveCount = props.filter((p) => p.status === "Active").length;
  const isAdmin = useStore((s) => s.users.find((u) => u.id === s.currentUserId)?.role === "admin");
  const closedDeals = useStore(
    (s) => s.deals.filter((d) => d.status === "Closed").length,
  );
  const cityCounts = useMemo(
    () =>
      props.reduce<Record<string, number>>(
        (a, p) => ((a[p.city] = (a[p.city] ?? 0) + 1), a),
        {},
      ),
    [props],
  );
  const catCounts = useMemo(
    () =>
      props.reduce<Record<string, number>>(
        (a, p) => ((a[p.category] = (a[p.category] ?? 0) + 1), a),
        {},
      ),
    [props],
  );
  const cities = [
    "New York",
    "Miami",
    "Los Angeles",
    "San Francisco",
    "Chicago",
    "Austin",
    "Seattle",
    "Boston",
  ];

  return (
    <>
      {/* HERO */}
      <section className="home-ai-powered-brokerage-section">
        <motion.div
          className="home-overlay"
          initial={{ scale: reduce ? 1 : 1.08 }}
          animate={{ scale: 1 }}
          transition={{ duration: 2.2, ease: "easeOut" }}
        >
          <SmartImage
            src={HERO_IMAGE}
            alt="Modern luxury residence at dusk"
            className="home-image"
            eager
          />
        </motion.div>
        <div className="home-overlay-2" />
        <div className="home-overlay-3" />
        <div className="home-ai-powered-brokerage-container">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="home-ai-powered-brokerage-eyebrow"
          >
            <span className="home-label" /> AI-powered brokerage ·
            United States
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.8 }}
            className="home-find-home-title"
          >
            Find the home that{" "}
            <em className="home-fits-life-highlight">fits your life</em>, not
            just your search.
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45 }}
            className="home-estateverse-pairs-licensed-text"
          >
            EstateVerse pairs licensed American agents with eight specialised AI
            agents, so search, valuation, viewings, offers and document
            verification all happen in one place.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="mt-10"
          >
            <HeroSearch />
          </motion.div>
        </div>
      </section>

      {/* FEATURED */}
      <section className="home-section">
        <SectionHead
          eyebrow="Featured listings"
          title="Exceptional homes across America"
          sub="Hand-picked residences from our network of agents, from Biscayne Bay to Pacific Heights."
          action={
            <div className="home-row">
              <Segmented
                value={tab}
                onChange={setTab}
                options={[
                  { value: "sale", label: "For Sale" },
                  { value: "rent", label: "For Rent" },
                ]}
              />
              <Link
                to={tab === "sale" ? "/buy" : "/rent"}
                className={buttonVariants({ variant: "outline" })}
              >
                View all <ArrowRight />
              </Link>
            </div>
          }
        />
        <div className="home-grid">
          {featured.map((p, i) => (
            <PropertyCard key={p.id} property={p} index={i} />
          ))}
          {featured.length === 0 && (
            <div className="home-listed-yet-card">
              <p className="font-display text-2xl">
                No {tab === "sale" ? "homes for sale" : "rentals"} listed yet
              </p>
              <p className="home-listings-appear-here-note">
                Listings appear here once a seller lists a home with a verified
                agent and the administrator approves it.
              </p>
              <div className="home-row-2">
                {isAdmin && props.length === 0 && (
                  <Link to="/dashboard/config" className={buttonVariants()}>
                    Add 18 sample listings
                  </Link>
                )}
                <Link
                  to="/register?role=seller"
                  className={buttonVariants({ variant: "gold" })}
                >
                  List a property
                </Link>
                <Link
                  to="/register?role=agent"
                  className={buttonVariants({ variant: "outline" })}
                >
                  Join as an agent
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* LOCATIONS */}
      <section className="home-section-2">
        <SectionHead
          eyebrow="Popular locations"
          title="Explore top US markets"
          sub="Browse listings in the country's most in-demand metros."
        />
        <div className="home-grid-2">
          {cities.map((c, i) => (
            <motion.div
              key={c}
              {...fadeUp}
              transition={{ ...fadeUp.transition, delay: i * 0.05 }}
              className={cn(
                i === 0 && "home-box-on",
                i === 5 && "home-box-on-2",
              )}
            >
              <Link
                to={`/properties?city=${encodeURIComponent(c)}`}
                className="group home-properties-link"
              >
                <SmartImage
                  src={CITY_IMAGES[c]}
                  alt={`${c} skyline`}
                  className="home-image-2"
                />
                <div className="home-overlay-4" />
                <div className="home-properties-overlay">
                  <p className="font-display home-text">{c}</p>
                  <p className="home-properties-text">
                    {cityCounts[c] ? plural(cityCounts[c], "property", "properties") : "See homes"}
                  </p>
                </div>
                <span className="home-badge">
                  <ArrowRight className="size-4" />
                </span>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="home-section-2">
        <SectionHead eyebrow="Property categories" title="Every way to live" />
        <div className="home-grid-3">
          {[
            ["House", HomeIcon],
            ["Condo", Building2],
            ["Townhouse", Store],
            ["Apartment", Building],
            ["Villa", Castle],
            ["Loft", Warehouse],
          ].map(([name, Icon], i) => {
            const I = Icon as typeof HomeIcon;
            return (
              <motion.div
                key={name as string}
                {...fadeUp}
                transition={{ ...fadeUp.transition, delay: i * 0.05 }}
              >
                <Link
                  to={`/properties?type=${name}`}
                  className="group home-link"
                >
                  <span className="home-icon-box">
                    <I className="size-6" />
                  </span>
                  <span className="font-bold">{name as string}s</span>
                  <span className="home-label-2">
                    {catCounts[name as string] ? plural(catCounts[name as string], "listing") : "See homes"}
                  </span>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="home-how-estateverse-works-section">
        <div className="home-how-estateverse-works-container">
          <motion.div {...fadeUp} className="home-how-estateverse-works-box">
            <p className="home-how-estateverse-works-eyebrow">How EstateVerse works</p>
            <h2 className="home-from-first-search-heading">
              From first search to closing day, without the chaos
            </h2>
          </motion.div>
          <div className="home-grid-4">
            {[
              [
                Search,
                "Discover",
                "Describe what you want in plain English. Our search agent turns it into precise filters.",
              ],
              [
                CalendarCheck2,
                "Tour",
                "Book viewings against real agent availability. No double-bookings, instant confirmations.",
              ],
              [
                LineChart,
                "Negotiate",
                "Submit offers, receive counter-offers and track every step of the negotiation history.",
              ],
              [
                Fingerprint,
                "Verify & close",
                "Register documents with SHA-256 fingerprints and confirm they haven't been altered.",
              ],
            ].map(([Icon, t, d], i) => {
              const I = Icon as typeof Search;
              return (
                <motion.div
                  key={t as string}
                  {...fadeUp}
                  transition={{ ...fadeUp.transition, delay: i * 0.08 }}
                  className="home-box-2"
                >
                  <span className="font-display home-label-3">
                    0{i + 1}
                  </span>
                  <I className="home-icon" />
                  <h3 className="home-subheading">{t as string}</h3>
                  <p className="home-text-2">
                    {d as string}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* AI FEATURES */}
      <section className="home-section-2">
        <SectionHead
          eyebrow="AI-powered real estate"
          title="Eight specialised agents, working for you"
          sub="Every AI capability in this demonstration runs locally in your browser with transparent, deterministic logic, clearly labelled as a simulation."
          action={
            <Link
              to="/register"
              className={buttonVariants({ variant: "default" })}
            >
              Explore the platform <ArrowRight />
            </Link>
          }
        />
        <div className="home-grid-5">
          {[
            [
              Sparkles,
              "Property Search Agent",
              "Natural-language queries become structured filters with match scores.",
            ],
            [
              Users,
              "Lead Qualification Agent",
              "Scores leads on budget, timeline, pre-approval and engagement.",
            ],
            [
              Calculator,
              "Property Valuation Agent",
              "Illustrative estimates with a transparent factor breakdown.",
            ],
            [
              CalendarCheck2,
              "Appointment Agent",
              "Checks agent availability and books, moves or cancels viewings.",
            ],
            [
              Workflow,
              "Follow-Up Agent",
              "Drafts personalised follow-ups and schedules reminders.",
            ],
            [
              ShieldCheck,
              "Document Agent",
              "Extracts key fields, summarises and flags missing information.",
            ],
            [
              Star,
              "Recommendation Agent",
              "Ranks homes against your preferences and saved properties.",
            ],
            [
              Bot,
              "Broker Agent",
              "Analyses the CRM pipeline and suggests next-best actions.",
            ],
          ].map(([Icon, t, d], i) => {
            const I = Icon as typeof Search;
            return (
              <motion.div
                key={t as string}
                {...fadeUp}
                transition={{ ...fadeUp.transition, delay: (i % 4) * 0.06 }}
                className="group home-card"
              >
                <span className="home-icon-box-2">
                  <I className="size-5" />
                </span>
                <h3 className="home-subheading-2">
                  {t as string}
                </h3>
                <p className="home-note">
                  {d as string}
                </p>
              </motion.div>
            );
          })}
        </div>
        <div className="home-ask-estateverse-assistant-grid">
          <Link
            to="/ai-assistant"
            className="group home-link-2"
          >
            <span className="home-icon-box-3">
              <Bot className="size-6" />
            </span>
            <div className="flex-1">
              <p className="font-bold">Ask the EstateVerse Assistant</p>
              <p className="home-note-2">
                Search, compare and learn the US buying process in a
                conversation.
              </p>
            </div>
            <ArrowRight className="home-arrow-right-icon" />
          </Link>
          <Link
            to="/login"
            className="group home-link-2"
          >
            <span className="home-icon-box-4">
              <ScanEye className="size-6" />
            </span>
            <div className="flex-1">
              <p className="font-bold">
                Image analysis & document verification
              </p>
              <p className="home-note-2">
                Pixel-level photo quality checks and real SHA-256 hashing.
              </p>
            </div>
            <ArrowRight className="home-arrow-right-icon" />
          </Link>
        </div>
      </section>

      {/* AGENTS */}
      {agents.length > 0 && (
        <section className="home-section-2">
          <SectionHead
            eyebrow="Featured agents"
            title="Local expertise, nationwide"
            action={
              <Link
                to="/agents"
                className={buttonVariants({ variant: "outline" })}
              >
                All agents <ArrowRight />
              </Link>
            }
          />
          <div className="home-grid-6">
            {agents.map((a, i) => (
              <motion.div
                key={a.id}
                {...fadeUp}
                transition={{ ...fadeUp.transition, delay: i * 0.06 }}
              >
                <Link
                  to={`/agents/${a.id}`}
                  className="group home-link-3"
                >
                  <Avatar
                    name={a.name}
                    size={80}
                    className="home-avatar"
                  />
                  <p className="home-text-3">{a.name}</p>
                  <p className="home-label-2">{a.title}</p>
                  <p className="home-note-3">
                    <MapPin className="size-3" />
                    {a.city}, {a.state}
                  </p>
                  <div className="home-row-3">
                    <span className="home-license-label">
                      <Star className="home-star-icon" />
                      {a.licenseState ?? a.state} license
                    </span>
                    <span className="text-muted">
                      <b className="text-fg">{a.dealsClosed ?? 0}</b> deals
                    </span>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </section>
      )}

      {/* WHY + STATS */}
      <section className="home-why-choose-estateverse-section">
        <div className="home-why-choose-estateverse-grid">
          <motion.div {...fadeUp}>
            <p className="home-eyebrow">Why choose EstateVerse</p>
            <h2 className="home-brokerage-built-around-heading">
              A brokerage built around transparency
            </h2>
            <ul className="home-list">
              {[
                [
                  "Honest AI",
                  "Every simulated model is labelled. You always know what is real computation and what is a demonstration.",
                ],
                [
                  "Verified documents",
                  "SHA-256 fingerprints let anyone confirm a contract hasn't changed since it was registered.",
                ],
                [
                  "One workspace",
                  "Buyers, sellers, agents and admins share consistent data, from listing to closing.",
                ],
              ].map(([t, d]) => (
                <li key={t} className="home-item">
                  <span className="home-badge-2">
                    ✓
                  </span>
                  <div>
                    <p className="font-bold">{t}</p>
                    <p className="home-note-2">{d}</p>
                  </div>
                </li>
              ))}
            </ul>
          </motion.div>
          <div className="home-live-figures-from-grid">
            {[
              [String(liveCount), "Homes on the market"],
              [String(allAgents.length), "Verified agents"],
              [String(closedDeals), "Deals closed"],
              [String(Object.keys(cityCounts).length), "US cities covered"],
            ].filter(([v]) => v !== "0").map(([v, l], i) => (
              <motion.div
                key={l}
                {...fadeUp}
                transition={{ ...fadeUp.transition, delay: i * 0.07 }}
                className="home-card-2"
              >
                <p className="font-display home-text-4">
                  {v}
                </p>
                <p className="home-note-4">{l}</p>
              </motion.div>
            ))}
            <p className="home-live-figures-from-note">
              {props.length ? "Live figures from the platform." : "Live figures show here once the first homes are listed."}
            </p>
          </div>
        </div>
      </section>

      {/* WHO DOES WHAT */}
      <section className="home-section-2">
        <SectionHead
          eyebrow="How a US transaction runs here"
          title="Four roles, one connected workflow"
          sub="Each step happens in the same order as a real American brokerage transaction."
        />
        <div className="home-grid-5">
          {[
            [
              "1",
              "Administrator",
              "Verifies agent licenses, approves listings and documents, monitors the platform.",
            ],
            [
              "2",
              "Agent / Broker",
              "Licensed professional: lists homes for sellers, signs buyer agreements, runs viewings, offers and closings.",
            ],
            [
              "3",
              "Seller / Landlord",
              "Lists a home with an agent (with required disclosures), reviews offers and counters, leases rentals.",
            ],
            [
              "4",
              "Buyer / Tenant",
              "Searches, signs a buyer agreement, tours, makes an offer with terms, then closes or applies to rent.",
            ],
          ].map(([n, t, d], i) => (
            <motion.div
              key={t}
              {...fadeUp}
              transition={{ ...fadeUp.transition, delay: i * 0.08 }}
              className="home-card-3"
            >
              <span className="font-display home-label-4">{n}</span>
              <p className="home-text-5">{t}</p>
              <p className="home-note-4">{d}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA / NEWSLETTER */}
      <section className="home-section-2">
        <motion.div
          {...fadeUp}
          className="home-get-new-listings-box"
        >
          <div className="home-overlay-5" />
          <div className="home-overlay-6" />
          <div className="home-get-new-listings-grid">
            <div>
              <Badge tone="gold" className="mb-4">
                Weekly market brief
              </Badge>
              <h2 className="home-get-new-listings-heading">
                Get new listings and market insights first.
              </h2>
              <p className="home-curated-listings-mortgage-text">
                Curated listings, mortgage-rate context and neighborhood trends,
                every Thursday.
              </p>
            </div>
            <NewsletterForm />
          </div>
        </motion.div>
      </section>
    </>
  );
}

function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("Any");
  const [done, setDone] = useState(false);
  if (done)
    return (
      <div className="newsletter-form-youre-subscribed-demo-box">
        <p className="font-bold">You're subscribed (demo).</p>
        <p className="newsletter-form-preferences-saved-text">
          Preferences saved: {city} market. No real emails are sent.
        </p>
        <Button
          variant="glass"
          size="sm"
          className="mt-3"
          onClick={() => setDone(false)}
        >
          Change preferences
        </Button>
      </div>
    );
  return (
    <form
      className="newsletter-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!/^\S+@\S+\.\S+$/.test(email))
          return toast.error("Please enter a valid email address.");
        setDone(true);
        toast.success("Subscribed to the EstateVerse brief (demo)");
      }}
    >
      <Input
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email address"
        className="h-12 flex-1 border-white/15 bg-white/10 text-white placeholder:text-white/50"
        aria-label="Email"
      />
      <Select
        value={city}
        onChange={(e) => setCity(e.target.value)}
        className="h-12 border-white/15 bg-white/10 text-white sm:w-40"
        aria-label="Preferred market"
      >
        {[
          "Any",
          "New York",
          "Miami",
          "Los Angeles",
          "Austin",
          "Chicago",
          "Seattle",
        ].map((c) => (
          <option key={c} className="text-navy-900">
            {c}
          </option>
        ))}
      </Select>
      <Button type="submit" variant="gold" size="lg" className="h-12">
        <KeyRound /> Subscribe
      </Button>
    </form>
  );
}
