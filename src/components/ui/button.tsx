import type { ComponentProps } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';

export const buttonVariants = cva('', { variants: {
  variant: { source: '', default: 'ui-button ui-button-primary', primary: 'ui-button ui-button-primary', outline: 'ui-button ui-button-outline', google: 'ui-button ui-button-google', secondary: 'ui-button ui-button-outline', ghost: 'ui-button ui-button-ghost', link: 'ui-button-link', destructive: 'ui-button ui-button-destructive' },
  size: { default: '', sm: 'ui-button-sm', lg: 'ui-button-lg', icon: 'ui-button-icon' },
}, defaultVariants: { variant: 'source', size: 'default' } });
export type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean; };
export function Button({ asChild = false, variant = 'source', size = 'default', className, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
