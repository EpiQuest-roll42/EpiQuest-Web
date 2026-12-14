import { Compass } from 'lucide-react';
import styles from './NotFoundView.module.css';

export function NotFoundView() {
  return (
    <div className={`page page--narrow ${styles.page}`}>
      <span className={styles.icon} aria-hidden="true">
        <Compass />
      </span>
      <p className={styles.code}>Erreur 404</p>
      <h1 className={styles.title} tabIndex={-1}>
        Page introuvable
      </h1>
      <p className={styles.text}>Cette page n’existe pas, ou elle a été déplacée.</p>
      <p>
        <a className="button button--primary" href="/campagnes">
          Retourner à mes campagnes
        </a>
      </p>
    </div>
  );
}
