import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { ArrowLeft, Briefcase, Building2, Eye, EyeOff, Home, Inbox, KeyRound, MailCheck, ShieldCheck, ShieldAlert } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { Logo, ThemeToggle } from '@/components/layout/shared'
import { SmartImage } from '@/components/ui/SmartImage'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/form'
import { ADMIN_EMAIL, ADMIN_PASSWORD } from '@/data/initial'
import { HERO_IMAGE } from '@/data/images'
import { cn, formatPhone, US_STATES } from '@/lib/utils'
import { canAccessPath } from '@/config/access'
import type { Role } from '@/types'

export function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-navy-950 lg:block">
        <SmartImage src={HERO_IMAGE} alt="Luxury home" className="absolute inset-0 h-full w-full opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/40 to-navy-950/30" />
        <div className="relative flex h-full flex-col justify-between p-10">
          <Logo light />
          <div className="max-w-md text-white">
            <p className="font-display text-4xl leading-tight">Search, tour, offer and close, all in one place.</p>
            <p className="mt-4 text-sm text-white/60">EstateVerse · AI-powered brokerage for the US market</p>
          </div>
        </div>
      </div>
      <div className="flex flex-col">
        <div className="flex items-center justify-between p-5 lg:justify-end">
          <div className="lg:hidden"><Logo /></div>
          <div className="flex items-center gap-2"><Link to="/" className="text-sm font-semibold text-muted hover:text-fg">Back to site</Link><ThemeToggle /></div>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-12">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-[440px]">
            <Outlet />
          </motion.div>
        </div>
      </div>
    </div>
  )
}

const ROLES: { role: Role; label: string; icon: typeof Home; desc: string }[] = [
  { role: 'buyer', label: 'Buyer / Tenant', icon: Home, desc: 'Search, tour, offer, rent' },
  { role: 'seller', label: 'Seller / Landlord', icon: Building2, desc: 'List homes and rentals' },
  { role: 'agent', label: 'Agent / Broker', icon: Briefcase, desc: 'Licensed; admin-verified' },
]

function DemoNote() {
  return (
    <p className="mt-6 flex gap-2 rounded-xl border border-dashed border-gold-400/60 bg-gold-50 p-3 text-[12px] text-gold-700 dark:bg-gold-500/5 dark:text-gold-300">
      <ShieldAlert className="size-4 shrink-0" /> Frontend-only demo authentication. Passwords are stored only as salted PBKDF2 hashes, but they live in this browser's localStorage, so this is not production security.
    </p>
  )
}

const loginSchema = z.object({ email: z.string().email('Enter a valid email'), password: z.string().min(1, 'Enter your password') })

export function Login() {
  const login = useStore((s) => s.login)
  const onlyAdmin = useStore((s) => s.users.length === 1)
  const nav = useNavigate()
  const loc = useLocation()
  const requested = (loc.state as { from?: string } | null)?.from
  // only return to the requested page if the signed-in role may open it
  const target = () => (requested && canAccessPath(useStore.getState().users.find((u) => u.id === useStore.getState().currentUserId) ?? null, requested) ? requested : '/dashboard')
  const [show, setShow] = useState(false)
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) })
  const onSubmit = async (d: z.infer<typeof loginSchema>) => {
    await new Promise((r) => setTimeout(r, 500))
    const r = await login(d.email, d.password)
    if (!r.ok) {
      toast.error(r.error)
      // registered but never entered the code: take them back to the verification step
      if (/verify your email/i.test(r.error)) nav('/register', { state: { verify: d.email } })
      return
    }
    toast.success('Welcome back to EstateVerse')
    nav(target(), { replace: true })
  }
  return (
    <>
      <h1 className="text-3xl font-semibold">Welcome back</h1>
      <p className="mt-1.5 text-sm text-muted">Sign in to your EstateVerse account.</p>

      {onlyAdmin && (
        <div className="mt-6 rounded-2xl border border-gold-300 bg-gold-50/70 p-4 text-sm dark:bg-gold-500/5">
          <p className="flex items-center gap-2 font-bold"><ShieldCheck className="size-4 text-gold-600" /> Fresh installation</p>
          <p className="mt-1 text-xs text-muted">Only the platform administrator exists. Sign in as admin, then create the other accounts yourself (agent → seller → buyer).</p>
          <p className="mt-2 text-xs">Admin: <b>{ADMIN_EMAIL}</b> · password <b>{ADMIN_PASSWORD}</b> <button type="button" className="ml-1 font-bold text-gold-700 underline dark:text-gold-300" onClick={() => { setValue('email', ADMIN_EMAIL); setValue('password', ADMIN_PASSWORD) }}>Fill in</button></p>
        </div>
      )}
      <div className="mt-6" />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Email address" error={errors.email?.message} htmlFor="email"><Input id="email" type="email" autoComplete="email" {...register('email')} aria-invalid={!!errors.email} placeholder="you@email.com" /></Field>
        <Field label="Password" error={errors.password?.message} htmlFor="password">
          <div className="relative">
            <Input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" {...register('password')} aria-invalid={!!errors.password} className="pr-10" />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute top-1/2 right-3 -translate-y-1/2 text-muted" aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
          </div>
        </Field>
        <div className="flex items-center justify-end text-sm">
          <Link to="/forgot-password" className="font-semibold text-gold-600 hover:underline dark:text-gold-300">Forgot password?</Link>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>Sign in</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">New to EstateVerse? <Link to="/register" className="font-bold text-fg hover:underline">Create an account</Link></p>
      <DemoNote />
    </>
  )
}

function OtpInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  return (
    <div className="flex justify-between gap-2" onPaste={(e) => { const t = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6); if (t) { onChange(t); e.preventDefault() } }}>
      {Array.from({ length: 6 }).map((_, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el }}
          value={value[i] ?? ''}
          inputMode="numeric"
          maxLength={1}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => {
            const d = e.target.value.replace(/\D/g, '')
            const arr = value.padEnd(6, ' ').split('')
            arr[i] = d || ' '
            onChange(arr.join('').trimEnd())
            if (d && i < 5) refs.current[i + 1]?.focus()
          }}
          onKeyDown={(e) => { if (e.key === 'Backspace' && !value[i] && i > 0) refs.current[i - 1]?.focus() }}
          className="h-14 w-full rounded-xl border border-line surface text-center font-display text-2xl font-semibold focus:border-gold-400 focus:ring-4 focus:ring-gold-400/15 focus:outline-none"
        />
      ))}
    </div>
  )
}

function DemoInbox({ email, code, kind }: { email: string; code: string; kind: 'verify' | 'reset' }) {
  return (
    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-teal-300/60 bg-teal-50 p-4 text-sm dark:bg-teal-500/10">
      <p className="flex items-center gap-2 font-bold text-teal-700 dark:text-teal-300"><Inbox className="size-4" /> Simulated inbox: {email}</p>
      <p className="mt-1 text-muted">{kind === 'verify' ? 'Verify your EstateVerse account.' : 'Reset your EstateVerse password.'} Your code is <b className="font-mono text-base tracking-widest text-fg">{code}</b></p>
      <p className="mt-1 text-[11px] text-muted">No email was sent: this app has no email service. The panel stands in for the user's mailbox during the demo.</p>
    </motion.div>
  )
}

const strongPw = z.string().min(8, 'At least 8 characters').regex(/[A-Z]/, 'Include an uppercase letter').regex(/[0-9]/, 'Include a number')
const registerSchema = z
  .object({
    name: z.string().min(2, 'Enter your full name'),
    email: z.string().email('Enter a valid email'),
    phone: z.string().regex(/^\(\d{3}\) \d{3}-\d{4}$/, 'US format: (555) 555-5555'),
    city: z.string().min(2, 'Enter your city'),
    state: z.string().min(2, 'Select a state'),
    password: strongPw,
    confirm: z.string(),
    terms: z.boolean().refine((v) => v, 'You must accept the demo terms'),
    license: z.string().optional(),
    licenseState: z.string().optional(),
  })
  .refine((d) => d.password === d.confirm, { message: 'Passwords do not match', path: ['confirm'] })
type RegisterForm = z.infer<typeof registerSchema>

export function Register() {
  const [params] = useSearchParams()
  const registerUser = useStore((s) => s.register)
  const verifyUser = useStore((s) => s.verifyUser)
  const requestCode = useStore((s) => s.requestCode)
  const loc = useLocation()
  const login = useStore((s) => s.login)
  const nav = useNavigate()
  const [role, setRole] = useState<Role>((['buyer', 'seller', 'agent'].includes(params.get('role') ?? '') ? params.get('role') : 'buyer') as Role)
  const [step, setStep] = useState<'form' | 'verify' | 'awaiting'>('form')
  const [pending, setPending] = useState<{ id: string; email: string; password: string } | null>(null)
  const [code, setCode] = useState('')
  const [otp, setOtp] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema), defaultValues: { terms: false, state: '' } })
  useEffect(() => { if (!cooldown) return; const t = setTimeout(() => setCooldown((c) => c - 1), 1000); return () => clearTimeout(t) }, [cooldown])

  const sendCode = (email: string) => {
    const r = requestCode(email, 'verify')
    if (!r.ok) { toast.error(r.error); return null }
    setCode(r.message!); setOtp(''); setCooldown(30)
    return r.id!
  }
  const resume = (loc.state as { verify?: string } | null)?.verify
  useEffect(() => {
    if (!resume) return
    const u = useStore.getState().users.find((x) => x.email.toLowerCase() === resume.toLowerCase() && !x.verified)
    const id = u && sendCode(resume)
    if (u && id) { setRole(u.role); setPending({ id, email: u.email, password: '' }); setStep('verify') }
  }, [resume]) // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = async (d: RegisterForm) => {
    await new Promise((r) => setTimeout(r, 600))
    if (role === 'agent' && (!d.license || d.license.trim().length < 4 || !d.licenseState)) return toast.error('Enter your real-estate license number and issuing state.')
    const r = await registerUser({ name: d.name, email: d.email, password: d.password, role, phone: d.phone, city: d.city, state: d.state, license: d.license, licenseState: d.licenseState })
    if (!r.ok) return toast.error(r.error)
    setPending({ id: r.id!, email: d.email, password: d.password })
    sendCode(d.email)
    setStep('verify')
  }
  const verify = async () => {
    if (otp.length !== 6) return toast.error('Enter the 6-digit code.')
    const v = verifyUser(pending!.id, otp)
    if (!v.ok) return toast.error(v.error)
    if (role === 'agent') { setStep('awaiting'); return }
    if (!pending!.password) { toast.success('Email verified. Please sign in.'); nav('/login', { replace: true }); return }
    const r = await login(pending!.email, pending!.password)
    if (!r.ok) return toast.error(r.error)
    toast.success('Email verified, welcome to EstateVerse!')
    nav('/dashboard', { replace: true })
  }

  if (step === 'awaiting' && pending)
    return (
      <>
        <span className="grid size-12 place-items-center rounded-2xl bg-gold-100 text-gold-700 dark:bg-gold-500/15 dark:text-gold-300"><ShieldCheck /></span>
        <h1 className="mt-4 text-3xl font-semibold">Email verified. License check pending</h1>
        <p className="mt-2 text-sm text-muted">Real-estate agents must hold a state license. The administrator will verify your license number and approve your account; you'll be able to sign in after that.</p>
        <ol className="mt-5 space-y-2 rounded-2xl surface-2 p-4 text-sm">
          <li>1. Admin signs in → <b>Agent Management</b></li>
          <li>2. Admin reviews your license and clicks <b>Approve</b></li>
          <li>3. You sign in with {pending.email}</li>
        </ol>
        <Link to="/login" className="mt-6 block"><Button size="lg" className="w-full">Go to sign in</Button></Link>
        <DemoNote />
      </>
    )

  if (step === 'verify' && pending)
    return (
      <>
        <span className="grid size-12 place-items-center rounded-2xl bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300"><MailCheck /></span>
        <h1 className="mt-4 text-3xl font-semibold">Verify your email</h1>
        <p className="mt-1.5 text-sm text-muted">We sent a 6-digit one-time passcode to <b className="text-fg">{pending.email}</b>.</p>
        <div className="mt-5"><DemoInbox email={pending.email} code={code} kind="verify" /></div>
        <div className="mt-6"><OtpInput value={otp} onChange={setOtp} /></div>
        <Button size="lg" className="mt-5 w-full" onClick={() => void verify()}>Verify & continue</Button>
        <div className="mt-4 flex items-center justify-between text-sm">
          <Link to="/login" className="flex items-center gap-1 font-semibold text-muted hover:text-fg"><ArrowLeft className="size-4" /> Finish later</Link>
          <button disabled={cooldown > 0} onClick={() => { if (sendCode(pending.email)) toast('A new code was sent (simulated)') }} className="font-semibold text-gold-600 disabled:text-muted dark:text-gold-300">{cooldown ? `Resend in ${cooldown}s` : 'Resend code'}</button>
        </div>
        <DemoNote />
      </>
    )

  const phone = watch('phone') ?? ''
  return (
    <>
      <h1 className="text-3xl font-semibold">Create your account</h1>
      <p className="mt-1.5 text-sm text-muted">Join EstateVerse as a buyer/tenant, seller/landlord or licensed agent.</p>
      <div className="mt-6 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Account type">
        {ROLES.map((r) => (
          <button key={r.role} type="button" role="radio" aria-checked={role === r.role} onClick={() => setRole(r.role)} className={cn('flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center text-xs font-bold transition', role === r.role ? 'border-gold-400 bg-gold-50 dark:bg-gold-500/10' : 'border-line hover:border-gold-300')}>
            <r.icon className="size-5 text-gold-500" /> {r.label}
          </button>
        ))}
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-5 grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Full name" error={errors.name?.message} className="sm:col-span-2"><Input autoComplete="name" {...register('name')} aria-invalid={!!errors.name} /></Field>
        <Field label="Email" error={errors.email?.message} className="sm:col-span-2"><Input type="email" autoComplete="email" {...register('email')} aria-invalid={!!errors.email} /></Field>
        <Field label="Phone" error={errors.phone?.message}><Input placeholder="(555) 555-5555" value={phone} onChange={(e) => setValue('phone', formatPhone(e.target.value), { shouldValidate: !!errors.phone })} aria-invalid={!!errors.phone} inputMode="tel" /></Field>
        <Field label="City" error={errors.city?.message}><Input {...register('city')} aria-invalid={!!errors.city} /></Field>
        <Field label="State" error={errors.state?.message} className="sm:col-span-2"><Select {...register('state')} aria-invalid={!!errors.state}><option value="">Select state</option>{Object.entries(US_STATES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        {role === 'agent' && (
          <>
            <Field label="Real-estate license number" htmlFor="reg-license" hint="Verified by the administrator before you can work"><Input id="reg-license" placeholder="e.g. SL3398812" {...register('license')} /></Field>
            <Field label="License issuing state" htmlFor="reg-license-state"><Select id="reg-license-state" {...register('licenseState')}><option value="">Select state</option>{Object.entries(US_STATES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          </>
        )}
        <Field label="Password" error={errors.password?.message} hint="8+ characters, an uppercase letter and a number"><Input type="password" autoComplete="new-password" {...register('password')} aria-invalid={!!errors.password} /></Field>
        <Field label="Confirm password" error={errors.confirm?.message}><Input type="password" autoComplete="new-password" {...register('confirm')} aria-invalid={!!errors.confirm} /></Field>
        <div className="sm:col-span-2">
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 size-4 accent-[#b98c3c]" {...register('terms')} /> <span>I understand this is a demo and agree to the demo terms of use.</span></label>
          {errors.terms && <p className="mt-1 text-xs font-medium text-red-600">{errors.terms.message}</p>}
        </div>
        <Button type="submit" size="lg" className="sm:col-span-2" loading={isSubmitting}>Create account</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">Already have an account? <Link to="/login" className="font-bold text-fg hover:underline">Sign in</Link></p>
      <DemoNote />
    </>
  )
}

export function ForgotPassword() {
  const requestCode = useStore((s) => s.requestCode)
  const checkCode = useStore((s) => s.checkCode)
  const reset = useStore((s) => s.resetPassword)
  const nav = useNavigate()
  const [step, setStep] = useState<'email' | 'otp' | 'reset'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [otp, setOtp] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState('')
  const send = () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr('Enter a valid email address')
    const r = requestCode(email, 'reset')
    if (!r.ok) return setErr(r.error)
    setErr(''); setCode(r.message!); setStep('otp')
  }
  const check = () => { const r = checkCode(email, 'reset', otp); if (!r.ok) return setErr(r.error); setErr(''); setStep('reset') }
  const save = async () => {
    const r = strongPw.safeParse(pw)
    if (!r.success) return setErr(r.error.issues[0].message)
    if (pw !== pw2) return setErr('Passwords do not match')
    const res = await reset(email, pw, otp)
    if (!res.ok) return setErr(res.error)
    toast.success('Password updated, please sign in')
    nav('/login')
  }
  return (
    <>
      <span className="grid size-12 place-items-center rounded-2xl bg-gold-100 text-gold-700 dark:bg-gold-500/15 dark:text-gold-300"><KeyRound /></span>
      <h1 className="mt-4 text-3xl font-semibold">{step === 'reset' ? 'Set a new password' : 'Reset your password'}</h1>
      <div className="mt-6 flex gap-1.5">{['email', 'otp', 'reset'].map((s, i) => <span key={s} className={cn('h-1.5 flex-1 rounded-full', ['email', 'otp', 'reset'].indexOf(step) >= i ? 'bg-gold-400' : 'surface-2')} />)}</div>
      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} className="mt-6 space-y-4">
          {step === 'email' && (
            <>
              <p className="text-sm text-muted">Enter the email for your account and we'll send a one-time code.</p>
              <Field label="Email" error={err}><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!err} /></Field>
              <Button size="lg" className="w-full" onClick={send}>Send reset code</Button>
            </>
          )}
          {step === 'otp' && (
            <>
              <DemoInbox email={email} code={code} kind="reset" />
              <OtpInput value={otp} onChange={setOtp} />
              {err && <p className="text-xs font-medium text-red-600">{err}</p>}
              <Button size="lg" className="w-full" onClick={check}>Verify code</Button>
            </>
          )}
          {step === 'reset' && (
            <>
              <Field label="New password" hint="8+ characters, an uppercase letter and a number"><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
              <Field label="Confirm new password" error={err}><Input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></Field>
              <Button size="lg" className="w-full" onClick={() => void save()}>Update password</Button>
            </>
          )}
        </motion.div>
      </AnimatePresence>
      <p className="mt-6 text-center text-sm"><Link to="/login" className="font-semibold text-muted hover:text-fg">← Back to sign in</Link></p>
      <DemoNote />
    </>
  )
}
