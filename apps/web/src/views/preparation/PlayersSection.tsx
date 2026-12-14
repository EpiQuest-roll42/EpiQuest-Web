import { Copy, Crown, Link2, UserMinus } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { FormDialog } from '../../components/FormDialog';
import { useCampaignPlayers, type CampaignMemberView } from '../../viewModels/useCampaignPlayers';
import styles from '../CampaignPages.module.css';

export function PlayersSection() {
  const state = useCampaignPlayers();
  const invitationTitleId = useId();
  const membersTitleId = useId();
  const [removing, setRemoving] = useState<CampaignMemberView | null>(null);

  if (state.isLoading) {
    return (
      <section className="card">
        <p className="note">Chargement des joueurs…</p>
      </section>
    );
  }
  if (state.error !== null) {
    return (
      <section className="card stack">
        <p role="alert">{state.error}</p>
        <Button variant="secondary" onClick={state.retry}>
          Réessayer
        </Button>
      </section>
    );
  }

  return (
    <>
      <section className="card stack" aria-labelledby={invitationTitleId}>
        <h2 id={invitationTitleId} className="card__title">
          Code d’invitation
        </h2>
        <div className={styles.ticket}>
          <p className={styles.code}>{state.code}</p>
          <p className={`note ${styles.url}`}>{state.url}</p>
        </div>
        <div className={styles.actions}>
          <Button variant="secondary" icon={Copy} onClick={() => void state.copy('code')}>
            Copier le code
          </Button>
          <Button variant="secondary" icon={Link2} onClick={() => void state.copy('url')}>
            Copier le lien
          </Button>
        </div>
        {state.copyMessage === null ? null : <p className="note">{state.copyMessage}</p>}
      </section>

      <section className="card stack" aria-labelledby={membersTitleId}>
        <h2 id={membersTitleId} className="card__title">
          Membres
        </h2>
        {state.players.length === 0 ? (
          <p className="empty-state">
            Aucun joueur pour l’instant. Partagez le code d’invitation pour qu’ils rejoignent la
            campagne.
          </p>
        ) : null}
        <ul className="row-list">
          {state.members.map((member) => (
            <li key={member.userId} className="row">
              <Avatar
                name={member.username}
                size="small"
                tone={member.role === 'player' ? 'ally' : 'accent'}
              />
              <span className="row__main">
                <span className="row__title">{member.username}</span>
                <span className="row__meta">{member.character}</span>
              </span>
              {member.role === 'player' ? (
                <Button
                  variant="ghost"
                  icon={UserMinus}
                  className={styles.dangerText}
                  onClick={() => setRemoving(member)}
                >
                  Retirer <span className="visually-hidden">{member.username}</span>
                </Button>
              ) : (
                <span className="badge badge--accent">
                  <Crown aria-hidden="true" />
                  MJ
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      {removing === null ? null : (
        <ConfirmDialog
          title={`Retirer ${removing.username} de la campagne ?`}
          text="Le joueur est déconnecté de la partie immédiatement. Il lui faudra le code d’invitation pour revenir."
          submitLabel="Retirer le joueur"
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            const message = await state.remove(removing.userId);
            if (message === null) {
              setRemoving(null);
            }
            return message;
          }}
        />
      )}
    </>
  );
}

export function ConfirmDialog({
  title,
  text,
  submitLabel,
  onClose,
  onConfirm,
}: {
  title: string;
  text: string;
  submitLabel: string;
  onClose: () => void;
  onConfirm: () => Promise<string | null>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const focusRef = useRef<HTMLParagraphElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  return (
    <FormDialog
      title={title}
      onClose={onClose}
      initialFocus={focusRef}
      formError={error}
      formErrorRef={errorRef}
      submitLabel={submitLabel}
      submitVariant="danger"
      isPending={isPending}
      onSubmit={() => {
        setIsPending(true);
        void onConfirm().then((message) => {
          setIsPending(false);
          setError(message);
          if (message !== null) {
            errorRef.current?.focus();
          }
        });
      }}
    >
      <p ref={focusRef} tabIndex={-1}>
        {text}
      </p>
    </FormDialog>
  );
}
