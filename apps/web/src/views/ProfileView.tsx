import { useId } from 'react';
import { ChevronRight, Pencil, Plus, UsersRound } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { NEW_CHARACTER_PATH } from '../viewModels/campaignPaths';
import { useProfile } from '../viewModels/useProfile';
import styles from './ProfileView.module.css';

const memberSinceFormat = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });

export function ProfileView() {
  const {
    user,
    characters,
    isLoadingCharacters,
    charactersError,
    retryCharacters,
    hasMoreCharacters,
    isLoadingMoreCharacters,
    loadMoreError,
    loadMoreCharacters,
  } = useProfile();
  const charactersTitleId = useId();
  const showCharacters = !isLoadingCharacters && charactersError === null;

  return (
    <div className={`page page--narrow ${styles.page}`}>
      <div className={`card ${styles.hero}`}>
        <div className={styles.banner} aria-hidden="true" />
        <div className={styles.heroBody}>
          {user === null ? null : (
            <Avatar name={user.username} size="large" className={styles.heroAvatar} />
          )}
          <div className={styles.identity}>
            <h1 className={styles.name} tabIndex={-1}>
              {user === null ? (
                'Profil'
              ) : (
                <>
                  <span className="visually-hidden">Profil de</span> {user.username}
                </>
              )}
            </h1>
            {user === null ? null : (
              <p className={styles.meta}>
                Membre depuis{' '}
                <time dateTime={user.createdAt}>
                  {memberSinceFormat.format(new Date(user.createdAt))}
                </time>
              </p>
            )}
          </div>
          <a className={`button button--secondary ${styles.edit}`} href="/parametres">
            <Pencil className="button__icon" aria-hidden="true" />
            Modifier le profil
          </a>
        </div>
      </div>

      <section className={`card ${styles.section}`} aria-labelledby={charactersTitleId}>
        <div className="card__header">
          <h2 id={charactersTitleId} className="card__title">
            Mes personnages
          </h2>
          <a className="button button--primary" href={NEW_CHARACTER_PATH}>
            <Plus className="button__icon" aria-hidden="true" />
            Créer un personnage
          </a>
        </div>

        {isLoadingCharacters ? <p className="note">Chargement de vos personnages…</p> : null}

        {charactersError === null ? null : (
          <div className={`error-alert ${styles.alert}`}>
            <p role="alert">{charactersError}</p>
            <Button variant="secondary" onClick={retryCharacters}>
              Réessayer
            </Button>
          </div>
        )}

        {showCharacters && characters.length === 0 ? (
          <div className="empty-state">
            <UsersRound aria-hidden="true" />
            <p>Vous n'avez pas encore de personnage.</p>
          </div>
        ) : null}

        {showCharacters && characters.length > 0 ? (
          <ul className="row-list">
            {characters.map((character) => (
              <li key={character.id} className="row row--interactive">
                <Avatar name={character.name} tone="ally" />
                <div className="row__main">
                  <h3 className={`row__title ${styles.characterName}`}>{character.name}</h3>
                  <p className="row__meta">
                    {character.summary} · {character.campaign}
                  </p>
                </div>
                <div className="row__aside">
                  {character.isDraft ? <p className="badge badge--warning">Brouillon</p> : null}
                  <a className="button button--ghost" href={character.sheetPath}>
                    Fiche <span className="visually-hidden">de {character.name}</span>
                    <ChevronRight className="button__icon" aria-hidden="true" />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        ) : null}

        {showCharacters && loadMoreError !== null ? (
          <p className="error-alert" role="alert">
            {loadMoreError}
          </p>
        ) : null}

        {showCharacters && hasMoreCharacters ? (
          <Button
            variant="secondary"
            className={styles.loadMore}
            isLoading={isLoadingMoreCharacters}
            onClick={loadMoreCharacters}
          >
            Afficher plus de personnages
          </Button>
        ) : null}
      </section>
    </div>
  );
}
