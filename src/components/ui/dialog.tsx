import * as React from 'react'
import * as D from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './button'

export function Dialog({
  open, onOpenChange, title, description, children, footer, size = 'md',
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  title: React.ReactNode
  description?: React.ReactNode
  children?: React.ReactNode
  footer?: React.ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  const w = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size]
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-navy-950/50 backdrop-blur-[2px] data-[state=open]:animate-[fadeIn_.2s_ease]" />
        <D.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-line surface shadow-[var(--shadow-lift)] focus:outline-none',
            'data-[state=open]:animate-[dialogIn_.22s_cubic-bezier(.2,.8,.2,1)]',
            w,
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
            <div>
              <D.Title className="font-display text-xl font-semibold">{title}</D.Title>
              {description ? <D.Description className="mt-1 text-sm text-muted">{description}</D.Description> : <D.Description className="sr-only">Dialog</D.Description>}
            </div>
            <D.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close dialog">
                <X />
              </Button>
            </D.Close>
          </div>
          <div className="overflow-y-auto px-6 py-5 scrollbar-thin">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

export function Sheet({ open, onOpenChange, title, children, side = 'right' }: { open: boolean; onOpenChange: (v: boolean) => void; title: React.ReactNode; children: React.ReactNode; side?: 'right' | 'left' }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-navy-950/50 backdrop-blur-[2px]" />
        <D.Content
          className={cn(
            'fixed top-0 bottom-0 z-50 flex w-[min(92vw,440px)] flex-col border-line surface shadow-2xl focus:outline-none',
            side === 'right' ? 'right-0 border-l data-[state=open]:animate-[sheetR_.28s_cubic-bezier(.2,.8,.2,1)]' : 'left-0 border-r data-[state=open]:animate-[sheetL_.28s_cubic-bezier(.2,.8,.2,1)]',
          )}
        >
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <D.Title className="font-display text-lg font-semibold">{title}</D.Title>
            <D.Description className="sr-only">Panel</D.Description>
            <D.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close panel">
                <X />
              </Button>
            </D.Close>
          </div>
          <div className="flex-1 overflow-y-auto scrollbar-thin">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

// asks before doing the action
export function ConfirmDialog({
  open, onOpenChange, title, description, confirmLabel = 'Confirm', danger, onConfirm,
}: { open: boolean; onOpenChange: (v: boolean) => void; title: string; description: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void }) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant={danger ? 'danger' : 'default'} onClick={() => { onConfirm(); onOpenChange(false) }}>{confirmLabel}</Button>
        </>
      }
    >
      <p className="text-sm text-muted">{description}</p>
    </Dialog>
  )
}
