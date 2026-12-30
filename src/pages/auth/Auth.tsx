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
import './Auth.css'

export function AuthLayout() {
  return (
    <div className="auth-layout-grid">
      <div className="auth-layout-search-tour-offer-box">
        <SmartImage src={HERO_IMAGE} alt="Luxury home" className="absolute inset-0 h-full w-full opacity-60" />
        <div className="auth-layout-overlay" />
        <div className="auth-layout-search-tour-offer-stack">
          <Logo light />
          <div className="auth-layout-search-tour-offer-box-2">
            <p className="font-display auth-layout-search-tour-offer-text">Search, tour, offer and close, all in one place.</p>
            <p className="auth-layout-estateverse-ai-powered-text">EstateVerse · AI-powered brokerage for the US market</p>
          </div>
        </div>
      </div>
      <div className="auth-layout-stack">
        <div className="auth-layout-row">
          <div className="lg:hidden"><Logo /></div>
          <div className="auth-layout-row-2"><Link to="/" className="auth-layout-back-site-link">Back to site</Link><ThemeToggle /></div>
        </div>
        <div className="auth-layout-row-3">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="auth-layout-box">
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
    <p className="demo-note-frontend-only-demo-text">
      <ShieldAlert className="demo-note-shield-alert-icon" /> Frontend-only demo authentication. Passwords are stored only as salted PBKDF2 hashes, but they live in this browser's localStorage, so this is not production security.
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
  // go back to the page only if this role can open it
  const target = () => (requested && canAccessPath(useStore.getState().users.find((u) => u.id === useStore.getState().currentUserId) ?? null, requested) ? requested : '/dashboard')
  const [show, setShow] = useState(false)
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) })
  const onSubmit = async (d: z.infer<typeof loginSchema>) => {
    await new Promise((r) => setTimeout(r, 500))
    const r = await login(d.email, d.password)
    if (!r.ok) {
      toast.error(r.error)
      // not verified yet, go to the code step
      if (/verify your email/i.test(r.error)) nav('/register', { state: { verify: d.email } })
      return
    }
    toast.success('Welcome back to EstateVerse')
    nav(target(), { replace: true })
  }
  return (
    <>
      <h1 className="auth-title">Welcome back</h1>
      <p className="auth-note">Sign in to your EstateVerse account.</p>

      {onlyAdmin && (
        <div className="login-fresh-installation-box">
          <p className="login-fresh-installation-text"><ShieldCheck className="login-shield-check-icon" /> Fresh installation</p>
          <p className="login-only-platform-administrator-note">Only the platform administrator exists. Sign in as admin, then create the other accounts yourself (agent → seller → buyer).</p>
          <p className="login-admin-text">Admin: <b>{ADMIN_EMAIL}</b> · password <b>{ADMIN_PASSWORD}</b> <button type="button" className="login-fill-btn" onClick={() => { setValue('email', ADMIN_EMAIL); setValue('password', ADMIN_PASSWORD) }}>Fill in</button></p>
        </div>
      )}
      <div className="mt-6" />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Email address" error={errors.email?.message} htmlFor="email"><Input id="email" type="email" autoComplete="email" {...register('email')} aria-invalid={!!errors.email} placeholder="you@email.com" /></Field>
        <Field label="Password" error={errors.password?.message} htmlFor="password">
          <div className="relative">
            <Input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" {...register('password')} aria-invalid={!!errors.password} className="pr-10" />
            <button type="button" onClick={() => setShow((s) => !s)} className="login-btn" aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
          </div>
        </Field>
        <div className="login-row">
          <Link to="/forgot-password" className="login-forgot-password-link">Forgot password?</Link>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>Sign in</Button>
      </form>
      <p className="auth-note-2">New to EstateVerse? <Link to="/register" className="auth-link">Create an account</Link></p>
      <DemoNote />
    </>
  )
}

// 6 boxes, typing or pasting moves the focus
function OtpInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const digit = (i: number) => (value[i] ?? '').trim()
  const put = (i: number, text: string) => {
    const arr = value.padEnd(6, ' ').split('')
    if (text) [...text].slice(0, 6 - i).forEach((d, k) => { arr[i + k] = d })
    else arr[i] = ' '
    onChange(arr.join('').trimEnd())
    if (text) refs.current[Math.min(i + text.length, 5)]?.focus()
  }
  return (
    <div className="otp-input-row" onPaste={(e) => { const t = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6); if (t) { e.preventDefault(); put(0, t) } }}>
      {Array.from({ length: 6 }).map((_, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el }}
          value={digit(i)}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1}`}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const t = e.target.value.replace(/\D/g, '')
            // box was already filled, keep only the new digit
            put(i, t.length === 2 && digit(i) ? t.replace(digit(i), '') : t)
          }}
          onKeyDown={(e) => {
            if (/^\d$/.test(e.key) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); put(i, e.key) }
            else if (e.key === 'Backspace' && !digit(i) && i > 0) refs.current[i - 1]?.focus()
            else if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); refs.current[i - 1]?.focus() }
            else if (e.key === 'ArrowRight' && i < 5) { e.preventDefault(); refs.current[i + 1]?.focus() }
          }}
          className="font-display otp-input"
        />
      ))}
    </div>
  )
}

// no real email is sent, code is shown here
function DemoInbox({ email, code, kind }: { email: string; code: string; kind: 'verify' | 'reset' }) {
  return (
    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="demo-inbox-simulated-inbox-box">
      <p className="demo-inbox-simulated-inbox-text"><Inbox className="size-4" /> Simulated inbox: {email}</p>
      <p className="demo-inbox-code-note">{kind === 'verify' ? 'Verify your EstateVerse account.' : 'Reset your EstateVerse password.'} Your code is <b className="demo-inbox-value">{code}</b></p>
      <p className="demo-inbox-email-was-sent-note">No email was sent: this app has no email service. The panel stands in for the user's mailbox during the demo.</p>
    </motion.div>
  )
}

// password rules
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
        <span className="auth-icon-box"><ShieldCheck /></span>
        <h1 className="auth-title-2">Email verified. License check pending</h1>
        <p className="register-real-estate-agents-note">Real-estate agents must hold a state license. The administrator will verify your license number and approve your account; you'll be able to sign in after that.</p>
        <ol className="register-list">
          <li>1. Admin signs in → <b>Agent Management</b></li>
          <li>2. Admin reviews your license and clicks <b>Approve</b></li>
          <li>3. You sign in with {pending.email}</li>
        </ol>
        <Link to="/login" className="register-link"><Button size="lg" className="w-full">Go to sign in</Button></Link>
        <DemoNote />
      </>
    )

  if (step === 'verify' && pending)
    return (
      <>
        <span className="register-icon-box"><MailCheck /></span>
        <h1 className="auth-title-2">Verify your email</h1>
        <p className="auth-note">We sent a 6-digit one-time passcode to <b className="text-fg">{pending.email}</b>.</p>
        <div className="mt-5"><DemoInbox email={pending.email} code={code} kind="verify" /></div>
        <div className="mt-6"><OtpInput value={otp} onChange={setOtp} /></div>
        <Button size="lg" className="mt-5 w-full" onClick={() => void verify()}>Verify & continue</Button>
        <div className="register-row">
          <Link to="/login" className="register-finish-later-link"><ArrowLeft className="size-4" /> Finish later</Link>
          <button disabled={cooldown > 0} onClick={() => { if (sendCode(pending.email)) toast('A new code was sent (simulated)') }} className="register-btn">{cooldown ? `Resend in ${cooldown}s` : 'Resend code'}</button>
        </div>
        <DemoNote />
      </>
    )

  const phone = watch('phone') ?? ''
  return (
    <>
      <h1 className="auth-title">Create your account</h1>
      <p className="auth-note">Join EstateVerse as a buyer/tenant, seller/landlord or licensed agent.</p>
      <div className="register-account-type-grid" role="radiogroup" aria-label="Account type">
        {ROLES.map((r) => (
          <button key={r.role} type="button" role="radio" aria-checked={role === r.role} onClick={() => setRole(r.role)} className={cn('register-btn-2', role === r.role ? 'register-btn-2-on' : 'register-btn-2-off')}>
            <r.icon className="register-box" /> {r.label}
          </button>
        ))}
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="register-form" noValidate>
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
          <label className="register-label"><input type="checkbox" className="register-input" {...register('terms')} /> <span>I understand this is a demo and agree to the demo terms of use.</span></label>
          {errors.terms && <p className="register-text">{errors.terms.message}</p>}
        </div>
        <Button type="submit" size="lg" className="sm:col-span-2" loading={isSubmitting}>Create account</Button>
      </form>
      <p className="auth-note-2">Already have an account? <Link to="/login" className="auth-link">Sign in</Link></p>
      <DemoNote />
    </>
  )
}

// email -> code -> new password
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
      <span className="auth-icon-box"><KeyRound /></span>
      <h1 className="auth-title-2">{step === 'reset' ? 'Set a new password' : 'Reset your password'}</h1>
      <div className="forgot-password-row">{['email', 'otp', 'reset'].map((s, i) => <span key={s} className={cn('forgot-password-label', ['email', 'otp', 'reset'].indexOf(step) >= i ? 'forgot-password-label-on' : 'forgot-password-label-off')} />)}</div>
      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} className="forgot-password-box">
          {step === 'email' && (
            <>
              <p className="forgot-password-enter-email-account-note">Enter the email for your account and we'll send a one-time code.</p>
              <Field label="Email" error={err}><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!err} /></Field>
              <Button size="lg" className="w-full" onClick={send}>Send reset code</Button>
            </>
          )}
          {step === 'otp' && (
            <>
              <DemoInbox email={email} code={code} kind="reset" />
              <OtpInput value={otp} onChange={setOtp} />
              {err && <p className="forgot-password-text">{err}</p>}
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
      <p className="forgot-password-text-2"><Link to="/login" className="forgot-password-back-sign-link">← Back to sign in</Link></p>
      <DemoNote />
    </>
  )
}
