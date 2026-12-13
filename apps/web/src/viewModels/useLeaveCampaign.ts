import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import { CAMPAIGN_LIST_PATH, campaignPreparationPath } from './campaignPaths';
import { ACTION_FAILED_MESSAGE, campaignErrorMessage } from './campaignMembership';
import { noticeState } from './navigationNotice';
import { tableKeys } from './tableQueries';
import { campaignListQueryKey } from './useCampaignList';
import { myCharactersQueryKey } from './useProfile';

export interface LeaveCampaignState {
  isLoading: boolean;
  loadError: string | null;
  campaignName: string;
  isGameMaster: boolean;
  settingsPath: string;
  cancelPath: string;
  leave: () => void;
  isLeaving: boolean;
  error: string | null;
}

export function useLeaveCampaign(): LeaveCampaignState {
  const { campaignId = '' } = useParams();
  const { campaigns } = useRepositories();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const campaignQuery = useQuery({
    queryKey: tableKeys.campaign(campaignId),
    queryFn: () => campaigns.get(campaignId),
  });
  const campaignName = campaignQuery.data?.name ?? 'Campagne';

  const mutation = useMutation({
    mutationFn: () => campaigns.leave(campaignId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: tableKeys.campaign(campaignId) });
      queryClient.removeQueries({ queryKey: tableKeys.all(campaignId) });
      void queryClient.invalidateQueries({ queryKey: campaignListQueryKey });
      void queryClient.invalidateQueries({ queryKey: myCharactersQueryKey });
      void navigate(CAMPAIGN_LIST_PATH, {
        replace: true,
        state: noticeState(`Vous avez quitté « ${campaignName} ».`),
      });
    },
  });

  return {
    isLoading: campaignQuery.isPending,
    loadError: campaignQuery.isError ? campaignErrorMessage(campaignQuery.error) : null,
    campaignName,
    isGameMaster: campaignQuery.data?.viewerRole === 'gm',
    settingsPath: `${campaignPreparationPath(campaignId)}/reglages`,
    cancelPath: CAMPAIGN_LIST_PATH,
    leave: () => {
      if (!mutation.isPending) {
        mutation.mutate();
      }
    },
    isLeaving: mutation.isPending,
    error: mutation.isError ? ACTION_FAILED_MESSAGE : null,
  };
}
