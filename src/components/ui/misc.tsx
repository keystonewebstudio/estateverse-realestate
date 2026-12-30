import * as React from 'react'
import { motion } from 'framer-motion'
import { Building2, FlaskConical, type LucideIcon } from 'lucide-react'
import { cn, initials } from '@/lib/utils'
import './misc.css'

export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('card', className)} {...p} />
}
export function CardHeader({ title, description, action, className }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 border-b border-line px-5 py-4', className)}>
      <div>
        <h3 className="font-sans text-[15px] font-bold tracking-normal">{title}</h3>
        {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
      </div>
      {action}
    </div>
  )
}

// badge colours
const badgeTones = {
  neutral: 'bg-navy-100 text-navy-700 dark:bg-navy-800 dark:text-navy-200',
  gold: 'bg-gold-100 text-gold-700 dark:bg-gold-500/15 dark:text-gold-300',
  teal: 'bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
  green: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  red: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  blue: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  violet: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
}
export type Tone = keyof typeof badgeTones
export function Badge({ tone = 'neutral', className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap', badgeTones[tone], className)}>{children}</span>
}

// which colour goes with which status
export const statusTone = (s: string): Tone =>
  ({
    Active: 'green', Confirmed: 'green', Accepted: 'green', Verified: 'green', Completed: 'teal', Closed: 'teal', Registered: 'blue',
    Pending: 'amber', Requested: 'amber', 'Under Review': 'amber', Submitted: 'blue', Rescheduled: 'violet', Countered: 'violet', Negotiation: 'violet',
    Rejected: 'red', Terminated: 'red', 'Under Contract': 'violet', Declined: 'red', Cancelled: 'red', Changed: 'red', Withdrawn: 'neutral', Sold: 'gold', Rented: 'gold', Draft: 'neutral', High: 'red', Medium: 'amber', Low: 'neutral',
  })[s] as Tone ?? 'neutral'

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={statusTone(status)}>{status}</Badge>
}

// label for simulated features
export function DemoBadge({ children = 'Simulated demo', className }: { children?: React.ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border border-dashed border-gold-400/70 bg-gold-50 px-2.5 py-0.5 text-[11px] font-bold text-gold-700 dark:bg-gold-500/10 dark:text-gold-300', className)}>
      <FlaskConical className="size-3" /> {children}
    </span>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-lg', className)} />
}

// shows photo, or initials if there is no photo
export function Avatar({ name, src, size = 40, className }: { name: string; src?: string; size?: number; className?: string }) {
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 4
  const bgs = ['bg-navy-800 text-gold-200', 'bg-teal-700 text-white', 'bg-gold-500 text-navy-950', 'bg-navy-600 text-white']
  const sizeVar = { '--avatar-size': `${size}px` } as React.CSSProperties // used in misc.css
  return src ? (
    <img src={src} alt={name} className={cn('avatar shrink-0 rounded-full object-cover', className)} style={sizeVar} />
  ) : (
    <div aria-label={name} className={cn('avatar avatar-initials grid shrink-0 place-items-center rounded-full font-bold', bgs[hue], className)} style={sizeVar}>
      {initials(name)}
    </div>
  )
}

// for lists that have nothing to show
export function EmptyState({ icon: Icon = Building2, title, description, action }: { icon?: LucideIcon; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 grid size-14 place-items-center rounded-2xl surface-2">
        <Icon className="size-6 text-gold-500" />
      </div>
      <h3 className="font-sans text-base font-bold tracking-normal">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <h1 className="text-[26px] leading-tight font-semibold sm:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function StatCard({ label, value, icon: Icon, delta, tone = 'navy', delay = 0 }: { label: string; value: React.ReactNode; icon: LucideIcon; delta?: string; tone?: 'navy' | 'gold' | 'teal' | 'violet'; delay?: number }) {
  const tones = {
    navy: 'bg-navy-100 text-navy-700 dark:bg-navy-800 dark:text-navy-100',
    gold: 'bg-gold-100 text-gold-700 dark:bg-gold-500/15 dark:text-gold-300',
    teal: 'bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
    violet: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  }
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.4, ease: 'easeOut' }} className="card p-4 sm:p-5">
      <div className="flex items-start justify-between">
        <p className="text-[13px] font-semibold text-muted">{label}</p>
        <div className={cn('grid size-9 place-items-center rounded-xl', tones[tone])}>
          <Icon className="size-[18px]" />
        </div>
      </div>
      <p className="mt-3 font-display text-2xl leading-none font-semibold sm:text-[28px]">{value}</p>
      {delta && <p className="mt-2 text-xs font-semibold text-teal-600 dark:text-teal-300">{delta}</p>}
    </motion.div>
  )
}

export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-x-auto scrollbar-thin', className)}>
      <table className="w-full min-w-[640px] text-left text-sm">{children}</table>
    </div>
  )
}
export const Th = ({ children, className }: { children?: React.ReactNode; className?: string }) => (
  <th className={cn('border-b border-line px-4 py-3 text-[11px] font-bold tracking-wider text-muted uppercase', className)}>{children}</th>
)
export const Td = ({ children, className, ...rest }: React.TdHTMLAttributes<HTMLTableCellElement>) => (
  <td className={cn('border-b border-line px-4 py-3 align-middle', className)} {...rest}>{children}</td>
)

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[]; className?: string }) {
  const id = React.useId() // two of these can be on one page
  return (
    <div role="tablist" className={cn('inline-flex rounded-xl border border-line surface-2 p-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('relative rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors', value === o.value ? 'text-fg' : 'text-muted hover:text-fg')}
        >
          {value === o.value && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-lg surface shadow-sm" transition={{ type: 'spring', bounce: 0.15, duration: 0.4 }} />}
          <span className="relative z-10 inline-flex items-center gap-1.5">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

// value is 0 to 100
export function Progress({ value, className, tone = 'gold' }: { value: number; className?: string; tone?: 'gold' | 'teal' | 'navy' }) {
  const c = { gold: 'bg-gold-400', teal: 'bg-teal-500', navy: 'bg-navy-700 dark:bg-navy-300' }[tone]
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full surface-2', className)}>
      <motion.div className={cn('h-full rounded-full', c)} initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(100, value))}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
    </div>
  )
}
