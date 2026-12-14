import { CircleDot, Play, Square, Swords } from 'lucide-react';
import { Button } from '../../components/Button';
import { usePreparationSession } from '../../viewModels/usePreparationSession';
import styles from '../CampaignPreparationView.module.css';

export function SessionControls() {
  const state = usePreparationSession();

  return (
    <div className={styles.headerActions}>
      {state.openSessionLabel === null ? null : (
        <p className={`badge badge--success ${styles.sessionLabel}`}>
          <CircleDot aria-hidden="true" />
          {state.openSessionLabel}
        </p>
      )}
      {state.isLoading ? null : (
        <Button
          variant="secondary"
          icon={state.openSessionLabel === null ? Play : Square}
          isLoading={state.isPending}
          onClick={state.toggleSession}
        >
          {state.openSessionLabel === null ? 'Ouvrir une séance' : 'Clore la séance'}
        </Button>
      )}
      <a className="button button--primary" href={state.tablePath}>
        <Swords className="button__icon" aria-hidden="true" />
        Ouvrir la Vue MJ
      </a>
      {state.error === null ? null : <p role="alert">{state.error}</p>}
    </div>
  );
}
