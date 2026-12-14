import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteAnnouncement } from '../app/routeStatusHooks';
import { ACTION_FAILED_MESSAGE, characterLine } from './campaignMembership';
import { tableKeys } from './tableQueries';
import { campaignListQueryKey } from './useCampaignList';

export const MEMBERS_LOAD_ERROR_MESSAGE = 'Impossible de charger les membres. Réessayez.';
export const COPY_FAILED_MESSAGE =
  'Copie impossible depuis ce navigateur : sélectionnez le texte et copiez-le.';

export interface CampaignMemberView {
  userId: string;
  username: string;
  role: 'gm' | 'player';
  character: string;
}

export interface CampaignPlayersState {
  isLoading: boolean;
  error: string | null;
  retry: () => void;
  code: string | null;
  url: string | null;
  copy: (what: 'code' | 'url') => Promise<void>;
  copyMessage: string | null;
  members: CampaignMemberView[];
  players: CampaignMemberView[];
  remove: (userId: string) => Promise<string | null>;
}

export function useCampaignPlayers(): CampaignPlayersState {
  const { campaignId = '' } = useParams();
  const { campaigns } = useRepositories();
  const queryClient = useQueryClient();
  const announce = useRouteAnnouncement();

  const invitationQuery = useQuery({
    queryKey: tableKeys.invitation(campaignId),
    queryFn: () => campaigns.getInvitation(campaignId),
  });
  const membersQuery = useQuery({
    queryKey: tableKeys.members(campaignId),
    queryFn: () => campaigns.listMembers(campaignId, { limit: 100 }),
  });

  const copyMutation = useMutation({
    mutationFn: async (text: string) => {
      await navigator.clipboard.writeText(text);
    },
  });

  const removeMutation = useMutation({
    mutationFn: (userId: string) => campaigns.removeMember(campaignId, userId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: tableKeys.members(campaignId) });
      void queryClient.invalidateQueries({ queryKey: tableKeys.campaign(campaignId) });
      void queryClient.invalidateQueries({ queryKey: campaignListQueryKey });
    },
  });

  const members: CampaignMemberView[] = (membersQuery.data?.items ?? []).map((member) => ({
    userId: member.user.id,
    username: member.user.username,
    role: member.role,
    character: member.role === 'gm' ? 'Maître du jeu' : characterLine(member.character),
  }));
  const invitation = invitationQuery.data ?? null;

  return {
    isLoading: invitationQuery.isPending || membersQuery.isPending,
    error: invitationQuery.isError || membersQuery.isError ? MEMBERS_LOAD_ERROR_MESSAGE : null,
    retry: () => {
      void invitationQuery.refetch();
      void membersQuery.refetch();
    },
    code: invitation?.code ?? null,
    url: invitation?.url ?? null,
    copy: async (what) => {
      const text = what === 'code' ? invitation?.code : invitation?.url;
      if (text === undefined) {
        return;
      }
      try {
        await copyMutation.mutateAsync(text);
        announce(what === 'code' ? 'Code copié.' : 'Lien copié.');
      } catch {
        announce(COPY_FAILED_MESSAGE);
      }
    },
    copyMessage: copyMutation.isError
      ? COPY_FAILED_MESSAGE
      : copyMutation.isSuccess
        ? copyMutation.variables === invitation?.code
          ? 'Code copié.'
          : 'Lien copié.'
        : null,
    members,
    players: members.filter(({ role }) => role === 'player'),
    remove: async (userId) => {
      const username = members.find((member) => member.userId === userId)?.username ?? '';
      try {
        await removeMutation.mutateAsync(userId);
        announce(`${username} a été retiré de la campagne.`);
        return null;
      } catch {
        return ACTION_FAILED_MESSAGE;
      }
    },
  };
}
