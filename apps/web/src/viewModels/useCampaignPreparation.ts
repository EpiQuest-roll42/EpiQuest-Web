import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useParams } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteAnnouncement, useRouteStatus } from '../app/routeStatusHooks';
import type { DocumentGm, GmNote, Location, Npc, Quest } from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import { campaignPreparationPath, campaignSessionPath } from './campaignPaths';
import { toGmMapView, type PlayerMapViewState } from './sceneMap';
import { noticeFrom } from './navigationNotice';
import { tableKeys } from './tableQueries';
import { useMapCharacters } from './useMapCharacters';

export const PREPARATION_LOAD_ERROR_MESSAGE = 'Impossible de charger la préparation. Réessayez.';
export const PREPARATION_NOT_FOUND_MESSAGE =
  "Cette campagne n'existe pas ou vous n'en êtes pas membre.";
export const PREPARATION_SAVE_ERROR_MESSAGE = "L'enregistrement n'a pas abouti. Réessayez.";
export const OBJECTIVES_INVALID_MESSAGE =
  'Saisissez au plus 50 objectifs, de 500 caractères au plus chacun.';

export const PREPARATION_SECTIONS = [
  { slug: 'carte', title: 'Carte' },
  { slug: 'rencontres', title: 'Rencontres' },
  { slug: 'pnj', title: 'PNJ' },
  { slug: 'lieux', title: 'Lieux' },
  { slug: 'quetes', title: 'Quêtes' },
  { slug: 'documents', title: 'Documents' },
  { slug: 'notes', title: 'Notes' },
  { slug: 'joueurs', title: 'Joueurs et invitations' },
  { slug: 'reglages', title: 'Réglages' },
] as const;

export type PreparationSlug = (typeof PREPARATION_SECTIONS)[number]['slug'];
export type RecordKind = Exclude<PreparationSlug, 'carte' | 'rencontres' | 'joueurs' | 'reglages'>;

const QUEST_STATUS_LABELS: Record<Quest['status'], string> = {
  active: 'En cours',
  completed: 'Terminée',
  failed: 'Échouée',
  abandoned: 'Abandonnée',
};

export interface RecordFieldSpec {
  key: string;
  label: string;
  kind: 'text' | 'textarea' | 'select';
  required: boolean;
  maxLength: number;
  help?: string;
  options?: { value: string; label: string }[];
}

export interface RecordItem {
  id: string;
  title: string;
  details: { label: string; value: string }[];
  body: string;
  values: Record<string, string>;
  objectives: { text: string; done: boolean }[] | null;
  revealed: boolean | null;
}

export interface RecordSectionState {
  kind: RecordKind;
  title: string;
  noun: string;
  addLabel: string;
  emptyText: string;
  fields: RecordFieldSpec[];
  items: RecordItem[];
  isLoading: boolean;
  error: string | null;
}

export interface SaveResult {
  fieldErrors: Record<string, string>;
  formError: string | null;
}

export interface PreparationNavItem {
  slug: PreparationSlug;
  title: string;
  path: string;
  isCurrent: boolean;
  count: number | null;
}

export interface CampaignPreparationState {
  isLoading: boolean;
  error: string | null;
  retry: () => void;
  campaignName: string;
  current: { slug: PreparationSlug; title: string };
  nav: PreparationNavItem[];
  goToSection: (slug: PreparationSlug) => void;
  section: RecordSectionState | null;
  map: PlayerMapViewState | null;
  mapName: string | null;
  save: (
    kind: RecordKind,
    id: string | null,
    values: Record<string, string>,
  ) => Promise<SaveResult | null>;
  remove: (kind: RecordKind, id: string) => Promise<string | null>;
  toggleObjective: (questId: string, index: number) => void;
  toggleReveal: (documentId: string) => void;
}

function isPreparationSlug(value: string | undefined): value is PreparationSlug {
  return PREPARATION_SECTIONS.some(({ slug }) => slug === value);
}

function isNotFound(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.problem.status === 404 || error.problem.status === 403)
  );
}

function text(key: string, label: string, maxLength: number, required = false): RecordFieldSpec {
  return { key, label, kind: 'text', required, maxLength };
}

function area(key: string, label: string, help?: string, required = false): RecordFieldSpec {
  return { key, label, kind: 'textarea', required, maxLength: 20000, help };
}

function objectiveLines(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

export function validateRecord(
  fields: readonly RecordFieldSpec[],
  values: Record<string, string>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    const value = (values[field.key] ?? '').trim();
    if (field.required && value === '') {
      errors[field.key] = `Renseignez le champ « ${field.label} ».`;
    } else if (value.length > field.maxLength) {
      errors[field.key] = `Au plus ${field.maxLength} caractères.`;
    }
  }
  if (fields.some(({ key }) => key === 'objectives')) {
    const lines = objectiveLines(values.objectives ?? '');
    if (lines.length > 50 || lines.some((line) => line.length > 500)) {
      errors.objectives = OBJECTIVES_INVALID_MESSAGE;
    }
  }
  return errors;
}

export function useCampaignPreparation(): CampaignPreparationState {
  const { campaignId = '', section: rawSection } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const announce = useRouteAnnouncement();
  const { campaigns, scenes, documents, notes, npcs, locations, quests } = useRepositories();
  const slug: PreparationSlug = isPreparationSlug(rawSection) ? rawSection : 'carte';
  const location = useLocation();
  useRouteStatus(noticeFrom(location.state));

  const campaignQuery = useQuery({
    queryKey: tableKeys.campaign(campaignId),
    queryFn: () => campaigns.get(campaignId),
  });
  const campaign = campaignQuery.data;
  const isGm = campaign?.viewerRole === 'gm';

  useEffect(() => {
    if (campaign?.viewerRole === 'player') {
      void navigate(campaignSessionPath(campaignId), { replace: true });
    } else if (rawSection !== undefined && !isPreparationSlug(rawSection)) {
      void navigate(campaignPreparationPath(campaignId), { replace: true });
    }
  }, [campaign?.viewerRole, campaignId, navigate, rawSection]);

  const notesQuery = useQuery({
    queryKey: tableKeys.records(campaignId, 'notes'),
    queryFn: () => notes.list(campaignId, { limit: 100 }),
    enabled: isGm,
  });
  const npcsQuery = useQuery({
    queryKey: tableKeys.records(campaignId, 'pnj'),
    queryFn: () => npcs.list(campaignId, { limit: 100 }),
    enabled: isGm,
  });
  const locationsQuery = useQuery({
    queryKey: tableKeys.records(campaignId, 'lieux'),
    queryFn: () => locations.list(campaignId, { limit: 100 }),
    enabled: isGm,
  });
  const questsQuery = useQuery({
    queryKey: tableKeys.records(campaignId, 'quetes'),
    queryFn: () => quests.list(campaignId, { limit: 100 }),
    enabled: isGm,
  });
  const documentsQuery = useQuery({
    queryKey: tableKeys.documents(campaignId),
    queryFn: () => documents.listDocuments(campaignId, { limit: 100 }),
    enabled: isGm,
  });
  const sceneQuery = useQuery({
    queryKey: tableKeys.scene(campaignId),
    queryFn: () => scenes.getScene(campaignId),
    enabled: isGm && slug === 'carte',
  });
  const activeMap = sceneQuery.data?.view === 'gm' ? sceneQuery.data.activeMap : null;
  const mapCharacters = useMapCharacters(activeMap);

  const noteItems: GmNote[] = notesQuery.data?.items ?? [];
  const npcItems: Npc[] = npcsQuery.data?.items ?? [];
  const locationItems: Location[] = locationsQuery.data?.items ?? [];
  const questItems: Quest[] = questsQuery.data?.items ?? [];
  const documentItems: DocumentGm[] =
    documentsQuery.data?.view === 'gm' ? documentsQuery.data.items : [];
  const locationName = (id: string | null) =>
    locationItems.find((location) => location.id === id)?.name ?? null;

  const fields: Record<RecordKind, RecordFieldSpec[]> = {
    notes: [text('title', 'Titre', 120, true), area('body', 'Contenu')],
    pnj: [
      text('name', 'Nom', 60, true),
      area('description', 'Description'),
      {
        key: 'locationId',
        label: 'Lieu',
        kind: 'select',
        required: false,
        maxLength: 60,
        options: [
          { value: '', label: 'Aucun lieu' },
          ...locationItems.map(({ id, name }) => ({ value: id, label: name })),
        ],
      },
    ],
    lieux: [text('name', 'Nom', 60, true), area('description', 'Description')],
    quetes: [
      text('title', 'Titre', 120, true),
      area('description', 'Description'),
      {
        key: 'status',
        label: 'Statut',
        kind: 'select',
        required: true,
        maxLength: 20,
        options: Object.entries(QUEST_STATUS_LABELS).map(([value, label]) => ({ value, label })),
      },
      area('objectives', 'Objectifs', 'Un objectif par ligne.'),
    ],
    documents: [
      text('title', 'Titre', 120, true),
      area('body', 'Texte montré aux joueurs', undefined, true),
      area('gmNotes', 'Notes MJ', 'Jamais envoyées aux joueurs, même après la révélation.'),
    ],
  };

  const recordItems: Record<RecordKind, RecordItem[]> = {
    notes: noteItems.map((note) => ({
      id: note.id,
      title: note.title,
      details: [],
      body: note.body,
      values: { title: note.title, body: note.body },
      objectives: null,
      revealed: null,
    })),
    pnj: npcItems.map((npc) => ({
      id: npc.id,
      title: npc.name,
      details: [
        ...(npc.locationId === null
          ? []
          : [{ label: 'Lieu', value: locationName(npc.locationId) ?? 'Lieu supprimé' }]),
        ...(npc.statBlock === null ? [] : [{ label: 'Profil SRD', value: npc.statBlock.name }]),
      ],
      body: npc.description,
      values: { name: npc.name, description: npc.description, locationId: npc.locationId ?? '' },
      objectives: null,
      revealed: null,
    })),
    lieux: locationItems.map((location) => ({
      id: location.id,
      title: location.name,
      details: [],
      body: location.description,
      values: { name: location.name, description: location.description },
      objectives: null,
      revealed: null,
    })),
    quetes: questItems.map((quest) => ({
      id: quest.id,
      title: quest.title,
      details: [{ label: 'Statut', value: QUEST_STATUS_LABELS[quest.status] }],
      body: quest.description,
      values: {
        title: quest.title,
        description: quest.description,
        status: quest.status,
        objectives: quest.objectives.map(({ text: line }) => line).join('\n'),
      },
      objectives: quest.objectives,
      revealed: null,
    })),
    documents: documentItems.map((document) => ({
      id: document.id,
      title: document.title,
      details: [
        {
          label: 'Visibilité',
          value: document.revealed ? 'Révélé aux joueurs' : 'Caché aux joueurs',
        },
        ...(document.gmNotes === '' ? [] : [{ label: 'Notes MJ', value: document.gmNotes }]),
      ],
      body: document.body ?? '',
      values: { title: document.title, body: document.body ?? '', gmNotes: document.gmNotes },
      objectives: null,
      revealed: document.revealed,
    })),
  };

  const queries = {
    notes: notesQuery,
    pnj: npcsQuery,
    lieux: locationsQuery,
    quetes: questsQuery,
    documents: documentsQuery,
  };

  const nouns: Record<RecordKind, { noun: string; add: string; empty: string }> = {
    notes: { noun: 'la note', add: 'Ajouter une note', empty: 'Aucune note pour le moment.' },
    pnj: { noun: 'le PNJ', add: 'Ajouter un PNJ', empty: 'Aucun PNJ pour le moment.' },
    lieux: { noun: 'le lieu', add: 'Ajouter un lieu', empty: 'Aucun lieu pour le moment.' },
    quetes: { noun: 'la quête', add: 'Ajouter une quête', empty: 'Aucune quête pour le moment.' },
    documents: {
      noun: 'le document',
      add: 'Ajouter un document',
      empty: 'Aucun document pour le moment.',
    },
  };

  const writeMutation = useMutation({
    mutationFn: ({ run }: { kind: RecordKind; run: () => Promise<unknown> }) => run(),
    onSuccess: async (_result, { kind }) => {
      if (kind === 'documents') {
        await queryClient.invalidateQueries({ queryKey: tableKeys.documents(campaignId) });
        void queryClient.invalidateQueries({ queryKey: tableKeys.scene(campaignId) });
        return;
      }
      await queryClient.invalidateQueries({ queryKey: tableKeys.records(campaignId, kind) });
    },
  });

  const write = async (kind: RecordKind, run: () => Promise<unknown>): Promise<boolean> => {
    try {
      await writeMutation.mutateAsync({ kind, run });
      return true;
    } catch {
      return false;
    }
  };

  const persist = (kind: RecordKind, id: string | null, values: Record<string, string>) => {
    const value = (key: string) => (values[key] ?? '').trim();
    const raw = (key: string) => values[key] ?? '';
    switch (kind) {
      case 'notes': {
        const input = { title: value('title'), body: raw('body') };
        return id === null
          ? notes.create(campaignId, { ...input, links: [] })
          : notes.update(id, input);
      }
      case 'pnj': {
        const input = {
          name: value('name'),
          description: raw('description'),
          locationId: value('locationId') === '' ? null : value('locationId'),
        };
        return id === null ? npcs.create(campaignId, input) : npcs.update(id, input);
      }
      case 'lieux': {
        const input = { name: value('name'), description: raw('description') };
        return id === null ? locations.create(campaignId, input) : locations.update(id, input);
      }
      case 'quetes': {
        const previous = questItems.find((quest) => quest.id === id)?.objectives ?? [];
        const objectives = objectiveLines(raw('objectives')).map((line) => ({
          text: line,
          done: previous.some((objective) => objective.text === line && objective.done),
        }));
        const status = (value('status') || 'active') as Quest['status'];
        const input = {
          title: value('title'),
          description: raw('description'),
          status,
          objectives,
        };
        return id === null ? quests.create(campaignId, input) : quests.update(id, input);
      }
      case 'documents': {
        const input = { title: value('title'), body: raw('body'), gmNotes: raw('gmNotes') };
        return id === null
          ? documents.createDocument(campaignId, { kind: 'text', ...input })
          : documents.updateDocument(id, input);
      }
    }
  };

  const removeRecord = (kind: RecordKind, id: string): Promise<void> => {
    switch (kind) {
      case 'notes':
        return notes.remove(id);
      case 'pnj':
        return npcs.remove(id);
      case 'lieux':
        return locations.remove(id);
      case 'quetes':
        return quests.remove(id);
      case 'documents':
        return documents.deleteDocument(id);
    }
  };

  const titleOf = (kind: RecordKind, id: string) =>
    recordItems[kind].find((item) => item.id === id)?.title ?? '';

  const sectionKind: RecordKind | null =
    slug === 'carte' || slug === 'rencontres' || slug === 'joueurs' || slug === 'reglages'
      ? null
      : slug;
  const section: RecordSectionState | null =
    sectionKind === null
      ? null
      : {
          kind: sectionKind,
          title: PREPARATION_SECTIONS.find((entry) => entry.slug === sectionKind)?.title ?? '',
          noun: nouns[sectionKind].noun,
          addLabel: nouns[sectionKind].add,
          emptyText: nouns[sectionKind].empty,
          fields: fields[sectionKind],
          items: recordItems[sectionKind],
          isLoading: queries[sectionKind].isPending,
          error: queries[sectionKind].isError ? PREPARATION_LOAD_ERROR_MESSAGE : null,
        };

  const counts: Record<PreparationSlug, number | null> = {
    notes: notesQuery.data?.items.length ?? null,
    pnj: npcsQuery.data?.items.length ?? null,
    lieux: locationsQuery.data?.items.length ?? null,
    quetes: questsQuery.data?.items.length ?? null,
    documents: documentsQuery.data === undefined ? null : documentItems.length,
    carte: null,
    rencontres: null,
    joueurs: null,
    reglages: null,
  };

  const error = campaignQuery.isError
    ? isNotFound(campaignQuery.error)
      ? PREPARATION_NOT_FOUND_MESSAGE
      : PREPARATION_LOAD_ERROR_MESSAGE
    : null;

  return {
    isLoading: campaignQuery.isPending || campaign?.viewerRole === 'player',
    error,
    retry: () => void campaignQuery.refetch(),
    campaignName: campaign?.name ?? 'Campagne',
    current: {
      slug,
      title: PREPARATION_SECTIONS.find((entry) => entry.slug === slug)?.title ?? '',
    },
    nav: PREPARATION_SECTIONS.map((entry) => ({
      slug: entry.slug,
      title: entry.title,
      path: `${campaignPreparationPath(campaignId)}/${entry.slug}`,
      isCurrent: entry.slug === slug,
      count: counts[entry.slug],
    })),
    goToSection: (target) => {
      void navigate(`${campaignPreparationPath(campaignId)}/${target}`);
    },
    section,
    map: activeMap === null ? null : toGmMapView(activeMap, mapCharacters),
    mapName: activeMap?.name ?? null,
    save: async (kind, id, values) => {
      const fieldErrors = validateRecord(fields[kind], values);
      if (Object.keys(fieldErrors).length > 0) {
        return { fieldErrors, formError: null };
      }
      const saved = await write(kind, () => persist(kind, id, values));
      if (!saved) {
        return { fieldErrors: {}, formError: PREPARATION_SAVE_ERROR_MESSAGE };
      }
      const name = (values.title ?? values.name ?? '').trim();
      announce(`${id === null ? 'Ajout' : 'Enregistrement'} réussi : ${name}.`);
      return null;
    },
    remove: async (kind, id) => {
      const name = titleOf(kind, id);
      const removed = await write(kind, () => removeRecord(kind, id));
      if (!removed) {
        return PREPARATION_SAVE_ERROR_MESSAGE;
      }
      announce(`Suppression réussie : ${name}.`);
      return null;
    },
    toggleObjective: (questId, index) => {
      const quest = questItems.find(({ id }) => id === questId);
      if (quest === undefined || writeMutation.isPending) {
        return;
      }
      const objectives = quest.objectives.map((objective, position) =>
        position === index ? { ...objective, done: !objective.done } : objective,
      );
      const changed = objectives[index];
      void write('quetes', () => quests.update(questId, { objectives })).then((saved) => {
        if (saved && changed !== undefined) {
          announce(`Objectif ${changed.done ? 'atteint' : 'à faire'} : ${changed.text}.`);
        }
      });
    },
    toggleReveal: (documentId) => {
      const document = documentItems.find(({ id }) => id === documentId);
      if (document === undefined || writeMutation.isPending) {
        return;
      }
      void write('documents', () =>
        document.revealed
          ? documents.hideDocument(documentId)
          : documents.revealDocument(documentId),
      ).then((saved) => {
        if (saved) {
          announce(
            `${document.revealed ? 'Document caché' : 'Document révélé'} : ${document.title}.`,
          );
        }
      });
    },
  };
}
