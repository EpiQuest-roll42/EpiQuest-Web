import { useEffect, useId, useRef } from 'react';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { useJoinCampaign } from '../viewModels/useJoinCampaign';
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

  useEffect(() => {
    if (focusRequest === null) {
      return;
    }
    const targets = { invitationCode: codeRef, form: formErrorRef };
    targets[focusRequest.target].current?.focus();
  }, [focusRequest]);

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title} tabIndex={-1}>
          Rejoindre une campagne
        </h1>
        <p className={styles.intro}>
          {isPreviewStep
            ? 'Vérifie la campagne avant de la rejoindre. Tu y entreras comme joueur.'
            : 'Entre le code ou ouvre le lien envoyé par ton MJ. Tu y entres comme joueur.'}
        </p>
        <p className="visually-hidden" role="status">
          {statusMessage}
        </p>

        {formError !== null && (
          <p ref={formErrorRef} className={styles.alert} role="alert" tabIndex={-1}>
            {formError}
          </p>
        )}

        {preview === null ? (
          <form
            className={styles.form}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              check();
            }}
          >
            <TextField
              ref={codeRef}
              label="Code d\'invitation"
              name="invitationCode"
              required
              value={invitationCode}
              onChange={setInvitationCode}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              help="Format : 7KQ2M-9XMAT"
              error={invitationCodeError}
            />
            <Button type="submit" className={styles.action} isLoading={isChecking}>
              Vérifier
            </Button>
          </form>
        ) : (
          <section className={styles.preview} aria-labelledby={previewTitleId}>
            <h2
              ref={previewTitleRef}
              id={previewTitleId}
              className={styles.previewTitle}
              tabIndex={-1}
            >
              {preview.campaignName}
            </h2>
            <dl className={styles.details}>
              <div className={styles.detail}>
                <dt className={styles.term}>MJ</dt>
                <dd className={styles.value}>{preview.gm.username}</dd>
              </div>
              <div className={styles.detail}>
                <dt className={styles.term}>Joueurs</dt>
                <dd className={styles.value}>{playerCountLabel(preview.playerCount)}</dd>
              </div>
            </dl>
            <p className={styles.note}>
              Tu pourras choisir ton personnage une fois dans la campagne.
            </p>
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
