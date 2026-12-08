import { Outlet, NavLink, Link } from 'react-router';
import { useEffect, useRef } from 'react';
import type { MouseEvent } from 'react';
import { useMatches } from 'react-router';
import { Suspense } from 'react';
import { isRouteHandle } from '../RouteHandle';
import { RouteStatusRegion } from './RouteStatusRegion';
import { RouteLoadingFallback } from './RouteLoadingFallback';
import { useThemePalette } from '../useThemePalette';
import { LanternLogo } from '../../components/LanternLogo';
import { ThemeToggle } from '../../components/ThemeToggle';
import styles from './AppLayout.module.css';

export function DocumentTitleManager() {
  const matches = useMatches();

  useEffect(() => {
    const currentMatch = matches[matches.length - 1];
    const routeTitle = isRouteHandle(currentMatch?.handle) ? currentMatch.handle.title : undefined;

    if (routeTitle) {
      document.title = `${routeTitle} · Lanterne`;
    } else {
      document.title = 'Lanterne';
    }
  }, [matches]);

  return null;
}

export function AppLayout() {
  const mainRef = useRef<HTMLElement>(null);
  const { palette, choosePalette } = useThemePalette();

  function focusMain(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    mainRef.current?.focus();
  }

  return (
    <>
      <a href="#contenu-principal" className="skip-link" onClick={focusMain}>
        Aller au contenu
      </a>

      <header className={styles.header}>
        <Link to="/campagnes" className={styles.brand}>
          <LanternLogo className={styles.brandLogo} />
          <span className={styles.brandName}>Lanterne</span>
        </Link>

        <nav aria-label="Navigation principale" className={styles.nav}>
          <ul className={styles.navList}>
            <li>
              <NavLink to="/campagnes" className={styles.navLink}>
                Mes campagnes
              </NavLink>
            </li>
            <li>
              <NavLink to="/rejoindre" className={styles.navLink}>
                Rejoindre une campagne
              </NavLink>
            </li>
            <li>
              <NavLink to="/profil" className={styles.navLink}>
                Profil
              </NavLink>
            </li>
          </ul>
        </nav>

        <div className={styles.actions}>
          <ThemeToggle
            isTablePalette={palette === 'table'}
            onToggle={() => choosePalette(palette === 'table' ? 'clair' : 'table')}
          />
        </div>
      </header>

      <main id="contenu-principal" ref={mainRef} tabIndex={-1}>
        <RouteStatusRegion />
        <Suspense fallback={<RouteLoadingFallback />}>
          <Outlet />
        </Suspense>
      </main>
    </>
  );
}
