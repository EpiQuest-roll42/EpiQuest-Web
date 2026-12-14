import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteAnnouncement } from '../app/routeStatusHooks';
import type { Encounter, EncounterCreatureInput } from '../models/api/schema';
import { encounterPath } from './campaignPaths';
import { tableKeys } from './tableQueries';
import { ENCOUNTER_COUNT_MAX, ENCOUNTER_NAME_MAX } from './useEncounterBuilder';

export const NEW_ENCOUNTER_CHOICE = '';
export const ADD_TO_ENCOUNTER_ERROR = 'La créature n’a pas pu être ajoutée. Réessayez.';
export const ADD_TO_ENCOUNTER_NAME_REQUIRED = 'Donnez un nom à la nouvelle rencontre.';
export const ADD_TO_ENCOUNTER_NAME_TOO_LONG = `Le nom fait ${ENCOUNTER_NAME_MAX} caractères au plus.`;
export const ADD_TO_ENCOUNTER_FULL = `Cette rencontre a déjà ${ENCOUNTER_COUNT_MAX} exemplaires de cette créature.`;

export interface AddToEncounterMonster {
  id: string;
  name: string;
}

export interface AddToEncounterState {
  isAvailable: boolean;
  campaignOptions: { value: string; label: string }[];
  campaignId: string;
  setCampaignId: (campaignId: string) => void;
  encounterOptions: { value: string; label: string }[];
  isLoadingEncounters: boolean;
  encounterId: string;
  setEncounterId: (encounterId: string) => void;
  isNewEncounter: boolean;
  newName: string;
  setNewName: (name: string) => void;
  nameError: string | null;
  isPending: boolean;
  lastAdded: { name: string; path: string } | null;
  reset: () => void;
  submit: () => Promise<string | null>;
}

function toInputs(encounter: Encounter): EncounterCreatureInput[] {
  return encounter.creatures.map((creature) => ({
    monsterId: creature.monster.id,
    count: creature.count,
    hidden: creature.hidden,
    ...(creature.displayName === null ? {} : { displayName: creature.displayName }),
  }));
}

export function useAddToEncounter(monster: AddToEncounterMonster | null): AddToEncounterState {
  const { campaigns, encounters } = useRepositories();
  const queryClient = useQueryClient();
  const announce = useRouteAnnouncement();
  const [chosenCampaignId, setChosenCampaignId] = useState<string | null>(null);
  const [encounterId, setEncounterId] = useState(NEW_ENCOUNTER_CHOICE);
  const [newName, setNewName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [lastAdded, setLastAdded] = useState<{ name: string; path: string } | null>(null);

  const campaignsQuery = useQuery({
    queryKey: ['campaigns', 'list', 'gm-for-encounters'],
    queryFn: () => campaigns.list({ role: 'gm', limit: 100 }),
  });
  const gmCampaigns = (campaignsQuery.data?.items ?? []).filter(({ myRole }) => myRole === 'gm');
  const campaignId = chosenCampaignId ?? gmCampaigns[0]?.id ?? '';

  const encountersQuery = useQuery({
    queryKey: tableKeys.encounters(campaignId),
    queryFn: () => encounters.list(campaignId),
    enabled: campaignId !== '' && monster !== null,
  });

  const mutation = useMutation({
    mutationFn: async (target: AddToEncounterMonster): Promise<Encounter> => {
      if (encounterId === NEW_ENCOUNTER_CHOICE) {
        return encounters.create(campaignId, {
          name: newName.trim(),
          creatures: [{ monsterId: target.id, count: 1, hidden: false }],
        });
      }
      const current = await encounters.get(encounterId);
      const creatures = toInputs(current);
      const existing = creatures.find((creature) => creature.monsterId === target.id);
      if (existing !== undefined && existing.count >= ENCOUNTER_COUNT_MAX) {
        throw new Error(ADD_TO_ENCOUNTER_FULL);
      }
      return encounters.update(encounterId, {
        creatures:
          existing === undefined
            ? [...creatures, { monsterId: target.id, count: 1, hidden: false }]
            : creatures.map((creature) =>
                creature.monsterId === target.id
                  ? { ...creature, count: creature.count + 1 }
                  : creature,
              ),
      });
    },
    onSuccess: (encounter) => {
      void queryClient.invalidateQueries({ queryKey: tableKeys.encounters(campaignId) });
      queryClient.setQueryData(tableKeys.encounter(campaignId, encounter.id), encounter);
    },
  });

  const isNewEncounter = encounterId === NEW_ENCOUNTER_CHOICE;

  return {
    isAvailable: gmCampaigns.length > 0,
    campaignOptions: gmCampaigns.map(({ id, name }) => ({ value: id, label: name })),
    campaignId,
    setCampaignId: (value) => {
      setChosenCampaignId(value);
      setEncounterId(NEW_ENCOUNTER_CHOICE);
    },
    encounterOptions: [
      { value: NEW_ENCOUNTER_CHOICE, label: 'Nouvelle rencontre' },
      ...(encountersQuery.data?.items ?? []).map(({ id, name }) => ({ value: id, label: name })),
    ],
    isLoadingEncounters: encountersQuery.isPending && encountersQuery.fetchStatus !== 'idle',
    encounterId,
    setEncounterId: (value) => {
      setEncounterId(value);
      setNameError(null);
    },
    isNewEncounter,
    newName,
    setNewName: (name) => {
      setNewName(name);
      setNameError(null);
    },
    nameError,
    isPending: mutation.isPending,
    lastAdded,
    reset: () => {
      setEncounterId(NEW_ENCOUNTER_CHOICE);
      setNewName('');
      setNameError(null);
      mutation.reset();
    },
    submit: async () => {
      if (monster === null || campaignId === '' || mutation.isPending) {
        return null;
      }
      if (isNewEncounter) {
        const name = newName.trim();
        const message =
          name === ''
            ? ADD_TO_ENCOUNTER_NAME_REQUIRED
            : [...name].length > ENCOUNTER_NAME_MAX
              ? ADD_TO_ENCOUNTER_NAME_TOO_LONG
              : null;
        setNameError(message);
        if (message !== null) {
          return message;
        }
      }
      try {
        const encounter = await mutation.mutateAsync(monster);
        const added = { name: encounter.name, path: encounterPath(campaignId, encounter.id) };
        setLastAdded(added);
        announce(`${monster.name} ajouté à la rencontre ${encounter.name}.`);
        return null;
      } catch (error) {
        return error instanceof Error && error.message === ADD_TO_ENCOUNTER_FULL
          ? ADD_TO_ENCOUNTER_FULL
          : ADD_TO_ENCOUNTER_ERROR;
      }
    },
  };
}
