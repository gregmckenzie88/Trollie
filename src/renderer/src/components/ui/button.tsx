import { forwardRef } from 'react'
import { cn } from '@renderer/lib/utils'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'ghost' | 'destructive'
  size?: 'default' | 'sm' | 'icon'
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors cursor-pointer',
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
          'disabled:pointer-events-none disabled:opacity-50',
          variant === 'default' &&
            'bg-primary text-primary-foreground shadow hover:bg-primary/90 active:bg-primary/75',
          variant === 'ghost' &&
            'hover:bg-accent hover:text-accent-foreground active:bg-muted',
          variant === 'destructive' &&
            'bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90',
          size === 'default' && 'h-9 px-4 py-2',
          size === 'sm' && 'h-8 px-3 text-xs',
          size === 'icon' && 'h-8 w-8 p-0',
          className
        )}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export { Button }
