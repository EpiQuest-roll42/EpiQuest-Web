import { ChevronRight, Plus, Swords } from 'lucide-react';
import { useId } from 'react';
import { Button } from '../../components/Button';
import { useEncounterList } from '../../viewModels/useEncounterList';
import styles from '../CampaignPages.module.css';

export function EncountersSection() {
  const state = useEncounterList();
  const titleId = useId();

  return (
    <section className="card stack" aria-labelledby={titleId}>
      <div className="card__header">
        <h2 id={titleId} className="card__title">
          Rencontres préparées
        </h2>
        <a className="button button--primary" href={state.newPath}>
          <Plus className="button__icon" aria-hidden="true" />
          Créer une rencontre
        </a>
      </div>
      {state.isLoading ? <p className="note">Chargement des rencontres…</p> : null}
      {state.error === null ? null : (
        <div className="stack">
          <p role="alert">{state.error}</p>
          <Button variant="secondary" onClick={state.retry}>
            Réessayer
          </Button>
        </div>
      )}
      {!state.isLoading && state.error === null && state.items.length === 0 ? (
        <p className="empty-state">Aucune rencontre pour le moment.</p>
      ) : null}
      {state.items.length === 0 ? null : (
        <ul className="row-list" aria-labelledby={titleId}>
          {state.items.map((item) => (
            <li key={item.id} className="row row--interactive">
              <Swords className={styles.rowIcon} aria-hidden="true" />
              <span className="row__main">
                <a className={`row__title ${styles.rowLink}`} href={item.path}>
                  {item.name}
                </a>
                <span className="row__meta">{item.details}</span>
              </span>
              <ChevronRight className={styles.rowIcon} aria-hidden="true" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
