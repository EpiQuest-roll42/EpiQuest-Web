import { Crown, LogOut, TriangleAlert } from 'lucide-react';
import { Button } from '../components/Button';
import { useLeaveCampaign } from '../viewModels/useLeaveCampaign';
import styles from './CampaignPages.module.css';
import { PageHeader } from './PageHeader';

export function LeaveCampaignView() {
  const state = useLeaveCampaign();

  if (state.isLoading || state.loadError !== null) {
    return (
      <div className={`page page--narrow ${styles.page}`}>
        <PageHeader icon={LogOut} title="Quitter une campagne" />
        <div className={`card ${styles.card}`}>
          {state.loadError === null ? (
            <p className="note">Chargement…</p>
          ) : (
            <p role="alert">{state.loadError}</p>
          )}
          <a className="link-quiet" href={state.cancelPath}>
            Retour à mes campagnes
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className={`page page--narrow ${styles.page}`}>
      <PageHeader icon={LogOut} eyebrow={state.campaignName} title="Quitter cette campagne ?" />
      <div className={`card ${styles.card}`}>
        {state.isGameMaster ? (
          <>
            <div className="callout">
              <Crown aria-hidden="true" />
              <div>
                <p>
                  Vous êtes le MJ de cette campagne : vous ne pouvez pas la quitter. Pour l’arrêter,
                  supprimez-la depuis ses réglages.
                </p>
              </div>
            </div>
            <div className="form-actions">
              <a className="button button--primary" href={state.settingsPath}>
                Ouvrir les réglages
              </a>
              <a className="button button--ghost" href={state.cancelPath}>
                Annuler
              </a>
            </div>
          </>
        ) : (
          <>
            <div className="callout callout--danger">
              <TriangleAlert aria-hidden="true" />
              <div>
                <p>
                  La campagne disparaîtra de votre liste. Pour y revenir, il vous faudra le code
                  d’invitation.
                </p>
                <p>Votre personnage reste à vous.</p>
              </div>
            </div>
            {state.error === null ? null : <p role="alert">{state.error}</p>}
            <div className="form-actions">
              <Button variant="danger" isLoading={state.isLeaving} onClick={state.leave}>
                Quitter la campagne
              </Button>
              <a className="button button--ghost" href={state.cancelPath}>
                Annuler
              </a>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
