import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { createHttpMapRepository } from '../models/repositories/httpMapRepository';
import { createHttpSceneRepository } from '../models/repositories/httpTableRepositories';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { createMockMapRepository } from '../models/repositories/mockMapRepository';
import { createMockSceneRepository } from '../models/repositories/mockTableRepositories';
import {
  createMockTableState,
  MOCK_TABLE_IDS,
  MOCK_TABLE_USER,
  partyScene,
  projectJournal,
} from '../models/repositories/mockTableState';
import { doorChangedSentence, gmJournalLines, partyJournalLines } from '../viewModels/journal';
import { campaignPreparationPath, mapEditorPath } from '../viewModels/campaignPaths';
import {
  cellDistance,
  cellName,
  edgeSegment,
  encodeCells,
  formatMeters,
  parseCellName,
  segmentLabel,
  sidesTouching,
  templateLabel,
} from '../viewModels/mapEditor';
import { decodeCellSet } from '../viewModels/sceneMap';
import {
  MAP_SAVE_CONFLICT,
  SEGMENT_NOT_ALIGNED,
  TEMPLATE_DIRECTION_INVALID,
  TEMPLATE_SIZE_INVALID,
  useMapEditor,
} from '../viewModels/useMapEditor';
import { MAP_NAME_REQUIRED, MAP_SIZE_INVALID } from '../viewModels/useMapList';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { apiError } from './fixtures';
import { createTestApiClient, jsonResponse, stubFetch, TEST_API_URL } from './httpFixtures';
import { renderRoute } from './renderRoute';
import { renderViewModel } from './renderViewModel';

const GM_CAMPAIGN = MOCK_DEMO_IDS.gameMasterCampaign;
const GM_MAP = MOCK_TABLE_IDS.gmMap;
const LOAD = { timeout: 5_000 };
const PNG = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);

async function rejection(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
  }
  throw new Error('The promise was expected to fail with an ApiError.');
}

function pageStatus(): HTMLElement {
  const status = document.querySelector<HTMLElement>('main > p[role="status"]');
  if (status === null) throw new Error('The status region of the page is missing.');
  return status;
}

function gridCell(name: string): HTMLElement {
  return within(screen.getByRole('grid')).getByRole('gridcell', {
    name: new RegExp(`^${name}( :|$)`),
  });
}

async function openEditor(path = mapEditorPath(GM_CAMPAIGN, GM_MAP)) {
  const rendered = renderRoute(path);
  await screen.findByRole('heading', { level: 1, name: 'Carte : Galerie effondrée' }, LOAD);
  return rendered;
}

describe('map editor helpers', () => {
  it('names cells like the map coordinates and parses them back', () => {
    expect(cellName({ col: 2, row: 3 })).toBe('C4');
    expect(cellName({ col: 26, row: 0 })).toBe('AA1');
    expect(parseCellName(' c4 ', 10, 8)).toEqual({ col: 2, row: 3 });
    expect(parseCellName('K1', 10, 8)).toBeNull();
    expect(parseCellName('A9', 10, 8)).toBeNull();
  });

  it('turns two cells and a side into a wall segment', () => {
    const south = edgeSegment({ col: 5, row: 3 }, { col: 2, row: 3 }, 'south');
    expect(south).toEqual({ from: { x: 2, y: 4 }, to: { x: 6, y: 4 } });
    expect(edgeSegment({ col: 1, row: 1 }, { col: 1, row: 2 }, 'west')).toEqual({
      from: { x: 1, y: 1 },
      to: { x: 1, y: 3 },
    });
    expect(edgeSegment({ col: 1, row: 1 }, { col: 2, row: 2 }, 'north')).toBeNull();
    if (south === null) throw new Error('A segment was expected.');
    expect(segmentLabel(south)).toBe('de C4 à F4, côté sud');
    expect(sidesTouching(south, { col: 3, row: 3 })).toEqual(['south']);
    expect(sidesTouching(south, { col: 3, row: 4 })).toEqual(['north']);
    expect(sidesTouching(south, { col: 7, row: 3 })).toEqual([]);
  });

  it('encodes cells as the contract bitset', () => {
    expect(encodeCells(3, 2, new Set([0, 5]))).toEqual({ encoding: 'bitset', data: 'hA==' });
    const cells = encodeCells(10, 8, new Set([0, 13, 79]));
    expect([...decodeCellSet(cells, 80)]).toEqual([0, 13, 79]);
  });

  it('describes a template with its shape, origin, direction and audience', () => {
    expect(
      templateLabel(
        { shape: 'cone', sizeMeters: 4.5, origin: { x: 0.5, y: 0.5 }, directionDegrees: 90 },
        null,
        1,
        true,
      ),
    ).toBe('Cône de 4,5 m depuis A1 vers 90° : 1 case');
    expect(
      templateLabel(
        { shape: 'sphere', sizeMeters: 6, origin: { x: 2.5, y: 3.5 } },
        'Nuage',
        12,
        false,
      ),
    ).toBe('Sphère de 6 m « Nuage » depuis C4 : 12 cases (réservé au MJ)');
  });

  it('measures in cells and meters, diagonals included', () => {
    expect(cellDistance('square', { col: 2, row: 3 }, { col: 5, row: 5 })).toBe(3);
    expect(cellDistance('hex', { col: 0, row: 0 }, { col: 1, row: 2 })).toBe(2);
    expect(formatMeters(3, 1.5)).toBe('4,5 m');
  });
});

describe('mock map repository on the shared table', () => {
  it('lists the campaign maps for the GM and marks the active one', async () => {
    const state = createMockTableState();
    const maps = createMockMapRepository(state);

    const created = await maps.createMap(GM_CAMPAIGN, {
      name: 'Crypte',
      grid: { type: 'hex', cols: 6, rows: 4 },
    });
    const { items } = await maps.listMaps(GM_CAMPAIGN);

    expect(items.map(({ name, active }) => [name, active])).toEqual([
      ['Galerie effondrée', true],
      ['Crypte', false],
    ]);
    expect(created.grid).toEqual({ type: 'hex', cols: 6, rows: 4, cellSizeMeters: 1.5 });
    expect(state.tables.get(GM_CAMPAIGN)?.maps).toHaveLength(2);
    expect((await rejection(maps.listMaps(MOCK_DEMO_IDS.playerCampaign))).problem.status).toBe(403);
  });

  it('shows another map to the players through the scene', async () => {
    const state = createMockTableState();
    const maps = createMockMapRepository(state);
    const scenes = createMockSceneRepository(state);
    const created = await maps.createMap(GM_CAMPAIGN, {
      name: 'Crypte',
      grid: { type: 'square', cols: 4, rows: 4 },
    });

    const scene = await scenes.setActiveMap(GM_CAMPAIGN, { mapId: created.id });

    expect(scene.activeMap?.name).toBe('Crypte');
    expect((await maps.listMaps(GM_CAMPAIGN)).items.find(({ active }) => active)?.id).toBe(
      created.id,
    );
    expect(
      (await rejection(scenes.setActiveMap(GM_CAMPAIGN, { mapId: 'inconnue' }))).problem.status,
    ).toBe(404);
  });

  it('refuses a stale geometry version and a background in the wrong format', async () => {
    const maps = createMockMapRepository(createMockTableState());
    const geometry = { walls: [], doors: [], areas: [], decor: [] };

    const saved = await maps.replaceMapGeometry(GM_MAP, geometry, '"1"');
    expect(saved.geometryVersion).toBe(2);
    expect((await rejection(maps.replaceMapGeometry(GM_MAP, geometry, '"1"'))).problem.status).toBe(
      412,
    );
    expect(
      (await rejection(maps.uploadMapBackground(GM_MAP, new Blob(['texte'])))).problem.status,
    ).toBe(415);
    await expect(maps.uploadMapBackground(GM_MAP, new Blob([PNG]))).resolves.toMatchObject({
      background: { tileSize: 512 },
    });
  });

  it('computes the template cells and keeps a GM-only template from the players', async () => {
    const state = createMockTableState();
    const maps = createMockMapRepository(state);

    const shown = await maps.createMapTemplate(GM_MAP, {
      area: { shape: 'sphere', sizeMeters: 1.5, origin: { x: 2.5, y: 3.5 } },
      label: 'Brume',
      public: true,
    });
    const hidden = await maps.createMapTemplate(GM_MAP, {
      area: { shape: 'cube', sizeMeters: 3, origin: { x: 7.5, y: 6.5 } },
      label: 'Piège à gaz',
      public: false,
    });

    expect([...decodeCellSet(shown.affectedCells, 80)].sort((a, b) => a - b)).toEqual([
      22, 31, 32, 33, 42,
    ]);
    expect(decodeCellSet(hidden.affectedCells, 80).size).toBeGreaterThan(0);
    const table = state.tables.get(GM_CAMPAIGN);
    if (table === undefined) throw new Error('The GM table is missing.');
    const templates = partyScene(table).activeMap?.templates ?? [];
    expect(templates.map(({ label }) => label)).toEqual(['Brume']);
    expect(JSON.stringify(templates)).not.toContain('affectedCells');
    expect(JSON.stringify(partyScene(table))).not.toContain('Piège à gaz');
    expect((await rejection(maps.deleteMapTemplate(GM_MAP, 'inconnu'))).problem.status).toBe(404);
  });
});

describe('map events in the journal', () => {
  it('logs the moves and the doors, and keeps from the players what they cannot see', async () => {
    const state = createMockTableState();
    const maps = createMockMapRepository(state);
    const table = state.tables.get(GM_CAMPAIGN);
    if (table === undefined) throw new Error('The GM table is missing.');
    const door = table.map?.doors[0];
    if (door === undefined) throw new Error('The secret door is missing.');
    const hiddenRat = table.map?.tokens.find((token) => token.kind === 'creature' && token.hidden);
    if (hiddenRat === undefined) throw new Error('The hidden creature is missing.');

    await maps.updateMapToken(GM_MAP, MOCK_TABLE_IDS.gorakToken, { cell: { col: 6, row: 5 } });
    await maps.updateMapToken(GM_MAP, hiddenRat.id, { cell: { col: 9, row: 2 } });
    await maps.updateDoor(GM_MAP, door.id, { state: 'open' });
    await maps.updateDoor(GM_MAP, door.id, { state: 'closed' });
    await maps.updateDoor(GM_MAP, door.id, { state: 'closed' });

    const gmEvents = table.journal.filter(
      ({ type }) => type === 'tokenMoved' || type === 'doorChanged',
    );
    expect(gmJournalLines(gmEvents, () => '').map(({ text, gmOnly }) => [text, gmOnly])).toEqual([
      ['Porte secrète fermée de H4 à H4, côté est.', true],
      ['Porte secrète ouverte de H4 à H4, côté est.', false],
      [
        `${hiddenRat.kind === 'creature' ? hiddenRat.displayName : ''} se déplace de J2 à J3.`,
        true,
      ],
      ['Gorak se déplace de G5 à G6.', false],
    ]);

    const partyEvents = projectJournal(table, MOCK_TABLE_USER).filter(
      ({ type }) => type === 'tokenMoved' || type === 'doorChanged',
    );
    expect(partyJournalLines(partyEvents).map(({ text }) => text)).toEqual([
      'Porte ouverte de H4 à H4, côté est.',
      'Gorak se déplace de G5 à G6.',
    ]);
    expect(JSON.stringify(partyEvents)).not.toContain('secret');
    expect(JSON.stringify(partyEvents)).not.toContain(hiddenRat.id);
  });

  it('logs nothing for the players on a map they do not see', async () => {
    const state = createMockTableState();
    const maps = createMockMapRepository(state);
    const other = await maps.createMap(GM_CAMPAIGN, {
      name: 'Crypte',
      grid: { type: 'square', cols: 4, rows: 4 },
    });
    const token = await maps.createMapToken(other.id, {
      kind: 'creature',
      monsterId: 'mock-ash-rat',
      displayName: 'Rat',
      cell: { col: 0, row: 0 },
      hidden: false,
      layer: 'tokens',
      hitPointMethod: 'average',
    });
    await maps.updateMapToken(other.id, token.id, { cell: { col: 1, row: 0 } });

    const table = state.tables.get(GM_CAMPAIGN);
    if (table === undefined) throw new Error('The GM table is missing.');
    expect(table.journal[0]).toMatchObject({ type: 'tokenMoved', mapId: other.id });
    expect(projectJournal(table, MOCK_TABLE_USER).some(({ type }) => type === 'tokenMoved')).toBe(
      false,
    );
  });

  it('writes a closed door sentence without the secret for the players', () => {
    expect(doorChangedSentence({ from: { x: 2, y: 0 }, to: { x: 4, y: 0 }, state: 'closed' })).toBe(
      'Porte fermée de C1 à D1, côté nord.',
    );
  });
});

describe('http map repository', () => {
  it('sends the geometry version in If-Match', async () => {
    const fetchMock = stubFetch(jsonResponse(200, { id: GM_MAP }));
    await createHttpMapRepository(createTestApiClient()).replaceMapGeometry(
      GM_MAP,
      { walls: [], doors: [], areas: [], decor: [] },
      '"3"',
    );
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request).toMatchObject({
      url: `${TEST_API_URL}/maps/${GM_MAP}/geometry`,
      method: 'PUT',
    });
    expect(request?.headers.get('If-Match')).toBe('"3"');
  });

  it('uploads the background as multipart form data', async () => {
    const fetchMock = stubFetch(jsonResponse(200, { id: GM_MAP }));
    await createHttpMapRepository(createTestApiClient()).uploadMapBackground(
      GM_MAP,
      new Blob([PNG], { type: 'image/png' }),
    );
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request).toMatchObject({
      url: `${TEST_API_URL}/maps/${GM_MAP}/background`,
      method: 'PUT',
    });
    expect(request?.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/);
  });

  it('creates, edits and deletes a template on its own endpoints', async () => {
    const template = {
      id: 'gabarit-1',
      area: { shape: 'sphere', sizeMeters: 6, origin: { x: 2.5, y: 3.5 } },
      label: 'Nuage',
      public: true,
      affectedCells: { encoding: 'bitset', data: 'AA==' },
    };
    const fetchMock = stubFetch(jsonResponse(201, template));
    fetchMock
      .mockResolvedValueOnce(jsonResponse(201, template))
      .mockResolvedValueOnce(jsonResponse(200, { ...template, public: false }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const maps = createHttpMapRepository(createTestApiClient());

    await maps.createMapTemplate(GM_MAP, {
      area: { shape: 'sphere', sizeMeters: 6, origin: { x: 2.5, y: 3.5 } },
      label: 'Nuage',
      public: true,
    });
    await maps.updateMapTemplate(GM_MAP, 'gabarit-1', { public: false });
    await maps.deleteMapTemplate(GM_MAP, 'gabarit-1');

    const requests = fetchMock.mock.calls.map((call) => call[0]);
    expect(requests.map((request) => [request?.method, request?.url])).toEqual([
      ['POST', `${TEST_API_URL}/maps/${GM_MAP}/templates`],
      ['PATCH', `${TEST_API_URL}/maps/${GM_MAP}/templates/gabarit-1`],
      ['DELETE', `${TEST_API_URL}/maps/${GM_MAP}/templates/gabarit-1`],
    ]);
    await expect(requests[1]?.json()).resolves.toEqual({ public: false });
  });

  it('sets the active map of the scene', async () => {
    const fetchMock = stubFetch(jsonResponse(200, { view: 'gm', activeMap: null }));
    await createHttpSceneRepository(createTestApiClient()).setActiveMap(GM_CAMPAIGN, {
      mapId: null,
    });
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request).toMatchObject({
      url: `${TEST_API_URL}/campaigns/${GM_CAMPAIGN}/scene`,
      method: 'PUT',
    });
    await expect(request?.json()).resolves.toEqual({ mapId: null });
  });
});

describe('map pages', { timeout: 20_000 }, () => {
  it('lists the maps in the preparation and creates one', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute(`${campaignPreparationPath(GM_CAMPAIGN)}/carte`);

    const link = await screen.findByRole('link', { name: 'Galerie effondrée' }, LOAD);
    expect(link).toHaveAttribute('href', mapEditorPath(GM_CAMPAIGN, GM_MAP));
    expect(screen.getByText(/Grille carrée de 10 × 8 cases · affichée aux joueurs/)).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Créer une carte' }));
    const dialog = await screen.findByRole('dialog', { name: 'Créer une carte' });
    const name = within(dialog).getByLabelText(/Nom de la carte/);
    expect(name).toHaveFocus();
    const cols = within(dialog).getByLabelText(/Colonnes/);
    await user.clear(cols);
    await user.type(cols, '120');
    await user.click(within(dialog).getByRole('button', { name: 'Créer la carte' }));
    expect(name).toHaveAccessibleDescription(new RegExp(MAP_NAME_REQUIRED));
    expect(cols).toHaveAccessibleDescription(new RegExp(MAP_SIZE_INVALID));
    await waitFor(() => expect(name).toHaveFocus());

    await user.type(name, 'Crypte');
    await user.clear(cols);
    await user.type(cols, '6');
    await user.click(within(dialog).getByRole('radio', { name: 'Grille hexagonale' }));
    await user.click(within(dialog).getByRole('button', { name: 'Créer la carte' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Carte : Crypte' }, LOAD),
    ).toBeVisible();
    expect(router.state.location.pathname).toContain('/preparation/cartes/');
    await waitFor(() => expect(pageStatus()).toHaveTextContent('Carte créée : Crypte.'));
    expect(screen.getByRole('radio', { name: 'Mur' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Porte' })).toBeDisabled();
    expect(screen.getByText('Murs et portes : seulement sur une grille carrée.')).toBeVisible();
    router.dispose();
  });

  it('traces a wall from the keyboard and saves the geometry', async () => {
    const user = userEvent.setup();
    const { router } = await openEditor();

    await user.click(screen.getByRole('radio', { name: 'Mur' }));
    await user.selectOptions(screen.getByLabelText('Côté des cases'), 'south');
    const first = gridCell('A1');
    first.focus();
    expect(first).toHaveAttribute('tabindex', '0');
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowRight}{ArrowRight}');
    expect(gridCell('C4')).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByText(/Case de départ : C4/)).toBeVisible();
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{Enter}');

    expect(gridCell('D4')).toHaveAccessibleName(/mur sud/);
    expect(screen.getByText('Modifications non enregistrées.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() =>
      expect(pageStatus()).toHaveTextContent('Carte enregistrée : Galerie effondrée.'),
    );
    expect(screen.queryByText('Modifications non enregistrées.')).not.toBeInTheDocument();
    expect(screen.getByText('Mur de C4 à F4, côté sud')).toBeInTheDocument();
    router.dispose();
  });

  it('refuses a wall from the keyboard when the cells do not match the side', async () => {
    const user = userEvent.setup();
    const { router } = await openEditor();

    await user.click(screen.getByRole('radio', { name: 'Mur' }));
    await user.click(gridCell('B2'));
    await user.click(gridCell('B3'));
    expect(await screen.findByRole('alert')).toHaveTextContent(SEGMENT_NOT_ALIGNED);

    await user.selectOptions(screen.getByLabelText('Côté des cases'), 'west');
    await user.click(gridCell('B3'));
    expect(screen.queryByText(SEGMENT_NOT_ALIGNED)).not.toBeInTheDocument();
    expect(gridCell('B3')).toHaveAccessibleName(/mur ouest/);
    router.dispose();
  });

  it('toggles a door from the selection and removes decor', async () => {
    const user = userEvent.setup();
    const { router } = await openEditor();

    await user.click(gridCell('H4'));
    const items = screen.getByRole('list', { name: 'Éléments de la case H4' });
    expect(within(items).getByText(/Porte secrète fermée de H4 à H4, côté est/)).toBeVisible();
    await user.click(within(items).getByRole('button', { name: 'Ouvrir la porte' }));
    await waitFor(() => expect(pageStatus()).toHaveTextContent('Porte ouverte.'));

    await user.click(gridCell('F7'));
    const decor = screen.getByRole('list', { name: 'Éléments de la case F7' });
    const trap = within(decor).getByRole('button', {
      name: 'Retirer',
      description: 'Piège (calque MJ)',
    });
    await user.click(trap);
    expect(within(decor).queryByText('Piège (calque MJ)')).not.toBeInTheDocument();
    expect(within(decor).getByText('Zone Galerie principale')).toBeVisible();
    expect(screen.getByText('Modifications non enregistrées.')).toBeVisible();
    router.dispose();
  });

  it('reveals fog cells, moves a token and measures a distance', async () => {
    const user = userEvent.setup();
    const { router } = await openEditor();

    await user.click(screen.getByRole('radio', { name: 'Brouillard' }));
    expect(gridCell('J1')).toHaveAccessibleName(/cachée aux joueurs/);
    await user.click(gridCell('J1'));
    await user.click(gridCell('J2'));
    expect(screen.getByText('2 cases choisies')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Révéler' }));
    await waitFor(() => expect(pageStatus()).toHaveTextContent('Cases révélées aux joueurs.'));
    expect(gridCell('J1')).not.toHaveAccessibleName(/cachée aux joueurs/);

    await user.click(screen.getByRole('radio', { name: 'Pion' }));
    await user.click(gridCell('G5'));
    expect(screen.getByLabelText('Pion à déplacer')).toHaveDisplayValue('Gorak (G5)');
    await user.click(gridCell('G6'));
    await waitFor(() => expect(pageStatus()).toHaveTextContent('Pion déplacé en G6.'));
    expect(gridCell('G6')).toHaveAccessibleName(/pion Gorak/);

    await user.click(screen.getByRole('radio', { name: 'Mesure' }));
    await user.click(gridCell('A1'));
    await user.click(gridCell('D3'));
    const tools = screen.getByRole('region', { name: 'Outils' });
    expect(within(tools).getByText('De A1 à D3 : 3 cases, soit 4,5 m.')).toBeVisible();
    router.dispose();
  });

  it('places a template, edits and moves it, then removes it from the selection', async () => {
    const user = userEvent.setup();
    const { router } = await openEditor();

    await user.click(screen.getByRole('radio', { name: 'Gabarit' }));
    const tools = screen.getByRole('region', { name: 'Outils' });
    expect(within(tools).getByLabelText('Forme')).toHaveDisplayValue('Sphère');
    expect(within(tools).queryByLabelText('Direction en degrés')).not.toBeInTheDocument();

    await user.clear(within(tools).getByLabelText(/^Taille en mètres/));
    await user.click(gridCell('C4'));
    expect(within(tools).getByRole('alert')).toHaveTextContent(TEMPLATE_SIZE_INVALID);

    await user.selectOptions(within(tools).getByLabelText('Forme'), 'Cône');
    await user.type(within(tools).getByLabelText(/^Taille en mètres/), '4,5');
    await user.clear(within(tools).getByLabelText(/^Direction en degrés/));
    await user.type(within(tools).getByLabelText(/^Direction en degrés/), '400');
    await user.click(gridCell('C4'));
    expect(within(tools).getByRole('alert')).toHaveTextContent(TEMPLATE_DIRECTION_INVALID);

    await user.selectOptions(within(tools).getByLabelText('Forme'), 'Sphère');
    await user.clear(within(tools).getByLabelText(/^Taille en mètres/));
    await user.type(within(tools).getByLabelText(/^Taille en mètres/), '1,5');
    await user.type(within(tools).getByLabelText(/^Nom du gabarit/), 'Brume');
    await user.click(within(tools).getByRole('checkbox', { name: 'Visible des joueurs' }));
    await user.click(gridCell('C4'));
    await waitFor(() =>
      expect(pageStatus()).toHaveTextContent(
        'Sphère de 1,5 m « Brume » depuis C4 : 5 cases (réservé au MJ), posé.',
      ),
    );
    expect(gridCell('C3')).toHaveAccessibleName(/gabarit Brume/);
    expect(gridCell('A1')).not.toHaveAccessibleName(/gabarit/);

    await user.click(screen.getByRole('radio', { name: 'Sélection' }));
    await user.click(gridCell('C4'));
    const placed = 'Gabarit : Sphère de 1,5 m « Brume » depuis C4 : 5 cases (réservé au MJ)';
    await user.click(
      within(screen.getByRole('list', { name: 'Éléments de la case C4' })).getByRole('button', {
        name: 'Modifier',
        description: placed,
      }),
    );
    expect(screen.getByRole('radio', { name: 'Gabarit' })).toBeChecked();
    expect(within(tools).getByLabelText('Forme')).toHaveFocus();
    expect(within(tools).getByLabelText(/^Nom du gabarit/)).toHaveValue('Brume');
    expect(within(tools).getByLabelText(/^Taille en mètres/)).toHaveValue('1,5');
    await user.clear(within(tools).getByLabelText(/^Nom du gabarit/));
    await user.type(within(tools).getByLabelText(/^Nom du gabarit/), 'Nuage');
    await user.click(within(tools).getByRole('checkbox', { name: 'Visible des joueurs' }));
    await user.click(within(tools).getByRole('button', { name: 'Enregistrer le gabarit' }));
    await waitFor(() =>
      expect(pageStatus()).toHaveTextContent(
        'Sphère de 1,5 m « Nuage » depuis C4 : 5 cases, modifié.',
      ),
    );
    expect(
      within(tools).queryByRole('button', { name: 'Enregistrer le gabarit' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Sélection' }));
    await user.click(gridCell('C4'));
    await user.click(
      within(screen.getByRole('list', { name: 'Éléments de la case C4' })).getByRole('button', {
        name: 'Modifier',
      }),
    );
    await user.click(gridCell('F4'));
    await waitFor(() =>
      expect(pageStatus()).toHaveTextContent(
        'Sphère de 1,5 m « Nuage » depuis F4 : 5 cases, modifié.',
      ),
    );
    expect(gridCell('C3')).not.toHaveAccessibleName(/gabarit/);
    expect(gridCell('F3')).toHaveAccessibleName(/gabarit Nuage/);

    await user.click(screen.getByRole('radio', { name: 'Sélection' }));
    await user.click(gridCell('F4'));
    await user.click(
      within(screen.getByRole('list', { name: 'Éléments de la case F4' })).getByRole('button', {
        name: 'Retirer',
        description: 'Gabarit : Sphère de 1,5 m « Nuage » depuis F4 : 5 cases',
      }),
    );
    await waitFor(() => expect(pageStatus()).toHaveTextContent('Gabarit retiré.'));
    expect(gridCell('F3')).not.toHaveAccessibleName(/gabarit/);
    router.dispose();
  });

  it('gives the drawn map the draft, the fog of each cell and the marks of the tools', async () => {
    const { result } = renderViewModel(useMapEditor, {
      path: '/campagnes/:campaignId/preparation/cartes/:mapId',
      initialEntry: mapEditorPath(GM_CAMPAIGN, GM_MAP),
    });
    await waitFor(() => expect(result.current.canvasMap).not.toBeNull());

    const canvas = result.current.canvasMap;
    expect(canvas?.cols).toBe(result.current.cols);
    expect(canvas?.cells.map(({ visibility }) => visibility)).toEqual(
      result.current.cellRows.flat().map(({ fog }) => fog),
    );
    expect(canvas?.cells[6 * result.current.cols + 5]?.decor).toContain('trap');

    act(() => result.current.toggleLayer('gm'));
    expect(result.current.canvasMap?.cells[6 * result.current.cols + 5]?.decor).not.toContain(
      'trap',
    );

    act(() => result.current.activateCell(2, 3));
    expect(result.current.canvasMarks).toContainEqual({ col: 2, row: 3, kind: 'selected' });

    act(() => result.current.setTool('wall'));
    act(() => result.current.activateCell(1, 1));
    expect(result.current.canvasMarks).toContainEqual({ col: 1, row: 1, kind: 'anchor' });
  });

  it('shows the focused cell under the drawn map while the keyboard grid has the focus', async () => {
    const user = userEvent.setup();
    const { router } = await openEditor();

    const cell = gridCell('C4');
    const label = cell.getAttribute('aria-label') ?? '';
    expect(screen.queryByText(label, { selector: 'p' })).not.toBeInTheDocument();
    act(() => cell.focus());
    expect(screen.getByText(label, { selector: 'p' })).toHaveAttribute('aria-hidden', 'true');

    await user.click(screen.getByRole('radio', { name: 'Mur' }));
    expect(screen.queryByText(label, { selector: 'p' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Carte' })).toBeInTheDocument();
    router.dispose();
  });

  it('hides a layer from the editor display', async () => {
    const user = userEvent.setup();
    const { router } = await openEditor();

    expect(gridCell('F7')).toHaveAccessibleName(/piège \(calque MJ\)/);
    await user.click(screen.getByRole('checkbox', { name: 'Calque MJ' }));
    expect(gridCell('F7')).not.toHaveAccessibleName(/piège/);
    router.dispose();
  });

  it('asks to reload when the map changed elsewhere', async () => {
    const user = userEvent.setup();
    const maps = createMockMapRepository(createMockTableState());
    const replaceMapGeometry = vi.fn(async () => {
      throw apiError(412);
    });
    const { router } = renderRoute(mapEditorPath(GM_CAMPAIGN, GM_MAP), {
      maps: { ...maps, replaceMapGeometry },
    });
    await screen.findByRole('heading', { level: 1, name: 'Carte : Galerie effondrée' }, LOAD);

    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    const alert = await screen.findByText(MAP_SAVE_CONFLICT);
    await waitFor(() => expect(alert).toHaveFocus());
    expect(replaceMapGeometry).toHaveBeenCalledWith(GM_MAP, expect.anything(), '"1"');
    await user.click(screen.getByRole('button', { name: 'Recharger' }));
    await waitFor(() => expect(pageStatus()).toHaveTextContent('Carte rechargée.'));
    expect(screen.queryByText(MAP_SAVE_CONFLICT)).not.toBeInTheDocument();
    router.dispose();
  });

  it('shows a map to the players and reports a refused background', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const { router } = renderRoute(`${campaignPreparationPath(GM_CAMPAIGN)}/carte`);
    await user.click(await screen.findByRole('button', { name: 'Créer une carte' }, LOAD));
    const dialog = await screen.findByRole('dialog', { name: 'Créer une carte' });
    await user.type(within(dialog).getByLabelText(/Nom de la carte/), 'Crypte');
    await user.click(within(dialog).getByRole('button', { name: 'Créer la carte' }));
    await screen.findByRole('heading', { level: 1, name: 'Carte : Crypte' }, LOAD);

    await user.click(screen.getByRole('button', { name: 'Afficher aux joueurs' }));
    await waitFor(() => expect(pageStatus()).toHaveTextContent('Crypte est affichée aux joueurs.'));
    expect(screen.getByText('Affichée aux joueurs')).toBeVisible();

    await user.upload(
      screen.getByLabelText('Envoyer un fond'),
      new File(['texte'], 'notes.txt', { type: 'text/plain' }),
    );
    expect(
      await screen.findByText('Format refusé : envoyez une image PNG, JPEG ou WebP.'),
    ).toBeVisible();
    router.dispose();
  });

  it('has no axe violation, in both palettes', async () => {
    const user = userEvent.setup();
    const { router } = await openEditor();

    await expectNoAxeViolationsInBothPalettes(document.body, { scope: 'page' });
    await user.click(screen.getByRole('radio', { name: 'Gabarit' }));
    await user.selectOptions(screen.getByLabelText('Forme'), 'Ligne');
    await expectNoAxeViolationsInBothPalettes(document.body, { scope: 'page' });
    router.dispose();
  });
});

describe('map editor pointer on the canvas', () => {
  async function renderEditor() {
    const rendered = renderViewModel(useMapEditor, {
      path: '/campagnes/:campaignId/preparation/cartes/:mapId',
      initialEntry: mapEditorPath(GM_CAMPAIGN, GM_MAP),
    });
    await waitFor(() => expect(rendered.result.current.canvasMap).not.toBeNull());
    return rendered;
  }

  function pointerOf(result: { current: ReturnType<typeof useMapEditor> }) {
    const pointer = result.current.canvasPointer;
    if (pointer === null) throw new Error('The wall or door pointer was expected.');
    return pointer;
  }

  function click(result: { current: ReturnType<typeof useMapEditor> }, x: number, y: number) {
    act(() => pointerOf(result).onPress({ x, y }));
    act(() => pointerOf(result).onRelease({ x, y }));
  }

  it('only takes the pointer with the wall and door tools', async () => {
    const { result } = await renderEditor();
    expect(result.current.canvasPointer).toBeNull();
    act(() => result.current.setTool('door'));
    expect(pointerOf(result).feedback({ x: 2.5, y: 3.1 })).toEqual({
      marker: { kind: 'edge', from: { x: 2, y: 3 }, to: { x: 3, y: 3 } },
      segment: null,
    });
    act(() => result.current.setTool('area'));
    expect(result.current.canvasPointer).toBeNull();
  });

  it('traces a chain of walls corner by corner, and ends it on the last corner', async () => {
    const { result } = await renderEditor();
    act(() => result.current.setTool('wall'));

    click(result, 2.1, 3.9);
    expect(result.current.wallChainActive).toBe(true);
    expect(pointerOf(result).active).toBe(true);
    expect(pointerOf(result).feedback({ x: 5.8, y: 4.6 })).toEqual({
      marker: { kind: 'vertex', at: { x: 6, y: 4 } },
      segment: { from: { x: 2, y: 4 }, to: { x: 6, y: 4 }, label: '4 cases, 6 m' },
    });

    click(result, 5.8, 4.6);
    click(result, 6.4, 6.2);
    expect(result.current.textView.walls).toEqual(
      expect.arrayContaining(['Mur de C4 à F4, côté sud', 'Mur de F5 à F6, côté est']),
    );
    expect(result.current.wallChainActive).toBe(true);

    click(result, 6, 6);
    expect(result.current.wallChainActive).toBe(false);
    expect(result.current.textView.walls).toHaveLength(4);
    expect(result.current.isDirty).toBe(true);
  });

  it('places a single wall by dragging from one corner to another', async () => {
    const { result } = await renderEditor();
    act(() => result.current.setTool('wall'));

    act(() => pointerOf(result).onPress({ x: 1.1, y: 0.9 }));
    expect(pointerOf(result).feedback({ x: 1.3, y: 4.2 }).segment).toEqual({
      from: { x: 1, y: 1 },
      to: { x: 1, y: 4 },
      label: '3 cases, 4,5 m',
    });
    act(() => pointerOf(result).onRelease({ x: 1.3, y: 4.2 }));

    expect(result.current.textView.walls).toContain('Mur de A2 à A4, côté est');
    expect(result.current.wallChainActive).toBe(false);
  });

  it('ends the chain with Escape, the right click or the button, without adding a wall', async () => {
    const { result } = await renderEditor();
    act(() => result.current.setTool('wall'));

    click(result, 3, 3);
    act(() => pointerOf(result).onCancel());
    expect(result.current.wallChainActive).toBe(false);

    click(result, 3, 3);
    act(() => result.current.endWallChain());
    expect(result.current.wallChainActive).toBe(false);
    expect(result.current.textView.walls).toHaveLength(2);
    expect(result.current.isDirty).toBe(false);
  });

  it('cuts a wall where a door is placed', async () => {
    const { result } = await renderEditor();
    expect(result.current.textView.walls).toContain('Mur de H1 à H3, côté est');
    act(() => result.current.setTool('door'));

    click(result, 8.1, 1.5);

    expect(result.current.textView.doors).toContain('Porte fermée de H2 à H2, côté est');
    expect(result.current.textView.walls).toEqual([
      'Mur de A1 à J1, côté nord',
      'Mur de H1 à H1, côté est',
      'Mur de H3 à H3, côté est',
    ]);
  });
});

describe('map editor painting on the canvas', () => {
  async function renderEditor() {
    const rendered = renderViewModel(useMapEditor, {
      path: '/campagnes/:campaignId/preparation/cartes/:mapId',
      initialEntry: mapEditorPath(GM_CAMPAIGN, GM_MAP),
    });
    await waitFor(() => expect(rendered.result.current.canvasMap).not.toBeNull());
    return rendered;
  }

  function stroke(
    result: { current: ReturnType<typeof useMapEditor> },
    cells: readonly [number, number][],
  ) {
    const paintOf = () => {
      const paint = result.current.canvasStroke;
      if (paint === null) throw new Error('The painting was expected.');
      return paint;
    };
    const [first, ...others] = cells;
    if (first === undefined) throw new Error('A stroke needs a cell.');
    act(() => paintOf().onStart({ col: first[0], row: first[1] }));
    for (const [col, row] of others) {
      act(() => paintOf().onEnter({ col, row }));
    }
    act(() => paintOf().onEnd());
  }

  function pendingCells(result: { current: ReturnType<typeof useMapEditor> }) {
    return result.current.canvasMarks
      .filter(({ kind }) => kind === 'pending')
      .map(({ col, row }) => cellName({ col, row }));
  }

  it('only paints with the area and fog tools', async () => {
    const { result } = await renderEditor();
    expect(result.current.canvasStroke).toBeNull();
    act(() => result.current.setTool('area'));
    expect(result.current.canvasStroke).not.toBeNull();
    act(() => result.current.setTool('fog'));
    expect(result.current.canvasStroke).not.toBeNull();
    act(() => result.current.setTool('wall'));
    expect(result.current.canvasStroke).toBeNull();
  });

  it('adds the crossed cells, and removes them when the stroke starts on a chosen cell', async () => {
    const { result } = await renderEditor();
    act(() => result.current.setTool('area'));

    stroke(result, [
      [1, 1],
      [2, 1],
      [3, 1],
    ]);
    expect(result.current.pendingCount).toBe(3);
    expect(pendingCells(result)).toEqual(['B2', 'C2', 'D2']);

    stroke(result, [
      [1, 2],
      [1, 3],
    ]);
    expect(result.current.pendingCount).toBe(5);

    stroke(result, [
      [2, 1],
      [3, 1],
      [4, 1],
    ]);
    expect(pendingCells(result)).toEqual(['B2', 'B3', 'B4']);

    stroke(result, [[1, 3]]);
    expect(pendingCells(result)).toEqual(['B2', 'B3']);
  });

  it('turns the painted cells into an area', async () => {
    const { result } = await renderEditor();
    act(() => result.current.setTool('area'));

    stroke(result, [
      [0, 6],
      [1, 6],
    ]);
    act(() => result.current.setAreaName('Puits'));
    act(() => result.current.addArea());

    expect(result.current.textView.areas).toContain('Zone Puits : 2 cases');
    expect(result.current.pendingCount).toBe(0);
  });

  it('reveals the painted cells to the players', async () => {
    const { result } = await renderEditor();
    act(() => result.current.setTool('fog'));
    const before = (result.current.cellRows[7] ?? []).slice(7).map(({ fog }) => fog);
    expect(before).not.toEqual(['visible', 'visible', 'visible']);

    stroke(result, [
      [9, 7],
      [8, 7],
      [7, 7],
    ]);
    act(() => result.current.applyFog('reveal'));

    await waitFor(() => expect(result.current.pendingCount).toBe(0));
    const bottomRow = result.current.cellRows[7] ?? [];
    expect(bottomRow.slice(7).map(({ fog }) => fog)).toEqual(['visible', 'visible', 'visible']);
  });

  it('moves a token by dragging it, and keeps the click on a cell', async () => {
    const { result } = await renderEditor();
    act(() => result.current.setTool('token'));

    act(() => result.current.canvasStroke?.onStart({ col: 6, row: 4 }));
    act(() => result.current.canvasStroke?.onEnter({ col: 7, row: 4 }));
    act(() => result.current.canvasStroke?.onEnter({ col: 7, row: 5 }));
    expect(result.current.canvasMarks).toEqual(
      expect.arrayContaining([
        { col: 6, row: 4, kind: 'anchor' },
        { col: 7, row: 5, kind: 'selected' },
      ]),
    );
    act(() => result.current.canvasStroke?.onEnd());

    await waitFor(() => expect(result.current.textView.tokens).toContain('Gorak, case H6'));
    expect(result.current.canvasMarks.filter(({ kind }) => kind === 'anchor')).toEqual([]);

    stroke(result, [[7, 5]]);
    expect(result.current.movingTokenId).not.toBe('');
  });

  it('does not move anything when the drag starts on an empty cell', async () => {
    const { result } = await renderEditor();
    act(() => result.current.setTool('token'));
    const before = result.current.textView.tokens;

    stroke(result, [
      [0, 7],
      [1, 7],
    ]);

    expect(result.current.textView.tokens).toEqual(before);
    expect(result.current.movingTokenId).toBe('');
  });

  it('measures while dragging, and keeps the last distance', async () => {
    const { result } = await renderEditor();
    act(() => result.current.setTool('measure'));

    act(() => result.current.canvasStroke?.onStart({ col: 0, row: 0 }));
    act(() => result.current.canvasStroke?.onEnter({ col: 2, row: 1 }));
    expect(result.current.measurement).toBe('De A1 à C2 : 2 cases, soit 3 m.');
    act(() => result.current.canvasStroke?.onEnter({ col: 3, row: 2 }));
    act(() => result.current.canvasStroke?.onEnd());

    expect(result.current.measurement).toBe('De A1 à D3 : 3 cases, soit 4,5 m.');
  });

  it('forgets a stroke in progress when the tool changes', async () => {
    const { result } = await renderEditor();
    act(() => result.current.setTool('fog'));
    act(() => result.current.canvasStroke?.onStart({ col: 2, row: 2 }));
    act(() => result.current.setTool('area'));
    act(() => result.current.canvasStroke?.onEnter({ col: 3, row: 2 }));
    expect(result.current.pendingCount).toBe(0);
  });
});
