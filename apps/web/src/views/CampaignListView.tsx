import { useEffect, useId, useRef } from 'react';
import { CalendarClock, Crown, KeyRound, Plus, UserRound, Users } from 'lucide-react';
import { Button } from '../components/Button';
import { Form } from '../components/Form';
import { useRequestedFocus } from '../components/useRequestedFocus';
import {
  CREATE_CAMPAIGN_PATH,
  campaignPath,
  campaignPlayersPath,
  campaignPreparationPath,
  chooseCharacterPath,
  campaignSessionPath,
  characterSheetPath,
  leaveCampaignPath,
} from '../viewModels/campaignPaths';
import { useCampaignList, type CampaignRoleFilter } from '../viewModels/useCampaignList';
import { useInvitationCodeForm } from '../viewModels/useInvitationCodeForm';
import { InvitationCodeField } from './fields';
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

  useRequestedFocus(focusRequest, { invitationCode: codeRef, form: codeRef });

  function handleLoadMore() {
    countBeforeLoadMore.current = campaigns.length;
    loadMore();
  }

  return (
    <div className={`page ${styles.page}`}>
      <div className={styles.main}>
        <div className="page-header">
          <div className="page-header__text">
            <h1 ref={headingRef} className="page-header__title" tabIndex={-1}>
              Mes campagnes
            </h1>
            <p className="page-header__description">
              Un même compte peut être MJ d'une campagne et joueur dans une autre : le rôle dépend
              de la campagne.
            </p>
          </div>
        </div>
        <p className="visually-hidden" role="status">
          {statusMessage}
        </p>

        <div className={`segmented ${styles.filters}`} role="group" aria-label="Filtrer par rôle">
          {ROLE_FILTERS.map((filter) => (
            <Button
              key={filter.value}
              variant="ghost"
              pressed={roleFilter === filter.value}
              onClick={() => setRoleFilter(filter.value)}
            >
              {filter.label}
            </Button>
          ))}
        </div>

        {error !== null ? (
          <div className={`error-alert ${styles.alert}`}>
            <p className={styles.alertMessage} role="alert">
              {error}
            </p>
            <Button variant="secondary" isLoading={isRefreshing} onClick={() => void refresh()}>
              {isRefreshing ? 'Nouvelle tentative…' : 'Réessayer'}
            </Button>
          </div>
        ) : null}

        {showCampaigns && campaigns.length === 0 ? (
          <div className={`empty-state ${styles.empty}`}>
            <p className={styles.emptyText}>{EMPTY_MESSAGES[roleFilter]}</p>
            <a href="/rejoindre">Rejoindre une campagne</a>
          </div>
        ) : null}

        {showCampaigns && campaigns.length > 0 ? (
          <ul ref={listRef} className={styles.list} aria-label="Liste des campagnes">
            {campaigns.map((campaign) => (
              <li key={campaign.id}>
                <article
                  className={`card ${styles.card} ${campaign.myRole === 'gm' ? '' : styles.cardPlayer}`}
                >
                  <div className={styles.cardBody}>
                    {campaign.myRole === 'gm' ? (
                      <span className="badge badge--accent">
                        <Crown aria-hidden="true" />
                        <span className="visually-hidden">Ton rôle : </span>MJ
                      </span>
                    ) : (
                      <span className="badge badge--ally">
                        <UserRound aria-hidden="true" />
                        <span className="visually-hidden">Ton rôle : </span>Joueur
                      </span>
                    )}
                    <h2 className={styles.cardTitle}>
                      <a className={styles.cardTitleLink} href={campaignPath(campaign.id)}>
                        {campaign.name}
                      </a>
                    </h2>
                    <p className={styles.meta}>
                      <Users className={styles.metaIcon} aria-hidden="true" />
                      MJ : {campaign.gm.username} · {playerCountLabel(campaign.playerCount)}
                    </p>
                    {campaign.myCharacter ? (
                      <p className={styles.meta}>
                        <UserRound className={styles.metaIcon} aria-hidden="true" />
                        <span className={styles.metaText}>
                          Personnage : {campaign.myCharacter.name}
                        </span>
                      </p>
                    ) : null}
                    <p className={styles.meta}>
                      <CalendarClock className={styles.metaIcon} aria-hidden="true" />
                      <span>
                        Mis à jour le{' '}
                        <time dateTime={campaign.updatedAt}>
                          {updatedAtFormat.format(new Date(campaign.updatedAt))}
                        </time>
                      </span>
                    </p>
                  </div>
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
                      <div className={styles.cardFooter}>
                        <a className={styles.cardLink} href={campaignPlayersPath(campaign.id)}>
                          Inviter des joueurs{' '}
                          <span className="visually-hidden">({campaign.name})</span>
                        </a>
                      </div>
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
                          className={`button ${campaign.myCharacter ? 'button--secondary' : 'button--primary'}`}
                          href={campaignSessionPath(campaign.id)}
                        >
                          Rejoindre la partie{' '}
                          <span className="visually-hidden">({campaign.name})</span>
                        </a>
                      </div>
                      <div className={styles.cardFooter}>
                        <a className={styles.cardLink} href={chooseCharacterPath(campaign.id)}>
                          {campaign.myCharacter
                            ? 'Changer de personnage'
                            : 'Choisir mon personnage'}{' '}
                          <span className="visually-hidden">({campaign.name})</span>
                        </a>
                        <a
                          className={`${styles.cardLink} ${styles.cardLinkMuted}`}
                          href={leaveCampaignPath(campaign.id)}
                        >
                          Quitter la campagne…{' '}
                          <span className="visually-hidden">({campaign.name})</span>
                        </a>
                      </div>
                    </>
                  )}
                </article>
              </li>
            ))}
          </ul>
        ) : null}

        {showCampaigns && loadMoreError !== null ? (
          <p className={`error-alert ${styles.loadMoreAlert}`} role="alert">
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
        <section className={`card ${styles.panel}`} aria-labelledby={joinTitleId}>
          <div className={styles.panelHeading}>
            <span className={styles.panelIcon} aria-hidden="true">
              <KeyRound />
            </span>
            <h2 id={joinTitleId} className={styles.panelTitle}>
              Rejoindre une campagne
            </h2>
          </div>
          <p className="note">
            Entre le code ou ouvre le lien envoyé par ton MJ. Tu y entres comme joueur.
          </p>
          <Form className={`stack ${styles.panelForm}`} onSubmit={submit}>
            <InvitationCodeField
              ref={codeRef}
              value={invitationCode}
              onChange={setInvitationCode}
              error={invitationCodeError}
            />
            <Button type="submit" className={styles.panelButton}>
              Rejoindre
            </Button>
          </Form>
        </section>

        <section className={`card ${styles.panel}`} aria-labelledby={createTitleId}>
          <div className={styles.panelHeading}>
            <span className={styles.panelIcon} aria-hidden="true">
              <Plus />
            </span>
            <h2 id={createTitleId} className={styles.panelTitle}>
              Passer MJ
            </h2>
          </div>
          <p className="note">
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
