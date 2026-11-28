import { NavLink } from 'react-router-dom';
import { Badge } from '@/components/core/Badge';
import { useIsMobile } from '@/hooks/useIsMobile';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { to: '/', label: '首頁', end: true },
  { to: '/courses', label: '課程列表' },
  { to: '/compare', label: '跨校比較' },
  { to: '/favorites', label: '我的最愛' },
  { to: '/schedule', label: '時間表' },
  { to: '/about', label: '關於' },
];

/** 2×2 dot mark from the 鄰學 logo (src/assets/logo.svg): dark / accent / accent / dark. */
function LogoMark() {
  return (
    <span className="grid size-5 grid-cols-2 gap-0.5" aria-hidden>
      <span className="rounded-full bg-(--color-text-primary)" />
      <span className="rounded-full bg-(--color-accent)" />
      <span className="rounded-full bg-(--color-accent)" />
      <span className="rounded-full bg-(--color-text-primary)" />
    </span>
  );
}

export interface HeaderProps {
  favoritesCount?: number;
  compareCount?: number;
}

/**
 * Sticky top bar. It sits inside Layout's flex-column scroll container, so it must not
 * shrink (`shrink-0`) — otherwise long pages squeeze it below --header-height.
 */
export function Header({ favoritesCount = 0, compareCount = 0 }: HeaderProps) {
  const isMobile = useIsMobile();

  return (
    <header className="sticky top-0 z-10 h-(--header-height) shrink-0 border-b border-black/7 bg-(--color-surface-bg) px-(--space-4) md:px-(--space-6)">
      {/* Same max width as Layout's page column, so the logo and nav line up with page content */}
      <div className="mx-auto flex h-full w-full max-w-(--page-max-width) items-center justify-between">
        <div className="flex items-center gap-(--space-6)">
          <NavLink to="/" className="flex items-center gap-2 text-(--color-text-primary) no-underline" aria-label="鄰學 首頁">
            <LogoMark />
            <span className="font-heading text-(length:--text-lg) leading-none font-bold">鄰學</span>
          </NavLink>
          {!isMobile && (
            <nav className="flex gap-(--space-5)">
              {NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    cn(
                      'text-(length:--text-base) leading-none no-underline transition-colors duration-(--dur-fast)',
                      isActive
                        ? 'font-semibold text-(--color-accent)'
                        : 'font-normal text-(--color-text-secondary) hover:text-(--color-text-primary)',
                    )
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-(--space-2)">
          {favoritesCount > 0 && <Badge variant="accent">最愛 {favoritesCount}</Badge>}
          {compareCount > 0 && <Badge variant="dark">比較 {compareCount}</Badge>}
        </div>
      </div>
    </header>
  );
}
