import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const pageContainerVariants = cva('flex w-full flex-col', {
  variants: {
    gap: {
      md: 'gap-(--space-4)',
      lg: 'gap-(--space-6)',
      xl: 'gap-(--space-7)',
    },
  },
  defaultVariants: { gap: 'md' },
});

type PageContainerProps = React.ComponentProps<'div'> & VariantProps<typeof pageContainerVariants>;

/**
 * Vertical stack for a page's sections. Max width and centering are applied once in
 * Layout (--page-max-width), so every page shares the same content edges.
 */
export function PageContainer({ gap, className, ...props }: PageContainerProps) {
  return <div className={cn(pageContainerVariants({ gap }), className)} {...props} />;
}
