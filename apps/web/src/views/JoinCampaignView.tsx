import { useEffect, useId, useRef } from 'react';
import { Button } from '../components/Button';
import { DetailList } from '../components/DetailList';
import { Form } from '../components/Form';
import { FormAlert } from '../components/FormAlert';
import { useRequestedFocus } from '../components/useRequestedFocus';
import { useJoinCampaign } from '../viewModels/useJoinCampaign';
import { InvitationCodeField } from './fields';
import styles from './JoinCampaignView.module.css';

function playerCountLabel(playerCount: number): string {
  if (playerCount === 0) {
    return "Aucun joueur pour l'instant";
  }
  return `${playerCount} ${playerCount > 1 ? 'joueurs' : 'joueur'}`;
}

export function JoinCampaignView() {
  const {
    invitationCode,
    setInvitationCode,
    invitationCodeError,
    formError,
    preview,
    isChecking,
    isJoining,
    focusRequest,
    statusMessage,
    check,
    join,
    cancel,
  } = useJoinCampaign();
  const codeRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLParagraphElement>(null);
  const previewTitleRef = useRef<HTMLHeadingElement>(null);
  const isPreviewStep = preview !== null;
  const focusedStep = useRef(isPreviewStep);
  const previewTitleId = useId();

  useEffect(() => {
    if (focusedStep.current === isPreviewStep) {
      return;
    }
    focusedStep.current = isPreviewStep;
    if (isPreviewStep) {
      previewTitleRef.current?.focus();
    } else {
      codeRef.current?.focus();
    }
  }, [isPreviewStep]);

  useRequestedFocus(focusRequest, { invitationCode: codeRef, form: formErrorRef });

  return (
    <div className={`page ${styles.page}`}>
      <div className="card stack">
        <h1 className={styles.title} tabIndex={-1}>
          Rejoindre une campagne
        </h1>
        <p className="note">
          {isPreviewStep
            ? 'Vérifie la campagne avant de la rejoindre. Tu y entreras comme joueur.'
            : 'Entre le code ou ouvre le lien envoyé par ton MJ. Tu y entres comme joueur.'}
        </p>
        <p className="visually-hidden" role="status">
          {statusMessage}
        </p>

        <FormAlert ref={formErrorRef} message={formError} />

        {preview === null ? (
          <Form className="stack" onSubmit={check}>
            <InvitationCodeField
              ref={codeRef}
              value={invitationCode}
              onChange={setInvitationCode}
              help="Format : 7KQ2M-9XMAT"
              error={invitationCodeError}
            />
            <Button type="submit" className={styles.action} isLoading={isChecking}>
              Vérifier
            </Button>
          </Form>
        ) : (
          <section className={`stack ${styles.preview}`} aria-labelledby={previewTitleId}>
            <h2
              ref={previewTitleRef}
              id={previewTitleId}
              className={styles.previewTitle}
              tabIndex={-1}
            >
              {preview.campaignName}
            </h2>
            <DetailList
              details={[
                { term: 'MJ', value: preview.gm.username },
                { term: 'Joueurs', value: playerCountLabel(preview.playerCount) },
              ]}
            />
            <p className="note">Tu pourras choisir ton personnage une fois dans la campagne.</p>
            <div className={styles.actions}>
              <Button className={styles.action} isLoading={isJoining} onClick={join}>
                Rejoindre
              </Button>
              <Button
                variant="secondary"
                className={styles.action}
                disabled={isJoining}
                onClick={cancel}
              >
                Annuler
              </Button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
