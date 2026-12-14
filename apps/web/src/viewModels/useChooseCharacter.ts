import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import { CAMPAIGN_LIST_PATH, NEW_CHARACTER_PATH } from './campaignPaths';
import {
  ACTION_FAILED_MESSAGE,
  campaignErrorMessage,
  characterDetails,
  errorCode,
} from './campaignMembership';
import { noticeState } from './navigationNotice';
import { tableKeys } from './tableQueries';
import { campaignListQueryKey } from './useCampaignList';
import { myCharactersQueryKey } from './useProfile';

export const CHARACTER_CHOICE_REQUIRED = 'Choisissez un personnage.';
export const CHARACTER_TAKEN_MESSAGE =
  'Ce personnage joue déjà dans une autre campagne. Choisissez-en un autre.';
export const GM_HAS_NO_CHARACTER_MESSAGE =
  "Le MJ n'a pas de personnage dans sa campagne : cet écran est réservé aux joueurs.";

export interface CharacterOption {
  id: string;
  name: string;
  details: string;
  isCurrent: boolean;
}

export interface ChooseCharacterState {
  isLoading: boolean;
  loadError: string | null;
  campaignName: string;
  isGameMaster: boolean;
  options: CharacterOption[];
  selectedId: string;
  select: (id: string) => void;
  choiceError: string | null;
  focusRequest: { target: 'choice' | 'form' } | null;
  confirm: () => void;
  isSaving: boolean;
  error: string | null;
  newCharacterPath: string;
  cancelPath: string;
}

export function useChooseCharacter(): ChooseCharacterState {
  const { campaignId = '' } = useParams();
  const { campaigns, characters } = useRepositories();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [focusRequest, setFocusRequest] = useState<ChooseCharacterState['focusRequest']>(null);

  const campaignQuery = useQuery({
    queryKey: tableKeys.campaign(campaignId),
    queryFn: () => campaigns.get(campaignId),
  });
  const campaign = campaignQuery.data;
  const isPlayer = campaign?.viewerRole === 'player';
  const charactersQuery = useQuery({
    queryKey: [...myCharactersQueryKey, 'active'],
    queryFn: () => characters.list({ status: 'active', limit: 100 }),
    enabled: isPlayer,
  });
  const currentId = campaign?.viewerRole === 'player' ? (campaign.myCharacter?.id ?? null) : null;
  const options: CharacterOption[] = (charactersQuery.data?.items ?? [])
    .filter(({ campaign: owner }) => owner === null || owner.id === campaignId)
    .map((character) => ({
      id: character.id,
      name: character.name,
      details: characterDetails(character),
      isCurrent: character.id === currentId,
    }));
  const selectedId = chosenId ?? currentId ?? '';
  const campaignName = campaign?.name ?? 'Campagne';

  const mutation = useMutation({
    mutationFn: (characterId: string) => campaigns.setMyCharacter(campaignId, { characterId }),
    onSuccess: (member) => {
      void queryClient.invalidateQueries({ queryKey: tableKeys.campaign(campaignId) });
      void queryClient.invalidateQueries({ queryKey: campaignListQueryKey });
      void queryClient.invalidateQueries({ queryKey: myCharactersQueryKey });
      void navigate(CAMPAIGN_LIST_PATH, {
        state: noticeState(
          `${member.character?.name ?? 'Votre personnage'} joue maintenant dans « ${campaignName} ».`,
        ),
      });
    },
    onError: () => setFocusRequest({ target: 'form' }),
  });

  return {
    isLoading: campaignQuery.isPending || (isPlayer && charactersQuery.isPending),
    loadError: campaignQuery.isError
      ? campaignErrorMessage(campaignQuery.error)
      : charactersQuery.isError
        ? ACTION_FAILED_MESSAGE
        : null,
    campaignName,
    isGameMaster: campaign?.viewerRole === 'gm',
    options,
    selectedId,
    select: setChosenId,
    choiceError: checked && selectedId === '' ? CHARACTER_CHOICE_REQUIRED : null,
    focusRequest,
    confirm: () => {
      setChecked(true);
      if (selectedId === '') {
        setFocusRequest({ target: 'choice' });
        return;
      }
      if (!mutation.isPending) {
        mutation.mutate(selectedId);
      }
    },
    isSaving: mutation.isPending,
    error: mutation.isError
      ? errorCode(mutation.error) === 'character_already_in_campaign'
        ? CHARACTER_TAKEN_MESSAGE
        : ACTION_FAILED_MESSAGE
      : null,
    newCharacterPath: NEW_CHARACTER_PATH,
    cancelPath: CAMPAIGN_LIST_PATH,
  };
}
