import { Outlet } from 'react-router';
import { Suspense } from 'react';
import { RouteStatusRegion } from './RouteStatusRegion';
import { RouteLoadingFallback } from './RouteLoadingFallback';
import logo from '../../assets/Logo.svg';
import styles from './AuthLayout.module.css';

export function AuthLayout() {
  return (
    <div className={styles.layout}>
      <header className={styles.brand}>
        <div className={styles.brandLockup}>
          <img className={styles.brandLogo} src={logo} alt="" width={120} height={120} />
          <p className={styles.brandName}>Lanterne</p>
        </div>
        <p className={styles.brandTagline}>Ta table de jeu de rôle, sur deux écrans.</p>
        <p className={styles.brandDescription}>
          Fiches, cartes, bestiaire et combat assisté. Compatible 5e édition, contenu SRD 5.1 sous
          licence CC BY 4.0.
        </p>
      </header>
      <main id="contenu-principal" tabIndex={-1} className={styles.content}>
        <RouteStatusRegion />
        <Suspense fallback={<RouteLoadingFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className={styles.footer}>
        <a className={styles.footerLink} href="/a-propos">
          À propos et mentions légales
        </a>
      </footer>
    </div>
  );
}
