import { useEffect, useId, useRef } from 'react';
import { Crown, UserRound } from 'lucide-react';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import {
  CREATE_CAMPAIGN_PATH,
  campaignPath,
  campaignPreparationPath,
  campaignSessionPath,
  characterSheetPath,
  leaveCampaignPath,
  transferGameMasterPath,
} from '../viewModels/campaignPaths';
import { useCampaignList, type CampaignRoleFilter } from '../viewModels/useCampaignList';
import { useInvitationCodeForm } from '../viewModels/useInvitationCodeForm';
import styles from './CampaignListView.module.css';

const ROLE_FILTERS: readonly { value: CampaignRoleFilter; label: string }[] = [
  { value: 'all', label: 'Toutes' },
  { value: 'gm', label: 'Je suis MJ' },
  { value: 'player', label: 'Je joue' },
];

const EMPTY_MESSAGES: Record<CampaignRoleFilter, string> = {
  all: 'Aucune campagne pour le moment.',
  gm: 'Aucune campagne où tu es MJ.',
  player: 'Aucune campagne où tu joues.',
};

const updatedAtFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' });

function playerCountLabel(playerCount: number): string {
  return `${playerCount} ${playerCount > 1 ? 'joueurs' : 'joueur'}`;
}

function loadedCountLabel(count: number): string {
  if (count === 0) {
    return 'Aucune campagne chargée';
  }
  return `${count} ${count === 1 ? 'campagne chargée' : 'campagnes chargées'}`;
}

export function CampaignListView() {
  const {
    campaigns,
    roleFilter,
    setRoleFilter,
    isLoading,
    isRefreshing,
    error,
    refresh,
    hasMore,
    isLoadingMore,
    loadMoreError,
    loadMore,
  } = useCampaignList();
  const { invitationCode, setInvitationCode, invitationCodeError, focusRequest, submit } =
    useInvitationCodeForm();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const retryWasActive = useRef(false);
  const countBeforeLoadMore = useRef<number | null>(null);
  const joinTitleId = useId();
  const createTitleId = useId();
  const statusMessage = isLoading
    ? 'Chargement des campagnes…'
    : error === null
      ? loadedCountLabel(campaigns.length)
      : '';
  const showCampaigns = !isLoading && error === null;

  useEffect(() => {
    if (isRefreshing) {
      retryWasActive.current = true;
      return;
    }

    if (retryWasActive.current) {
      retryWasActive.current = false;
      if (error === null) {
        headingRef.current?.focus();
      }
    }
  }, [error, isRefreshing]);

  useEffect(() => {
    const previousCount = countBeforeLoadMore.current;
    if (previousCount === null || isLoadingMore) {
      return;
    }
    countBeforeLoadMore.current = null;
    if (campaigns.length > previousCount) {
      listRef.current?.querySelectorAll<HTMLAnchorElement>('h2 a')[previousCount]?.focus();
    }
  }, [campaigns.length, isLoadingMore]);

  useEffect(() => {
    if (focusRequest !== null) {
      codeRef.current?.focus();
    }
  }, [focusRequest]);

  function handleLoadMore() {
    countBeforeLoadMore.current = campaigns.length;
    loadMore();
  }

  return (
    <div className={styles.page}>
      <div>
        <h1 ref={headingRef} className={styles.title} tabIndex={-1}>
          Mes campagnes
        </h1>
        <p className={styles.intro}>
          Un même compte peut être MJ d\'une campagne et joueur dans une autre : le rôle dépend de
          la campagne.
        </p>
        <p className="visually-hidden" role="status">
          {statusMessage}
        </p>

        <div className={styles.filters} role="group" aria-label="Filtrer par rôle">
          {ROLE_FILTERS.map((filter) => (
            <Button
              key={filter.value}
              variant="secondary"
              pressed={roleFilter === filter.value}
              onClick={() => setRoleFilter(filter.value)}
            >
              {filter.label}
            </Button>
          ))}
        </div>

        {error !== null ? (
          <div className={styles.alert}>
            <p className={styles.alertMessage} role="alert">
              {error}
            </p>
            <Button variant="secondary" isLoading={isRefreshing} onClick={() => void refresh()}>
              {isRefreshing ? 'Nouvelle tentative…' : 'Réessayer'}
            </Button>
          </div>
        ) : null}

        {showCampaigns && campaigns.length === 0 ? (
          <div className={styles.empty}>
            <p className={styles.emptyText}>{EMPTY_MESSAGES[roleFilter]}</p>
            <a href="/rejoindre">Rejoindre une campagne</a>
          </div>
        ) : null}

        {showCampaigns && campaigns.length > 0 ? (
          <ul ref={listRef} className={styles.list} aria-label="Liste des campagnes">
            {campaigns.map((campaign) => (
              <li key={campaign.id}>
                <article className={styles.card}>
                  <div className={styles.cardHeader}>
                    <h2 className={styles.cardTitle}>
                      <a className={styles.cardTitleLink} href={campaignPath(campaign.id)}>
                        {campaign.name}
                      </a>
                    </h2>
                    {campaign.myRole === 'gm' ? (
                      <span className={styles.badge}>
                        <Crown className={styles.badgeIcon} aria-hidden="true" />
                        <span className="visually-hidden">Ton rôle : </span>MJ
                      </span>
                    ) : (
                      <span className={`${styles.badge} ${styles.badgePlayer}`}>
                        <UserRound className={styles.badgeIcon} aria-hidden="true" />
                        <span className="visually-hidden">Ton rôle : </span>Joueur
                        {campaign.myCharacter ? ` · ${campaign.myCharacter.name}` : null}
                      </span>
                    )}
                  </div>
                  <p className={styles.meta}>
                    MJ : {campaign.gm.username} · {playerCountLabel(campaign.playerCount)}
                  </p>
                  <p className={styles.detail}>
                    Mis à jour le{' '}
                    <time dateTime={campaign.updatedAt}>
                      {updatedAtFormat.format(new Date(campaign.updatedAt))}
                    </time>
                  </p>
                  {campaign.myRole === 'gm' ? (
                    <>
                      <div className={styles.cardActions}>
                        <a className="button button--primary" href={campaignPath(campaign.id)}>
                          Ouvrir la vue MJ{' '}
                          <span className="visually-hidden">({campaign.name})</span>
                        </a>
                        <a
                          className="button button--secondary"
                          href={campaignPreparationPath(campaign.id)}
                        >
                          Préparer <span className="visually-hidden">({campaign.name})</span>
                        </a>
                      </div>
                      <a className={styles.cardLink} href={transferGameMasterPath(campaign.id)}>
                        Transférer le rôle de MJ…{' '}
                        <span className="visually-hidden">({campaign.name})</span>
                      </a>
                    </>
                  ) : (
                    <>
                      <div className={styles.cardActions}>
                        {campaign.myCharacter ? (
                          <a
                            className="button button--primary"
                            href={characterSheetPath(campaign.myCharacter.id)}
                          >
                            Ouvrir ma fiche{' '}
                            <span className="visually-hidden">({campaign.name})</span>
                          </a>
                        ) : null}
                        <a
                          className="button button--secondary"
                          href={campaignSessionPath(campaign.id)}
                        >
                          Rejoindre la partie{' '}
                          <span className="visually-hidden">({campaign.name})</span>
                        </a>
                      </div>
                      <a
                        className={`${styles.cardLink} ${styles.cardLinkMuted}`}
                        href={leaveCampaignPath(campaign.id)}
                      >
                        Quitter la campagne…{' '}
                        <span className="visually-hidden">({campaign.name})</span>
                      </a>
                    </>
                  )}
                </article>
              </li>
            ))}
          </ul>
        ) : null}

        {showCampaigns && loadMoreError !== null ? (
          <p className={styles.alert} role="alert">
            {loadMoreError}
          </p>
        ) : null}

        {showCampaigns && hasMore ? (
          <Button
            variant="secondary"
            className={styles.loadMore}
            isLoading={isLoadingMore}
            onClick={handleLoadMore}
          >
            Charger plus
          </Button>
        ) : null}
      </div>

      <aside className={styles.aside}>
        <section className={styles.panel} aria-labelledby={joinTitleId}>
          <h2 id={joinTitleId} className={styles.panelTitle}>
            Rejoindre une campagne
          </h2>
          <p className={styles.panelText}>
            Entre le code ou ouvre le lien envoyé par ton MJ. Tu y entres comme joueur.
          </p>
          <form
            className={styles.panelForm}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              submit();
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
              error={invitationCodeError}
            />
            <Button type="submit" className={styles.panelButton}>
              Rejoindre
            </Button>
          </form>
        </section>

        <section className={styles.panel} aria-labelledby={createTitleId}>
          <h2 id={createTitleId} className={styles.panelTitle}>
            Passer MJ
          </h2>
          <p className={styles.panelText}>
            Crée ta propre campagne : tu en deviens le MJ, sans perdre tes personnages joueurs
            ailleurs.
          </p>
          <a
            className={`button button--primary ${styles.panelButton} ${styles.panelLink}`}
            href={CREATE_CAMPAIGN_PATH}
          >
            Créer une campagne
          </a>
        </section>
      </aside>
    </div>
  );
}
