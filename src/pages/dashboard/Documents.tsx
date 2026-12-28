import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import {
  AlertTriangle, CheckCircle2, Download, Eye, FileText, Fingerprint, Link2, ListChecks, Loader2, ScrollText, ShieldCheck, Sparkles, Trash2, Upload, XCircle,
} from 'lucide-react'
import { useCurrentUser, useStore } from '@/store/useStore'
import { useDb, useScoped } from '@/store/useScoped'
import { docCtx } from '@/lib/scope'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { Checkbox, Field, Select } from '@/components/ui/form'
import { Badge, Card, CardHeader, DemoBadge, EmptyState, PageHeader, StatusBadge, Table, Td, Th } from '@/components/ui/misc'
import { sha256File, sha256Text, shortHash } from '@/lib/crypto'
import { extractFields, guessCategory, missingFields, summarize } from '@/lib/ai/documents'
import { cn, formatDateTime } from '@/lib/utils'
import type { DocCategory, DocRecord, Role } from '@/types'
import { report } from '@/lib/feedback'
import { canDeleteDocument, canManageProperty, validateDocumentFile } from '@/lib/permissions'

const CATS: DocCategory[] = ['Deeds', 'Ownership Documents', 'Inspection Reports', 'Purchase Agreements', 'Tax Documents', 'Disclosures']
const fmtSize = (b: number) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`)

const useVisibleDocs = () => useScoped().documents

function UploadDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const user = useCurrentUser()!
  const props = useStore((s) => s.properties)
  const users = useStore((s) => s.users)
  const offers = useStore((s) => s.offers)
  const leases = useStore((s) => s.leases)
  const appts = useStore((s) => s.appointments)
  const maxMb = useStore((s) => s.config.maxUploadMb)
  const add = useStore((s) => s.addDocument)
  const [file, setFile] = useState<File | null>(null)
  const [cat, setCat] = useState<DocCategory>('Purchase Agreements')
  const [prop, setProp] = useState('')
  const [vis, setVis] = useState<Role[]>(['seller', 'agent', 'admin'])
  const [busy, setBusy] = useState(false)
  const myProps = props.filter((p) => canManageProperty(users, user, p) || offers.some((o) => o.propertyId === p.id && o.buyerId === user.id) || leases.some((l) => l.propertyId === p.id && l.tenantId === user.id) || appts.some((a) => a.propertyId === p.id && a.buyerId === user.id))
  const pick = async (f?: File) => {
    if (!f) return
    const v = validateDocumentFile(f, maxMb)
    if (!v.ok) { setFile(null); return toast.error(v.error) }
    setFile(f)
    if (/text|json|csv/.test(f.type) || /\.(txt|md|csv)$/i.test(f.name)) setCat(guessCategory(await f.text(), f.name))
  }
  const submit = async () => {
    if (!file) return toast.error('Choose a file first')
    const v = validateDocumentFile(file, maxMb)
    if (!v.ok) return toast.error(v.error)
    if (!vis.length) return toast.error('Choose at least one role that can see this document')
    setBusy(true)
    const hash = await sha256File(file)
    const isText = /text|json|csv/.test(file.type) || /\.(txt|md|csv)$/i.test(file.name)
    const textContent = isText ? await file.text() : undefined
    let dataUrl: string | undefined
    if (file.size <= 1.5 * 1048576) dataUrl = await new Promise<string>((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result as string); fr.readAsDataURL(file) })
    await new Promise((r) => setTimeout(r, 500))
    const r = add({ name: file.name, category: cat, propertyId: prop || undefined, ownerId: user.id, visibleTo: vis, size: file.size, mime: file.type || 'application/octet-stream', hash, dataUrl, textContent })
    setBusy(false)
    if (!report(r, 'Document uploaded & fingerprinted', `SHA-256 ${shortHash(hash)} · awaiting admin review`)) return
    setFile(null)
    onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Upload document" description="A real SHA-256 fingerprint is computed in your browser with the Web Crypto API." size="lg"
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={submit} loading={busy} disabled={!file}><Fingerprint /> Upload & hash</Button></>}>
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); void pick(e.dataTransfer.files[0]) }}
        className="flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed border-line p-8 text-center transition hover:border-gold-400"
      >
        <Upload className="size-8 text-gold-500" />
        <p className="mt-2 font-bold">{file ? file.name : 'Drop a file or click to browse'}</p>
        <p className="text-xs text-muted">{file ? fmtSize(file.size) : `PDF, TXT, JPG, PNG, WebP, DOC or DOCX up to ${maxMb} MB. Text files enable AI extraction demos.`}</p>
        <input type="file" accept=".pdf,.txt,.jpg,.jpeg,.png,.webp,.doc,.docx" className="sr-only" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
      </label>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Category"><Select value={cat} onChange={(e) => setCat(e.target.value as DocCategory)}>{CATS.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Related property"><Select value={prop} onChange={(e) => setProp(e.target.value)}><option value="">None</option>{myProps.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</Select></Field>
      </div>
      <div className="mt-4">
        <p className="mb-2 text-[13px] font-semibold">Visible to roles</p>
        <div className="flex flex-wrap gap-4">
          {(['buyer', 'seller', 'agent', 'admin'] as Role[]).map((r) => <Checkbox key={r} id={`vis-${r}`} label={r[0].toUpperCase() + r.slice(1)} checked={vis.includes(r)} onChange={(v) => setVis(v ? [...vis, r] : vis.filter((x) => x !== r))} />)}
        </div>
      </div>
    </Dialog>
  )
}

function AIPanel({ doc }: { doc: DocRecord }) {
  const [loading, setLoading] = useState(true)
  useEffect(() => { const t = setTimeout(() => setLoading(false), 900); return () => clearTimeout(t) }, [])
  if (!doc.textContent) return <p className="text-sm text-muted">AI extraction demo needs a text-based document (.txt). Binary files (PDF/images) are hashed and stored but not parsed in this frontend demo.</p>
  if (loading) return <div className="flex items-center gap-2 py-6 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Document Agent analysing…</div>
  const fields = extractFields(doc.textContent)
  const checklist = missingFields(doc.textContent, doc.category)
  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-navy-900 p-4 text-sm text-white dark:bg-white/5"><p className="mb-1 flex items-center gap-1.5 text-xs font-bold text-gold-300"><Sparkles className="size-3.5" /> Summary</p>{summarize(doc.textContent, doc.category)}</div>
      <div>
        <p className="mb-2 text-sm font-bold">Extracted fields</p>
        <div className="grid gap-2 sm:grid-cols-2">{fields.map((f) => <div key={f.label} className="rounded-lg surface-2 px-3 py-2"><p className="text-[11px] font-bold text-muted uppercase">{f.label}</p><p className="text-sm font-semibold">{f.value}</p></div>)}</div>
      </div>
      <div>
        <p className="mb-2 flex items-center gap-1.5 text-sm font-bold"><ListChecks className="size-4" /> Missing-field checklist ({doc.category})</p>
        <ul className="space-y-1">{checklist.map((c) => <li key={c.field} className="flex items-center gap-2 text-sm">{c.present ? <CheckCircle2 className="size-4 text-teal-600" /> : <XCircle className="size-4 text-red-500" />} {c.field} {!c.present && <Badge tone="red">Missing</Badge>}</li>)}</ul>
      </div>
      <DemoBadge>Rule-based extraction demo, not an LLM</DemoBadge>
    </div>
  )
}

export function Documents() {
  const user = useCurrentUser()!
  const docs = useVisibleDocs()
  const props = useStore((s) => s.properties)
  const del = useStore((s) => s.deleteDocument)
  const db = useDb()
  const [cat, setCat] = useState<'All' | DocCategory>('All')
  const [upload, setUpload] = useState(false)
  const [preview, setPreview] = useState<DocRecord | null>(null)
  const [ai, setAi] = useState<DocRecord | null>(null)
  const [delId, setDelId] = useState<string | null>(null)
  const list = docs.filter((d) => cat === 'All' || d.category === cat)
  return (
    <div>
      <PageHeader eyebrow="Document center" title="Documents" description="Upload, categorise, preview and download transaction documents. Each upload gets a real SHA-256 fingerprint. Visibility is role-based." actions={<Button onClick={() => setUpload(true)}><Upload /> Upload document</Button>} />
      <div className="mb-5 flex flex-wrap gap-2">
        {(['All', ...CATS] as const).map((c) => (
          <button key={c} onClick={() => setCat(c)} className={cn('rounded-full border px-3 py-1.5 text-xs font-bold transition', cat === c ? 'border-navy-900 bg-navy-900 text-white dark:border-gold-400 dark:bg-gold-400 dark:text-navy-950' : 'border-line hover:border-gold-300')}>
            {c} <span className="opacity-60">({c === 'All' ? docs.length : docs.filter((d) => d.category === c).length})</span>
          </button>
        ))}
      </div>
      <Card>
        {list.length === 0 ? <EmptyState icon={FileText} title="No documents" description="Upload a deed, agreement, inspection report or disclosure to get started." /> : (
          <Table>
            <thead><tr><Th>Document</Th><Th>Category</Th><Th>Property</Th><Th>SHA-256</Th><Th>Integrity</Th><Th>Admin review</Th><Th className="text-right">Actions</Th></tr></thead>
            <tbody>
              {list.map((d) => (
                <tr key={d.id} className="hover:bg-[var(--surface-2)]">
                  <Td><div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-lg bg-gold-50 text-gold-600 dark:bg-gold-500/10"><FileText className="size-4" /></span><div><p className="font-semibold">{d.name}</p><p className="text-xs text-muted">{fmtSize(d.size)} · {formatDateTime(d.uploadedAt)}</p></div></div></Td>
                  <Td><Badge>{d.category}</Badge></Td>
                  <Td className="max-w-40 truncate text-xs">{props.find((p) => p.id === d.propertyId)?.title ?? '—'}</Td>
                  <Td><code className="text-xs">{shortHash(d.hash, 8)}</code></Td>
                  <Td><StatusBadge status={d.status} /></Td>
                  <Td><Badge tone={d.reviewStatus === 'Approved' ? 'green' : d.reviewStatus === 'Rejected' ? 'red' : 'amber'}>{d.reviewStatus}</Badge>{d.reviewNote && <p className="mt-0.5 max-w-40 truncate text-[11px] text-muted" title={d.reviewNote}>{d.reviewNote}</p>}</Td>
                  <Td className="text-right whitespace-nowrap">
                    <Button size="icon-sm" variant="ghost" onClick={() => setPreview(d)} aria-label="Preview"><Eye /></Button>
                    <Button size="icon-sm" variant="ghost" onClick={() => setAi(d)} aria-label="AI summary"><Sparkles /></Button>
                    {d.dataUrl ? <a href={d.dataUrl} download={d.name}><Button size="icon-sm" variant="ghost" aria-label="Download"><Download /></Button></a> : <Button size="icon-sm" variant="ghost" disabled aria-label="Download unavailable"><Download /></Button>}
                    {canDeleteDocument(db.users, user, d, docCtx(db, user)) && <Button size="icon-sm" variant="ghost" onClick={() => setDelId(d.id)} aria-label="Delete"><Trash2 /></Button>}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <UploadDialog open={upload} onOpenChange={setUpload} />
      <Dialog open={!!preview} onOpenChange={(v) => !v && setPreview(null)} title={preview?.name ?? ''} description={preview ? `${preview.category} · ${fmtSize(preview.size)}` : ''} size="lg">
        {preview && (
          preview.textContent ? <pre className="max-h-[50vh] overflow-auto rounded-xl surface-2 p-4 text-xs whitespace-pre-wrap">{preview.textContent}</pre>
          : preview.dataUrl && preview.mime.startsWith('image/') ? <img src={preview.dataUrl} alt={preview.name} className="max-h-[60vh] w-full rounded-xl object-contain" />
          : preview.dataUrl && preview.mime === 'application/pdf' ? <iframe src={preview.dataUrl} title={preview.name} className="h-[60vh] w-full rounded-xl" />
          : <p className="text-sm text-muted">Preview isn't supported for this file type in the demo.</p>
        )}
        {preview && <div className="mt-4 rounded-xl surface-2 p-3 text-xs"><p className="font-bold">SHA-256</p><code className="break-all">{preview.hash}</code></div>}
      </Dialog>
      <Dialog open={!!ai} onOpenChange={(v) => !v && setAi(null)} title="Document Agent analysis" description={ai?.name}>{ai && <AIPanel key={ai.id} doc={ai} />}</Dialog>
      <ConfirmDialog open={!!delId} onOpenChange={(v) => !v && setDelId(null)} title="Delete document?" description="The document and its stored fingerprint will be removed from this demo." danger confirmLabel="Delete" onConfirm={() => { report(del(delId!)) }} />
    </div>
  )
}

/* =================== VERIFICATION =================== */
export function Verification() {
  const docs = useVisibleDocs()
  const verify = useStore((s) => s.recordVerification)
  const [sel, setSel] = useState<string>('')
  const [result, setResult] = useState<null | { status: 'Verified' | 'Changed'; original: string; computed: string; file: string }>(null)
  const [busy, setBusy] = useState(false)
  const [upload, setUpload] = useState(false)
  const doc = docs.find((d) => d.id === sel) ?? docs[0]

  const run = async (computed: Promise<string>, label: string, demo = false) => {
    if (!doc) return
    setBusy(true)
    setResult(null)
    const h = await computed
    await new Promise((r) => setTimeout(r, 700))
    const status = verify(doc.id, h, demo) as 'Verified' | 'Changed'
    setResult({ status, original: doc.hash, computed: h, file: label })
    setBusy(false)
    if (status === 'Verified') toast.success('Hashes match: document unchanged')
    else toast.error('Hash mismatch: document has been altered')
  }
  const tamper = (t: string) => t.replace(/\$([\d,]+)/, (_m, n: string) => `$${(parseInt(n.replace(/,/g, ''), 10) + 10000).toLocaleString('en-US')}`) + (/\$/.test(t) ? '' : '\n(altered)')

  return (
    <div>
      <PageHeader eyebrow="Integrity" title="Document Verification" description="Compare a document against its registered SHA-256 fingerprint to detect any change." actions={<><DemoBadge>Blockchain ledger simulated</DemoBadge><Button variant="outline" onClick={() => setUpload(true)}><Upload /> Register new document</Button></>} />
      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {[
          [Fingerprint, 'Real SHA-256', 'Hashes are computed in-browser with crypto.subtle.digest. This part is genuine cryptography.'],
          [Link2, 'Simulated ledger', 'Transaction IDs & block numbers are derived locally for illustration. No blockchain network is contacted, and localStorage is not a blockchain.'],
          [AlertTriangle, 'Scope', 'A matching hash proves the file is unchanged since registration. It does not establish legal ownership or the document\'s original legal authenticity.'],
        ].map(([I, t, d]) => { const Icon = I as typeof Fingerprint; return <Card key={t as string} className="p-4"><Icon className="size-5 text-gold-500" /><p className="mt-2 text-sm font-bold">{t as string}</p><p className="text-xs text-muted">{d as string}</p></Card> })}
      </div>
      {!doc ? <Card><EmptyState icon={ShieldCheck} title="No registered documents" description="Upload a document first to register its fingerprint." action={<Button onClick={() => setUpload(true)}>Register document</Button>} /></Card> : (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <Card>
            <CardHeader title="1 · Select registered document" />
            <div className="space-y-4 p-5">
              <Select value={doc.id} onChange={(e) => { setSel(e.target.value); setResult(null) }} aria-label="Registered document">{docs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
              <div className="space-y-2 rounded-xl surface-2 p-4 text-sm">
                {[['Type', doc.category], ['Uploader', useStore.getState().users.find((u) => u.id === doc.ownerId)?.name ?? '—'], ['Registered', formatDateTime(doc.uploadedAt)], ['Simulated tx', shortHash(doc.simulatedTx, 12)], ['Simulated block', `#${doc.simulatedBlock.toLocaleString('en-US')}`]].map(([k, v]) => <div key={k} className="flex justify-between gap-3"><span className="text-muted">{k}</span><span className="font-semibold">{v}</span></div>)}
                <div><p className="text-muted">Registered SHA-256</p><code className="block text-xs break-all">{doc.hash}</code></div>
              </div>
              <p className="text-[13px] font-bold">2 · Verify</p>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line p-4 text-sm font-semibold transition hover:border-gold-400">
                <Upload className="size-4 text-gold-500" /> Upload a file to compare
                <input type="file" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void run(sha256File(f), f.name); e.target.value = '' }} />
              </label>
              {doc.textContent && (
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="teal" onClick={() => void run(sha256Text(doc.textContent!), 'Stored original')} disabled={busy}><ShieldCheck /> Verify original</Button>
                  <Button variant="danger" onClick={() => void run(sha256Text(tamper(doc.textContent!)), 'Altered copy (price +$10,000)', true)} disabled={busy}><AlertTriangle /> Test altered copy</Button>
                </div>
              )}
              {doc.textContent && <p className="text-[11px] text-muted">"Test altered copy" changes one dollar figure in the document text and re-hashes it, showing that even a tiny edit produces a completely different fingerprint. It is a demonstration: the real document isn't flagged.</p>}
            </div>
          </Card>
          <div className="space-y-6">
            <Card className="min-h-[220px] p-5">
              <p className="mb-3 text-sm font-bold">Result</p>
              <AnimatePresence mode="wait">
                {busy ? (
                  <motion.div key="b" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center py-8 text-sm text-muted"><Loader2 className="size-8 animate-spin text-gold-500" /><p className="mt-3">Computing SHA-256 & comparing…</p></motion.div>
                ) : result ? (
                  <motion.div key="r" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
                    <div className={cn('flex items-center gap-3 rounded-xl p-4', result.status === 'Verified' ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-red-50 text-red-800 dark:bg-red-500/10 dark:text-red-300')}>
                      {result.status === 'Verified' ? <CheckCircle2 className="size-8" /> : <XCircle className="size-8" />}
                      <div><p className="text-lg font-bold">{result.status === 'Verified' ? 'Verified: hashes match' : 'Changed: hashes differ'}</p><p className="text-xs opacity-80">Compared: {result.file}</p></div>
                    </div>
                    <div className="mt-4 space-y-2 text-xs">
                      <div><p className="font-bold text-muted">Registered</p><code className="break-all">{result.original}</code></div>
                      <div><p className="font-bold text-muted">Recalculated</p><code className={cn('break-all', result.status === 'Changed' && 'text-red-600 dark:text-red-400')}>{result.computed}</code></div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.p key="e" className="py-10 text-center text-sm text-muted">Upload a file or use a test button to run verification.</motion.p>
                )}
              </AnimatePresence>
            </Card>
            <Card>
              <CardHeader title="Verification history & audit trail" description={doc.name} action={<ScrollText className="size-4 text-muted" />} />
              <ul className="max-h-72 overflow-y-auto scrollbar-thin">
                {doc.history.map((h) => (
                  <li key={h.id} className="flex items-center justify-between gap-3 border-b border-line px-5 py-3 text-sm last:border-0">
                    <div><StatusBadge status={h.result} /><p className="mt-1 text-xs text-muted">{h.by} · {formatDateTime(h.at)}</p></div>
                    <code className="text-xs text-muted">{shortHash(h.hash, 8)}</code>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      )}
      <UploadDialog open={upload} onOpenChange={setUpload} />
    </div>
  )
}

/* =================== ADMIN DOCUMENT REVIEW =================== */
export function DocumentReview() {
  const docs = useStore((s) => s.documents)
  const users = useStore((s) => s.users)
  const props = useStore((s) => s.properties)
  const review = useStore((s) => s.reviewDocument)
  const [tab, setTab] = useState<'Pending Review' | 'Approved' | 'Rejected'>('Pending Review')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [preview, setPreview] = useState<DocRecord | null>(null)
  const list = docs.filter((d) => d.reviewStatus === tab)
  return (
    <div>
      <PageHeader eyebrow="Trust & safety" title="Document Review" description="Review uploaded transaction documents. Approval confirms the document is acceptable for the transaction file; it is separate from the SHA-256 integrity check, and neither establishes legal ownership." />
      <div className="mb-4 flex gap-2">{(['Pending Review', 'Approved', 'Rejected'] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={cn('rounded-full border px-3 py-1.5 text-xs font-bold', tab === t ? 'border-navy-900 bg-navy-900 text-white dark:border-gold-400 dark:bg-gold-400 dark:text-navy-950' : 'border-line')}>{t} ({docs.filter((d) => d.reviewStatus === t).length})</button>)}</div>
      {list.length === 0 ? <Card><EmptyState icon={ShieldCheck} title={`No ${tab.toLowerCase()} documents`} /></Card> : (
        <div className="space-y-3">
          {list.map((d) => (
            <Card key={d.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold">{d.name}</p>
                  <p className="text-xs text-muted">{d.category} · {fmtSize(d.size)} · uploaded by {users.find((u) => u.id === d.ownerId)?.name} · {formatDateTime(d.uploadedAt)}</p>
                  <p className="text-xs text-muted">Property: {props.find((p) => p.id === d.propertyId)?.title ?? 'None'} · SHA-256 <code>{shortHash(d.hash, 8)}</code> · integrity <StatusBadge status={d.status} /></p>
                  {d.reviewedBy && <p className="mt-1 text-xs">Reviewed by {d.reviewedBy}{d.reviewNote ? `: "${d.reviewNote}"` : ''}</p>}
                </div>
                <Button size="sm" variant="outline" onClick={() => setPreview(d)}><Eye /> Preview</Button>
              </div>
              {tab === 'Pending Review' && (
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input value={notes[d.id] ?? ''} onChange={(e) => setNotes({ ...notes, [d.id]: e.target.value })} placeholder="Review note (required to reject)" aria-label={`Review note for ${d.name}`} className="h-9 flex-1 rounded-xl border border-line surface px-3 text-sm" />
                  <Button size="sm" variant="teal" onClick={() => report(review(d.id, 'Approved', notes[d.id]))}><CheckCircle2 /> Approve</Button>
                  <Button size="sm" variant="danger" onClick={() => report(review(d.id, 'Rejected', notes[d.id]))}><XCircle /> Reject</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
      <Dialog open={!!preview} onOpenChange={(v) => !v && setPreview(null)} title={preview?.name ?? ''} size="lg">
        {preview?.textContent ? <pre className="max-h-[55vh] overflow-auto rounded-xl surface-2 p-4 text-xs whitespace-pre-wrap">{preview.textContent}</pre>
          : preview?.dataUrl && preview.mime.startsWith('image/') ? <img src={preview.dataUrl} alt={preview.name} className="max-h-[60vh] w-full rounded-xl object-contain" />
          : preview?.dataUrl && preview.mime === 'application/pdf' ? <iframe src={preview.dataUrl} title={preview.name} className="h-[60vh] w-full rounded-xl" />
          : <p className="text-sm text-muted">Preview isn't available for this file type in the demo.</p>}
      </Dialog>
    </div>
  )
}
