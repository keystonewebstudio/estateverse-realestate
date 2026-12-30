import { toast } from 'sonner'
import type { Result } from '@/lib/permissions'

// toast with the real result of an action
export function report(r: Result, success?: string, description?: string): boolean {
  if (r.ok) toast.success(success ?? r.message ?? 'Done', description ? { description } : undefined)
  else toast.error(r.error)
  return r.ok
}
