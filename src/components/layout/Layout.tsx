import { useLayoutEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { Header } from '@/components/layout/Header';
import { CompareBar } from '@/components/courses/CompareBar';
import { useFavoritesStore } from '@/stores/useFavoritesStore';
import { useCompareStore } from '@/stores/useCompareStore';
import { useIsMobile } from '@/hooks/useIsMobile';
import { cn } from '@/lib/utils';

type MobileNavId = 'home' | 'courses' | 'saved' | 'schedule' | 'compare';

const MOBILE_NAV: { id: MobileNavId; to: string; label: string; icon: React.ReactNode }[] = [
  {
    id: 'home', to: '/', label: '首頁',
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
  },
  {
    id: 'courses', to: '/courses', label: '課程',
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="15" y2="18"/></svg>,
  },
  {
    id: 'saved', to: '/favorites', label: '最愛',
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3h14a2 2 0 0 1 2 2v16l-7-4-7 4V5a2 2 0 0 1 2-2z"/></svg>,
  },
  {
    id: 'schedule', to: '/schedule', label: '時間表',
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
  },
  {
    id: 'compare', to: '/compare', label: '比較',
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>,
  },
];

/** Scroll offset of the page area per history entry, so Back returns to where you were. */
const scrollPositions = new Map<string, number>();

export function Layout() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const scrollRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const favCount = useFavoritesStore((s) => s.ids.length);
  const compareCount = useCompareStore((s) => s.ids.length);
  const showCompareBar = compareCount > 0 && location.pathname !== '/compare';

  // The page scrolls inside our own container (not window), so the browser can't restore it:
  // new pages start at the top, Back/Forward return to the saved offset.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = navigationType === 'POP' ? (scrollPositions.get(location.key) ?? 0) : 0;
    const onScroll = () => scrollPositions.set(location.key, el.scrollTop);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [location.key, navigationType]);

  return (
    // App shell: [scroll area (sticky header + page)] / [compare bar] / [mobile nav].
    // The bars are normal flex rows, not fixed overlays, so they never cover page content.
    <div
      className="flex h-dvh flex-col"
      // Height taken by the bottom bars, for sticky elements that size themselves to the viewport
      style={{ '--bottom-bars-height': `${(showCompareBar ? 64 : 0) + (isMobile ? 60 : 0)}px` } as React.CSSProperties}
    >
      <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <Header favoritesCount={favCount} compareCount={compareCount} />
        <main className="flex-1 p-(--space-4) md:p-(--space-6)">
          {/* One max width for every page, so switching tabs never changes the content edge */}
          <div className="mx-auto w-full max-w-(--page-max-width)">
            <Outlet />
          </div>
        </main>
      </div>

      {showCompareBar && <CompareBar />}

      {isMobile && (
        <nav className="flex h-[calc(60px+env(safe-area-inset-bottom))] shrink-0 border-t border-white/8 bg-(--color-dark) pb-[env(safe-area-inset-bottom)]">
          {MOBILE_NAV.map((item) => {
            const badge = item.id === 'saved' ? favCount : item.id === 'compare' ? compareCount : 0;
            return (
              <NavLink
                key={item.id}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'relative flex flex-1 flex-col items-center justify-center gap-[3px] pt-1 no-underline',
                    isActive ? 'text-(--color-accent-on-dark)' : 'text-white/38',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {item.icon}
                    <span className={cn('text-[10px]', isActive ? 'font-semibold' : 'font-normal')}>
                      {item.label}
                    </span>
                    {badge > 0 && (
                      <span className="absolute top-1 right-[20%] flex h-4 min-w-4 items-center justify-center rounded-full bg-(--color-accent-on-dark) px-1 text-[10px] font-bold text-(--color-dark)">
                        {badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      )}
    </div>
  );
}
