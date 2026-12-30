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
import './Documents.css'

// document types for the dropdown
const CATS: DocCategory[] = ['Deeds', 'Ownership Documents', 'Inspection Reports', 'Purchase Agreements', 'Tax Documents', 'Disclosures']
// bytes to KB / MB
const fmtSize = (b: number) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`)

const useVisibleDocs = () => useScoped().documents

// file is checked and hashed before it is saved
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
        className="upload-dialog-label"
      >
        <Upload className="upload-dialog-upload-icon" />
        <p className="upload-dialog-text">{file ? file.name : 'Drop a file or click to browse'}</p>
        <p className="documents-note">{file ? fmtSize(file.size) : `PDF, TXT, JPG, PNG, WebP, DOC or DOCX up to ${maxMb} MB. Text files enable AI extraction demos.`}</p>
        <input type="file" accept=".pdf,.txt,.jpg,.jpeg,.png,.webp,.doc,.docx" className="sr-only" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
      </label>
      <div className="upload-dialog-grid">
        <Field label="Category"><Select value={cat} onChange={(e) => setCat(e.target.value as DocCategory)}>{CATS.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Related property"><Select value={prop} onChange={(e) => setProp(e.target.value)}><option value="">None</option>{myProps.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</Select></Field>
      </div>
      <div className="mt-4">
        <p className="upload-dialog-visible-roles-text">Visible to roles</p>
        <div className="upload-dialog-group">
          {(['buyer', 'seller', 'agent', 'admin'] as Role[]).map((r) => <Checkbox key={r} id={`vis-${r}`} label={r[0].toUpperCase() + r.slice(1)} checked={vis.includes(r)} onChange={(v) => setVis(v ? [...vis, r] : vis.filter((x) => x !== r))} />)}
        </div>
      </div>
    </Dialog>
  )
}

function AIPanel({ doc }: { doc: DocRecord }) {
  const [loading, setLoading] = useState(true)
  useEffect(() => { const t = setTimeout(() => setLoading(false), 900); return () => clearTimeout(t) }, [])
  if (!doc.textContent) return <p className="documents-note-2">AI extraction demo needs a text-based document (.txt). Binary files (PDF/images) are hashed and stored but not parsed in this frontend demo.</p>
  if (loading) return <div className="ai-panel-document-agent-analysing-row"><Loader2 className="ai-panel-loader2-icon" /> Document Agent analysing…</div>
  const fields = extractFields(doc.textContent)
  const checklist = missingFields(doc.textContent, doc.category)
  return (
    <div className="space-y-5">
      <div className="ai-panel-summary-box"><p className="ai-panel-summary-text"><Sparkles className="size-3.5" /> Summary</p>{summarize(doc.textContent, doc.category)}</div>
      <div>
        <p className="ai-panel-extracted-fields-text">Extracted fields</p>
        <div className="ai-panel-grid">{fields.map((f) => <div key={f.label} className="ai-panel-box"><p className="ai-panel-note">{f.label}</p><p className="ai-panel-text">{f.value}</p></div>)}</div>
      </div>
      <div>
        <p className="ai-panel-missing-field-checklist-text"><ListChecks className="size-4" /> Missing-field checklist ({doc.category})</p>
        <ul className="space-y-1">{checklist.map((c) => <li key={c.field} className="ai-panel-item">{c.present ? <CheckCircle2 className="ai-panel-check-circle2-icon" /> : <XCircle className="ai-panel-x-circle-icon" />} {c.field} {!c.present && <Badge tone="red">Missing</Badge>}</li>)}</ul>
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
      <div className="documents-group">
        {(['All', ...CATS] as const).map((c) => (
          <button key={c} onClick={() => setCat(c)} className={cn('documents-btn', cat === c ? 'documents-btn-on' : 'documents-btn-off')}>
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
                  <Td><div className="documents-row"><span className="documents-icon-box"><FileText className="size-4" /></span><div><p className="font-semibold">{d.name}</p><p className="documents-note">{fmtSize(d.size)} · {formatDateTime(d.uploadedAt)}</p></div></div></Td>
                  <Td><Badge>{d.category}</Badge></Td>
                  <Td className="documents-cell">{props.find((p) => p.id === d.propertyId)?.title ?? '—'}</Td>
                  <Td><code className="text-xs">{shortHash(d.hash, 8)}</code></Td>
                  <Td><StatusBadge status={d.status} /></Td>
                  <Td><Badge tone={d.reviewStatus === 'Approved' ? 'green' : d.reviewStatus === 'Rejected' ? 'red' : 'amber'}>{d.reviewStatus}</Badge>{d.reviewNote && <p className="documents-note-3" title={d.reviewNote}>{d.reviewNote}</p>}</Td>
                  <Td className="documents-cell-2">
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
          preview.textContent ? <pre className="documents-code">{preview.textContent}</pre>
          : preview.dataUrl && preview.mime.startsWith('image/') ? <img src={preview.dataUrl} alt={preview.name} className="documents-image" />
          : preview.dataUrl && preview.mime === 'application/pdf' ? <iframe src={preview.dataUrl} title={preview.name} className="documents-box" />
          : <p className="documents-note-2">Preview isn't supported for this file type in the demo.</p>
        )}
        {preview && <div className="documents-sha-box"><p className="font-bold">SHA-256</p><code className="break-all">{preview.hash}</code></div>}
      </Dialog>
      <Dialog open={!!ai} onOpenChange={(v) => !v && setAi(null)} title="Document Agent analysis" description={ai?.name}>{ai && <AIPanel key={ai.id} doc={ai} />}</Dialog>
      <ConfirmDialog open={!!delId} onOpenChange={(v) => !v && setDelId(null)} title="Delete document?" description="The document and its stored fingerprint will be removed from this demo." danger confirmLabel="Delete" onConfirm={() => { report(del(delId!)) }} />
    </div>
  )
}

// verification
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
      <div className="verification-grid">
        {[
          [Fingerprint, 'Real SHA-256', 'Hashes are computed in-browser with crypto.subtle.digest. This part is genuine cryptography.'],
          [Link2, 'Simulated ledger', 'Transaction IDs & block numbers are derived locally for illustration. No blockchain network is contacted, and localStorage is not a blockchain.'],
          [AlertTriangle, 'Scope', 'A matching hash proves the file is unchanged since registration. It does not establish legal ownership or the document\'s original legal authenticity.'],
        ].map(([I, t, d]) => { const Icon = I as typeof Fingerprint; return <Card key={t as string} className="p-4"><Icon className="verification-icon" /><p className="verification-text">{t as string}</p><p className="documents-note">{d as string}</p></Card> })}
      </div>
      {!doc ? <Card><EmptyState icon={ShieldCheck} title="No registered documents" description="Upload a document first to register its fingerprint." action={<Button onClick={() => setUpload(true)}>Register document</Button>} /></Card> : (
        <div className="verification-verify-grid">
          <Card>
            <CardHeader title="1 · Select registered document" />
            <div className="verification-registered-sha-box">
              <Select value={doc.id} onChange={(e) => { setSel(e.target.value); setResult(null) }} aria-label="Registered document">{docs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
              <div className="verification-registered-sha-box-2">
                {[['Type', doc.category], ['Uploader', useStore.getState().users.find((u) => u.id === doc.ownerId)?.name ?? '—'], ['Registered', formatDateTime(doc.uploadedAt)], ['Simulated tx', shortHash(doc.simulatedTx, 12)], ['Simulated block', `#${doc.simulatedBlock.toLocaleString('en-US')}`]].map(([k, v]) => <div key={k} className="verification-row"><span className="text-muted">{k}</span><span className="font-semibold">{v}</span></div>)}
                <div><p className="text-muted">Registered SHA-256</p><code className="verification-box">{doc.hash}</code></div>
              </div>
              <p className="verification-verify-text">2 · Verify</p>
              <label className="verification-upload-file-compare-label">
                <Upload className="verification-upload-icon" /> Upload a file to compare
                <input type="file" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void run(sha256File(f), f.name); e.target.value = '' }} />
              </label>
              {doc.textContent && (
                <div className="verification-grid-2">
                  <Button variant="teal" onClick={() => void run(sha256Text(doc.textContent!), 'Stored original')} disabled={busy}><ShieldCheck /> Verify original</Button>
                  <Button variant="danger" onClick={() => void run(sha256Text(tamper(doc.textContent!)), 'Altered copy (price +$10,000)', true)} disabled={busy}><AlertTriangle /> Test altered copy</Button>
                </div>
              )}
              {doc.textContent && <p className="verification-test-altered-copy-note">"Test altered copy" changes one dollar figure in the document text and re-hashes it, showing that even a tiny edit produces a completely different fingerprint. It is a demonstration: the real document isn't flagged.</p>}
            </div>
          </Card>
          <div className="space-y-6">
            <Card className="verification-result-card">
              <p className="verification-result-text">Result</p>
              <AnimatePresence mode="wait">
                {busy ? (
                  <motion.div key="b" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="verification-computing-sha-comparing-stack"><Loader2 className="verification-loader2-icon" /><p className="mt-3">Computing SHA-256 & comparing…</p></motion.div>
                ) : result ? (
                  <motion.div key="r" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
                    <div className={cn('verification-row-2', result.status === 'Verified' ? 'verification-row-2-on' : 'verification-row-2-off')}>
                      {result.status === 'Verified' ? <CheckCircle2 className="size-8" /> : <XCircle className="size-8" />}
                      <div><p className="verification-text-2">{result.status === 'Verified' ? 'Verified: hashes match' : 'Changed: hashes differ'}</p><p className="verification-compared-text">Compared: {result.file}</p></div>
                    </div>
                    <div className="verification-registered-box">
                      <div><p className="verification-note">Registered</p><code className="break-all">{result.original}</code></div>
                      <div><p className="verification-note">Recalculated</p><code className={cn('verification-box-2', result.status === 'Changed' && 'verification-box-2-on')}>{result.computed}</code></div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.p key="e" className="verification-upload-file-use-note">Upload a file to run verification.</motion.p>
                )}
              </AnimatePresence>
            </Card>
            <Card>
              <CardHeader title="Verification history & audit trail" description={doc.name} action={<ScrollText className="verification-scroll-text-icon" />} />
              <ul className="verification-list">
                {doc.history.map((h) => (
                  <li key={h.id} className="verification-item">
                    <div><StatusBadge status={h.result} /><p className="verification-note-2">{h.by} · {formatDateTime(h.at)}</p></div>
                    <code className="documents-note">{shortHash(h.hash, 8)}</code>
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

// admin document review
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
      <div className="document-review-row">{(['Pending Review', 'Approved', 'Rejected'] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={cn('document-review-btn', tab === t ? 'document-review-btn-on' : 'document-review-btn-off')}>{t} ({docs.filter((d) => d.reviewStatus === t).length})</button>)}</div>
      {list.length === 0 ? <Card><EmptyState icon={ShieldCheck} title={`No ${tab.toLowerCase()} documents`} /></Card> : (
        <div className="space-y-3">
          {list.map((d) => (
            <Card key={d.id} className="p-4">
              <div className="document-review-uploaded-by-group">
                <div className="min-w-0">
                  <p className="font-bold">{d.name}</p>
                  <p className="documents-note">{d.category} · {fmtSize(d.size)} · uploaded by {users.find((u) => u.id === d.ownerId)?.name} · {formatDateTime(d.uploadedAt)}</p>
                  <p className="documents-note">Property: {props.find((p) => p.id === d.propertyId)?.title ?? 'None'} · SHA-256 <code>{shortHash(d.hash, 8)}</code> · integrity <StatusBadge status={d.status} /></p>
                  {d.reviewedBy && <p className="document-review-reviewed-by-text">Reviewed by {d.reviewedBy}{d.reviewNote ? `: "${d.reviewNote}"` : ''}</p>}
                </div>
                <Button size="sm" variant="outline" onClick={() => setPreview(d)}><Eye /> Preview</Button>
              </div>
              {tab === 'Pending Review' && (
                <div className="document-review-stack">
                  <input value={notes[d.id] ?? ''} onChange={(e) => setNotes({ ...notes, [d.id]: e.target.value })} placeholder="Review note (required to reject)" aria-label={`Review note for ${d.name}`} className="document-review-note-required-input" />
                  <Button size="sm" variant="teal" onClick={() => report(review(d.id, 'Approved', notes[d.id]))}><CheckCircle2 /> Approve</Button>
                  <Button size="sm" variant="danger" onClick={() => report(review(d.id, 'Rejected', notes[d.id]))}><XCircle /> Reject</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
      <Dialog open={!!preview} onOpenChange={(v) => !v && setPreview(null)} title={preview?.name ?? ''} size="lg">
        {preview?.textContent ? <pre className="document-review-code">{preview.textContent}</pre>
          : preview?.dataUrl && preview.mime.startsWith('image/') ? <img src={preview.dataUrl} alt={preview.name} className="documents-image" />
          : preview?.dataUrl && preview.mime === 'application/pdf' ? <iframe src={preview.dataUrl} title={preview.name} className="documents-box" />
          : <p className="documents-note-2">Preview isn't available for this file type in the demo.</p>}
      </Dialog>
    </div>
  )
}
