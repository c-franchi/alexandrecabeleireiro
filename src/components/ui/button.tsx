import type { ComponentProps } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/lib/utils';

type ButtonProps = ComponentProps<'button'> & { asChild?: boolean; variant?: 'source' | 'primary' | 'outline' | 'google'; };
export function Button({ asChild = false, variant = 'source', className, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return <Comp className={cn(variant !== 'source' && `ui-button ui-button-${variant}`, className)} {...props} />;
}
