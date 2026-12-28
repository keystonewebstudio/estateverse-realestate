import { toast } from 'sonner'
import type { Result } from '@/lib/permissions'

/** Show the real outcome of a store action. Never shows success for a failed operation. */
export function report(r: Result, success?: string, description?: string): boolean {
  if (r.ok) toast.success(success ?? r.message ?? 'Done', description ? { description } : undefined)
  else toast.error(r.error)
  return r.ok
}
