import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-navy-900 text-white hover:bg-navy-800 shadow-sm dark:bg-gold-400 dark:text-navy-950 dark:hover:bg-gold-300',
        gold: 'bg-gold-400 text-navy-950 hover:bg-gold-300 shadow-sm',
        teal: 'bg-teal-600 text-white hover:bg-teal-700',
        outline: 'border border-line surface text-fg hover:border-navy-300 hover:bg-[var(--surface-2)]',
        ghost: 'text-fg hover:bg-[var(--surface-2)]',
        subtle: 'surface-2 text-fg hover:brightness-95',
        danger: 'bg-red-600 text-white hover:bg-red-700',
        link: 'text-gold-600 underline-offset-4 hover:underline dark:text-gold-300 px-0',
        glass: 'bg-white/10 text-white border border-white/25 backdrop-blur hover:bg-white/20',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        default: 'h-10 px-4',
        lg: 'h-12 px-6 text-[15px]',
        icon: 'size-10',
        'icon-sm': 'size-8',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  loading?: boolean
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, loading, children, disabled, ...props }, ref) => (
  <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} {...props}>
    {loading && <Loader2 className="animate-spin" />}
    {children}
  </button>
))
Button.displayName = 'Button'
