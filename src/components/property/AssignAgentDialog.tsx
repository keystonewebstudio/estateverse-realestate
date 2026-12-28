import { useState } from 'react'
import { ArrowRight, UserCheck } from 'lucide-react'
import type { Property } from '@/types'
import { useStore } from '@/store/useStore'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/form'
import { report } from '@/lib/feedback'
import { isWorkingAgent } from '@/lib/permissions'
import { formatDateTime } from '@/lib/utils'

/** Admin: choose who works on this property. Shows what will move and the full assignment history. */
export function AssignAgentDialog({ property, onClose }: { property: Property | null; onClose: () => void }) {
  return (
    <Dialog open={!!property} onOpenChange={(v) => !v && onClose()} title={property?.agentId ? 'Reassign agent' : 'Assign agent'} description={property?.title} size="lg">
      {property && <Body key={property.id} property={property} onClose={onClose} />}
    </Dialog>
  )
}

function Body({ property: p, onClose }: { property: Property; onClose: () => void }) {
  const users = useStore((s) => s.users)
  const properties = useStore((s) => s.properties)
  const history = useStore((s) => s.assignments).filter((a) => a.propertyId === p.id)
  const assign = useStore((s) => s.reassignPropertyAgent)
  const agents = users.filter(isWorkingAgent)
  const name = (id?: string) => (id ? users.find((u) => u.id === id)?.name ?? 'Former user' : 'Unassigned')
  const [agentId, setAgentId] = useState(p.agentId ? '' : agents.some((a) => a.id === p.preferredAgentId) ? p.preferredAgentId! : '')
  const [note, setNote] = useState('')
  const load = (id: string) => properties.filter((x) => x.agentId === id && x.status !== 'Sold').length
  return (
    <div className="space-y-5">
      <div className="grid gap-2 rounded-xl surface-2 p-3 text-sm sm:grid-cols-3">
        <div><p className="text-xs text-muted">Owner</p><p className="font-semibold">{name(p.sellerId)}</p></div>
        <div><p className="text-xs text-muted">Current agent</p><p className="font-semibold">{name(p.agentId)}</p></div>
        <div><p className="text-xs text-muted">Requested by owner</p><p className="font-semibold">{p.preferredAgentId ? name(p.preferredAgentId) : 'No preference'}</p></div>
      </div>
      {agents.length === 0 ? <p className="text-sm text-muted">No verified agents yet. Approve an agent under Agent Management first.</p> : (
        <>
          <Field label="New agent" htmlFor="assign-agent">
            <Select id="assign-agent" value={agentId} onChange={(e) => setAgentId(e.target.value)}>
              <option value="">Choose an agent…</option>
              {agents.filter((a) => a.id !== p.agentId).map((a) => <option key={a.id} value={a.id}>{a.name} · {a.city}, {a.state} · {load(a.id)} current {load(a.id) === 1 ? 'property' : 'properties'}</option>)}
            </Select>
          </Field>
          <Field label="Reason (optional, kept in the history)" htmlFor="assign-note"><Input id="assign-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Agent on leave" /></Field>
          <p className="text-xs text-muted">{p.agentId ? `${name(p.agentId)} loses access immediately. Open viewings, offers, deals, open houses, conversations and leads for this property move to the new agent.` : 'Only the agent you assign can see and work on this property.'}</p>
          <div className="flex flex-wrap justify-end gap-2">
            {p.agentId && ['Draft', 'Under Review', 'Rejected'].includes(p.status) && <Button variant="ghost" className="mr-auto text-red-600" onClick={() => { if (report(assign(p.id, null, note))) onClose() }}>Remove agent</Button>}
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button disabled={!agentId} onClick={() => { if (report(assign(p.id, agentId, note))) onClose() }}><UserCheck /> {p.agentId ? 'Reassign' : 'Assign'}</Button>
          </div>
        </>
      )}
      <div>
        <p className="mb-2 text-sm font-bold">Assignment history</p>
        {history.length === 0 ? <p className="text-sm text-muted">No changes recorded yet.</p> : (
          <ol className="max-h-48 space-y-2 overflow-y-auto text-sm scrollbar-thin">
            {history.map((h) => (
              <li key={h.id} className="rounded-lg surface-2 px-3 py-2">
                <p className="flex flex-wrap items-center gap-1.5 font-semibold">{name(h.fromAgentId)} <ArrowRight className="size-3.5 text-muted" /> {name(h.toAgentId)}</p>
                <p className="text-xs text-muted">{h.byName} · {formatDateTime(h.at)}{h.note ? ` · ${h.note}` : ''}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}
