import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X, Mail, Phone, MapPin } from 'lucide-react'
import { Logo, NotificationBell, ThemeToggle, UserMenu } from './shared'
import { Button, buttonVariants } from '@/components/ui/button'
import { useCurrentUser, useStore } from '@/store/useStore'
import { cn } from '@/lib/utils'
import './PublicLayout.css'

// links for the top navbar
const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/buy', label: 'Buy' },
  { to: '/rent', label: 'Rent' },
  { to: '/sell', label: 'Sell' },
  { to: '/open-houses', label: 'Open Houses' },
  { to: '/agents', label: 'Find an Agent' },
  { to: '/ai-assistant', label: 'AI Assistant' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
]

function Navbar() {
  const { pathname } = useLocation()
  const user = useCurrentUser()
  const isHome = pathname === '/'
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => { setOpen(false) }, [pathname])
  const transparent = isHome && !scrolled && !open
  return (
    <header className={cn('navbar-header', transparent ? 'navbar-header-on' : 'navbar-header-off')}>
      <nav className="navbar-main-nav" aria-label="Main">
        <Logo light={transparent} />
        <ul className="navbar-list">
          {LINKS.map((l) => (
            <li key={l.to}>
              <NavLink
                to={l.to}
                end={l.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'navbar-link',
                    transparent ? 'navbar-link-on' : 'navbar-link-off',
                    isActive && (transparent ? 'navbar-link-on-2' : 'navbar-link-off-2'),
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {l.label}
                    {isActive && <motion.span layoutId="nav-underline" className="navbar-label" />}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="navbar-row">
          <ThemeToggle light={transparent} />
          {user ? (
            <>
              <NotificationBell light={transparent} />
              <UserMenu light={transparent} />
            </>
          ) : (
            <div className="navbar-box">
              <Link to="/login" className={buttonVariants({ variant: transparent ? 'glass' : 'ghost' })}>Login</Link>
              <Link to="/register" className={buttonVariants({ variant: 'gold' })}>Get Started</Link>
            </div>
          )}
          <Button variant={transparent ? 'glass' : 'ghost'} size="icon" className="xl:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={open}>
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="navbar-box-2">
            <ul className="navbar-list-2">
              {LINKS.map((l, i) => (
                <motion.li key={l.to} initial={{ x: -10, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.03 }}>
                  <NavLink to={l.to} end={l.to === '/'} className={({ isActive }) => cn('navbar-link-2', isActive ? 'navbar-link-2-on' : 'navbar-link-2-off')}>
                    {l.label}
                  </NavLink>
                </motion.li>
              ))}
              {!user && (
                <li className="navbar-item">
                  <Link to="/login" className={buttonVariants({ variant: 'outline' })}>Login</Link>
                  <Link to="/register" className={buttonVariants({ variant: 'gold' })}>Get Started</Link>
                </li>
              )}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-ai-powered-real-grid">
        <div className="lg:col-span-6">
          <Logo light />
          <p className="footer-ai-powered-real-text">
            AI-powered real estate brokerage and property management for the American market — search, list, negotiate and verify with confidence.
          </p>
          <div className="footer-fifth-avenue-suite-box">
            <p className="footer-text"><MapPin className="footer-map-pin-icon" /> 350 Fifth Avenue, Suite 4100, New York, NY 10118</p>
            <p className="footer-text"><Phone className="footer-map-pin-icon" /> (212) 555-0100</p>
            <p className="footer-text"><Mail className="footer-map-pin-icon" /> hello@estateverse.com</p>
          </div>
        </div>
        {[
          { h: 'Explore', l: [['Buy a home', '/buy'], ['Rent a home', '/rent'], ['Sell your home', '/sell'], ['Open houses', '/open-houses'], ['All properties', '/properties']] },
          { h: 'Platform', l: [['AI Assistant', '/ai-assistant'], ['Calculators', '/calculators'], ['Find an Agent', '/agents'], ['Compare homes', '/compare'], ['Dashboard', '/dashboard']] },
          { h: 'Company', l: [['About', '/about'], ['Contact', '/contact'], ['Sign in', '/login'], ['Create account', '/register']] },
        ].map((c) => (
          <div key={c.h} className="lg:col-span-2">
            <p className="footer-eyebrow">{c.h}</p>
            <ul className="footer-list">
              {c.l.map(([label, to]) => (
                <li key={to}><Link to={to} className="footer-link">{label}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="footer-estateverse-final-year-box">
        <div className="footer-estateverse-final-year-stack">
          <p>© {new Date().getFullYear()} EstateVerse. Final Year Project demonstration — frontend only; listings and AI features use local demo data.</p>
          <p>Equal Housing Opportunity · Demo listings are fictional</p>
        </div>
      </div>
    </footer>
  )
}

export function PublicLayout() {
  const { pathname } = useLocation()
  const banner = useStore((s) => s.config.maintenanceBanner)
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <div className="min-h-screen">
      <a href="#main" className="public-layout-skip-content-link">Skip to content</a>
      <Navbar />
      {banner && <div className="public-layout-scheduled-maintenance-notice-overlay">Scheduled maintenance notice (demo banner enabled by admin)</div>}
      <motion.main id="main" key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className={pathname === '/' ? '' : 'pt-[72px]'}>
        <Outlet />
      </motion.main>
      <Footer />
    </div>
  )
}
