import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, Circle, FileSignature, Handshake, KeyRound, XCircle } from 'lucide-react'
import { describeTerms, useCurrentUser, useStore } from '@/store/useStore'
import { useScoped } from '@/store/useScoped'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, Textarea } from '@/components/ui/form'
import { Avatar, Badge, Card, EmptyState, PageHeader, Progress, Segmented, StatusBadge } from '@/components/ui/misc'
import { SmartImage } from '@/components/ui/SmartImage'
import { AgreementPanel } from '@/components/property/ActionDialogs'
import { canRunDeal, isWorkingAgent } from '@/lib/permissions'
import { cn, formatDate, formatDateTime, formatUSD, isoDate } from '@/lib/utils'
import type { Deal, DealStepKey } from '@/types'
import './Closings.css'

// closings (escrow tracker)
export function Closings() {
  const user = useCurrentUser()!
  const { deals } = useScoped()
  const props = useStore((s) => s.properties)
  const users = useStore((s) => s.users)
  const complete = useStore((s) => s.completeDealStep)
  const failStep = useStore((s) => s.failDealStep)
  const cancel = useStore((s) => s.cancelDeal)
  const [tab, setTab] = useState<'open' | 'closed' | 'all'>('open')
  const [dlg, setDlg] = useState<null | { deal: Deal; mode: 'done' | 'fail' | 'cancel'; key?: DealStepKey; label?: string }>(null)
  const [note, setNote] = useState('')
  const mine = deals
    .filter((d) => (tab === 'all' ? true : tab === 'open' ? d.status === 'Under Contract' : d.status !== 'Under Contract'))
  const run = () => {
    if (!dlg) return
    const r = dlg.mode === 'done' ? complete(dlg.deal.id, dlg.key!, note) : dlg.mode === 'fail' ? failStep(dlg.deal.id, dlg.key!, note) : cancel(dlg.deal.id, note)
    if (!r.ok) return toast.error(r.error)
    toast.success(r.message ?? 'Updated')
    setDlg(null); setNote('')
  }
  const today = isoDate(new Date())
  return (
    <div>
      <PageHeader eyebrow="Escrow" title="Closings" description="After an offer is accepted the home is under contract. The listing agent completes each step in order: earnest money, inspection, appraisal, loan approval, title, final walk-through, then closing. A failed contingency cancels the deal and refunds the buyer's earnest money." actions={<Segmented value={tab} onChange={setTab} options={[{ value: 'open', label: 'Under contract' }, { value: 'closed', label: 'Closed / cancelled' }, { value: 'all', label: 'All' }]} />} />
      {mine.length === 0 ? (
        <Card><EmptyState icon={Handshake} title={tab === 'open' ? 'No deals under contract' : 'Nothing here yet'} description="A deal appears here automatically when a seller accepts an offer (or a buyer accepts a counter-offer)." /></Card>
      ) : (
        <div className="space-y-5">
          {mine.map((d) => {
            const p = props.find((x) => x.id === d.propertyId)
            const buyer = users.find((x) => x.id === d.buyerId)
            const seller = users.find((x) => x.id === d.sellerId)
            const agent = users.find((x) => x.id === d.agentId)
            const doneCount = d.steps.filter((s) => s.status === 'Done').length
            const next = d.steps.find((s) => s.status === 'Pending')
            const canRun = d.status === 'Under Contract' && canRunDeal(users, user, d, p)
            const canInvoke = d.status === 'Under Contract' && (user.id === d.buyerId || canRunDeal(users, user, d, p))
            return (
              <motion.div key={d.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                <Card className="overflow-hidden">
                  <div className="closings-buyer-stack">
                    <SmartImage src={p?.images[0]} alt={p?.title ?? 'Property'} className="closings-image" />
                    <div className="closings-box">
                      <div className="closings-group">
                        <div>
                          <Link to={`/property/${d.propertyId}`} className="closings-link">{p?.title ?? 'Property'}</Link>
                          <p className="closings-note">{p ? `${p.address}, ${p.city}, ${p.state} ${p.zip}` : ''}</p>
                        </div>
                        <StatusBadge status={d.status} />
                      </div>
                      <div className="closings-contract-price-grid">
                        <div><p className="closings-note-2">Contract price</p><p className="font-display closings-text">{formatUSD(d.price)}</p></div>
                        <div><p className="closings-note-2">Earnest money</p><p className="font-semibold">{formatUSD(d.terms.earnestMoney)}</p></div>
                        <div><p className="closings-note-2">Financing</p><p className="font-semibold">{d.terms.financing}</p></div>
                        <div><p className="closings-note-2">Target closing</p><p className="font-semibold">{formatDate(d.terms.closingDate)}</p></div>
                      </div>
                      <p className="closings-buyer-note">Buyer {buyer?.name} · Seller {seller?.name} · Listing agent {agent?.name} · Accepted {formatDate(d.acceptedAt)}</p>
                      <p className="closings-note-3">{describeTerms(d.terms)}</p>
                      <div className="closings-row"><Progress value={(doneCount / d.steps.length) * 100} tone="teal" /><span className="closings-steps-label">{doneCount}/{d.steps.length} steps</span></div>
                    </div>
                  </div>
                  <ol className="closings-list">
                    {d.steps.map((st) => {
                      const overdue = st.status === 'Pending' && st.dueDate < today && d.status === 'Under Contract'
                      return (
                        <li key={st.key} className={cn('closings-item', next?.key === st.key && d.status === 'Under Contract' && 'closings-item-on')}>
                          {st.status === 'Done' ? <CheckCircle2 className="closings-check-circle2-icon" /> : st.status === 'Failed' ? <XCircle className="closings-x-circle-icon" /> : <Circle className="size-5 text-muted/50" />}
                          <div className="closings-box">
                            <p className={cn('closings-text-2', st.status === 'Done' && 'closings-text-2-on')}>{st.label} {st.contingency && <Badge tone="amber" className="ml-1">Contingency</Badge>}</p>
                            <p className="closings-note">{st.status === 'Pending' ? `Due ${formatDate(st.dueDate)}` : `${st.status} by ${st.by} · ${formatDateTime(st.doneAt!)}`}{st.note ? ` · "${st.note}"` : ''} {overdue && <span className="closings-overdue-label">· overdue</span>}</p>
                          </div>
                          {next?.key === st.key && d.status === 'Under Contract' && (
                            <div className="closings-row-2">
                              {canInvoke && st.contingency && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => { setDlg({ deal: d, mode: 'fail', key: st.key, label: st.label }); setNote('') }}><AlertTriangle /> Contingency failed</Button>}
                              {canRun && <Button size="sm" variant="teal" onClick={() => { setDlg({ deal: d, mode: 'done', key: st.key, label: st.label }); setNote('') }}>{st.key === 'closing' ? <><KeyRound /> Close deal</> : <><CheckCircle2 /> Mark done</>}</Button>}
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ol>
                  {d.status === 'Cancelled' && <p className="closings-cancelled-text">Cancelled: {d.cancelReason} {d.earnestRefunded ? '· Earnest money refunded to the buyer.' : ''}</p>}
                  {d.status === 'Closed' && <p className="closings-closed-text">Closed on {formatDate(d.closedAt!)}. Ownership transferred and the listing is marked Sold.</p>}
                  {d.status === 'Under Contract' && (
                    <div className="closings-row-3"><Button size="sm" variant="ghost" className="text-red-600" onClick={() => { setDlg({ deal: d, mode: 'cancel' }); setNote('') }}>Cancel deal</Button></div>
                  )}
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}
      <Dialog open={!!dlg} onOpenChange={(v) => !v && setDlg(null)} title={dlg?.mode === 'done' ? (dlg.key === 'closing' ? 'Close the deal' : 'Mark step done') : dlg?.mode === 'fail' ? 'Contingency not met' : 'Cancel this deal'}
        description={dlg?.label ?? 'The listing returns to the market and everyone is notified.'}
        footer={<><Button variant="outline" onClick={() => setDlg(null)}>Back</Button><Button variant={dlg?.mode === 'done' ? 'teal' : 'danger'} onClick={run}>{dlg?.mode === 'done' ? 'Confirm' : dlg?.mode === 'fail' ? 'Cancel deal & refund earnest money' : 'Cancel deal'}</Button></>}>
        <Field label={dlg?.mode === 'done' ? 'Note (optional)' : 'What happened? (required)'}>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={dlg?.mode === 'done' ? 'e.g. Wire received by First American Title' : dlg?.mode === 'fail' ? 'e.g. Appraisal came in $40,000 below contract price' : 'e.g. Buyer and seller mutually agreed to cancel'} />
        </Field>
        {dlg?.mode === 'done' && dlg.key === 'closing' && <p className="closings-closing-marks-property-note">Closing marks the property Sold, closes the buyer's CRM lead at the contract price and adds the deal to the agent's record.</p>}
      </Dialog>
    </div>
  )
}

// buyer agreements
export function Agreements() {
  const user = useCurrentUser()!
  const agreements = useStore((s) => s.agreements)
  const users = useStore((s) => s.users)
  const end = useStore((s) => s.endBuyerAgreement)
  const [agentId, setAgentId] = useState('')
  const today = isoDate(new Date())
  const mine = agreements.filter((a) => user.role === 'admin' || a.buyerId === user.id || a.agentId === user.id)
  const agents = users.filter(isWorkingAgent)
  const status = (a: (typeof mine)[number]) => (a.status === 'Active' && a.expiresAt < today ? 'Expired' : a.status)
  return (
    <div>
      <PageHeader eyebrow="Representation" title="Buyer Agreements" description="Since August 17, 2024, US agents who use an MLS must sign a written agreement with a buyer before touring a home. It states the agent's services and compensation. EstateVerse asks for it automatically before the first viewing or offer on a for-sale home." />
      {user.role === 'buyer' && (
        <Card className="agreements-sign-agreement-agent-card">
          <p className="agreements-sign-agreement-agent-text">Sign an agreement with an agent</p>
          {agents.length === 0 ? <p className="agreements-verified-agents-yet-note">No verified agents yet.</p> : (
            <>
              <select value={agentId} onChange={(e) => setAgentId(e.target.value)} className="agreements-agent-box" aria-label="Agent">
                <option value="">Choose an agent…</option>
                {agents.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.city}, {a.state} · {a.buyerFeePct ?? 2.5}%</option>)}
              </select>
              {agentId && <AgreementPanel key={agentId} agentId={agentId} onSigned={() => setAgentId('')} />}
            </>
          )}
        </Card>
      )}
      <Card>
        {mine.length === 0 ? <EmptyState icon={FileSignature} title="No buyer agreements yet" description={user.role === 'buyer' ? 'You will be asked to sign one before your first viewing or offer.' : 'Agreements appear here when buyers sign them with you.'} /> : (
          <ul>
            {mine.map((a) => {
              const buyer = users.find((u) => u.id === a.buyerId)
              const agent = users.find((u) => u.id === a.agentId)
              const st = status(a)
              return (
                <li key={a.id} className="agreements-purchase-price-signed-item">
                  <Avatar name={(user.role === 'buyer' ? agent?.name : buyer?.name) ?? '?'} size={40} />
                  <div className="closings-box">
                    <p className="font-bold">{buyer?.name} ↔ {agent?.name}</p>
                    <p className="closings-note">{a.kind} · {a.feePct}% of purchase price · signed "{a.signedName}" on {formatDateTime(a.signedAt)} · expires {formatDate(a.expiresAt)}</p>
                  </div>
                  <Badge tone={st === 'Active' ? 'green' : 'neutral'}>{st}</Badge>
                  {st === 'Active' && (user.role === 'admin' || user.id === a.buyerId || user.id === a.agentId) && <Button size="sm" variant="ghost" onClick={() => { const r = end(a.id); if (r.ok) toast.success(r.message); else toast.error(r.error) }}>End</Button>}
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </div>
  )
}
