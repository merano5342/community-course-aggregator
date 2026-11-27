import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const pageContainerVariants = cva('mx-auto flex w-full flex-col', {
  variants: {
    width: {
      /** Reading pages: 首頁、關於 */
      narrow: 'max-w-3xl',
      /** Tool pages: 我的最愛、時間表、比較 */
      default: 'max-w-5xl',
    },
    gap: {
      md: 'gap-(--space-4)',
      lg: 'gap-(--space-6)',
      xl: 'gap-(--space-7)',
    },
  },
  defaultVariants: { width: 'default', gap: 'md' },
});

type PageContainerProps = React.ComponentProps<'div'> & VariantProps<typeof pageContainerVariants>;

/** Centered, width-capped column shared by every page except the full-width course grid. */
export function PageContainer({ width, gap, className, ...props }: PageContainerProps) {
  return <div className={cn(pageContainerVariants({ width, gap }), className)} {...props} />;
}
