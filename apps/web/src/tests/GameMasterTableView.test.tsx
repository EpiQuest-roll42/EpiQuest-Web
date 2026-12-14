import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { activeCombatId } from '../viewModels/useGameMasterTable';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { renderRoute } from './renderRoute';

const TABLE_PATH = `/campagnes/${MOCK_DEMO_IDS.gameMasterCampaign}`;
const LOAD_TIMEOUT = { timeout: 5_000 };

async function renderTable() {
  const rendered = renderRoute(TABLE_PATH);
  await screen.findByRole('heading', { level: 1, name: 'La Mine perdue' }, LOAD_TIMEOUT);
  return { ...rendered, user: userEvent.setup() };
}

function pageStatus(): HTMLElement {
  const status = document.querySelector<HTMLElement>('main > p[role="status"]');
  if (status === null) throw new Error('The status region of the page is missing.');
  return status;
}

async function initiative(): Promise<HTMLElement> {
  const list = await screen.findByRole('list', { name: /Initiative/ }, LOAD_TIMEOUT);
  await within(list).findByText('Arwen', undefined, LOAD_TIMEOUT);
  return list;
}

describe('activeCombatId', () => {
  it('keeps the combat of the latest start and forgets it after its end', () => {
    const start = { type: 'combatStart', combatId: 'combat-1' } as const;
    const end = { type: 'combatEnd', combatId: 'combat-1' } as const;

    expect(activeCombatId([start] as never)).toBe('combat-1');
    expect(activeCombatId([end, start] as never)).toBeNull();
    expect(activeCombatId([])).toBeNull();
  });
});

describe('GameMasterView at the table', () => {
  it('shows the session, the initiative with AC and HP, and the hidden creatures', async () => {
    await renderTable();

    expect(await screen.findByText('Séance 3 · Vue MJ', undefined, LOAD_TIMEOUT)).toBeVisible();
    const list = await initiative();
    const gorak = within(list).getByText('Gorak').closest('li');
    expect(gorak).toHaveAttribute('aria-current', 'step');
    expect(within(gorak as HTMLElement).getByText('39 PV sur 59')).toBeInTheDocument();
    const rat = within(list).getByText('Rat des cendres').closest('li');
    expect(within(rat as HTMLElement).getByText('Caché aux joueurs')).toBeVisible();
    expect(screen.getByRole('button', { name: "Ouvrir l'écran de table" })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Préparer la campagne' })).toHaveAttribute(
      'href',
      `${TABLE_PATH}/preparation`,
    );
  });

  it('shows the GM-only journal entries and documents', async () => {
    await renderTable();
    await initiative();

    expect(await screen.findAllByText('MJ seulement', undefined, LOAD_TIMEOUT)).not.toHaveLength(0);
    const journal = screen.getByRole('region', { name: 'Journal de la partie' });
    expect(within(journal).getByRole('group', { name: 'Journal de la partie' })).toHaveAttribute(
      'tabindex',
      '0',
    );
    expect(
      within(journal).getByRole('heading', { level: 3, name: /^Round 3 · Tour de Gorak/ }),
    ).toBeVisible();
    const arwenTurn = within(journal).getByRole('list', { name: /^Round 3 · Tour de Arwen/ });
    expect(within(arwenTurn).getByText('Arwen · Arc de guerre')).toBeVisible();
    expect(
      within(arwenTurn).getByText(
        'Gorak : touché (16 contre CA 11), 9 dégâts perforants, PV 48 → 39',
      ),
    ).toBeVisible();
    const documents = screen.getByRole('region', { name: 'Documents' });
    expect(within(documents).getByText('Caché aux joueurs')).toBeVisible();
  });

  it('rolls a hidden roll that only the game master sees', async () => {
    const { user } = await renderTable();
    await initiative();
    const journal = screen.getByRole('region', { name: 'Journal de la partie' });
    const hiddenBefore = within(journal).queryAllByText('jet caché (MJ)').length;
    const expression = screen.getByRole('textbox', { name: 'Expression' });

    await user.clear(expression);
    await user.type(expression, '1d20+3');
    await user.click(screen.getByRole('radio', { name: 'Caché' }));
    await user.click(screen.getByRole('button', { name: 'Lancer' }));

    const last = await screen.findByRole('group', { name: 'Dernier jet' }, LOAD_TIMEOUT);
    expect(within(last).getByText('1d20+3')).toBeVisible();
    expect(pageStatus()).toHaveTextContent(/jet caché \(MJ\)\.$/);
    await waitFor(() =>
      expect(within(journal).queryAllByText('jet caché (MJ)')).toHaveLength(hiddenBefore + 1),
    );
    const line = within(journal)
      .getByText(/1d20\+3/)
      .closest('li[data-kind]');
    expect(line).not.toBeNull();
    expect(within(line as HTMLElement).getByText('jet caché (MJ)')).toBeVisible();
    expect(within(line as HTMLElement).getByText('MJ seulement')).toBeVisible();
  });

  it('advances the turn and announces who plays', async () => {
    const { user } = await renderTable();
    const list = await initiative();

    await user.click(screen.getByRole('button', { name: 'Tour suivant' }));

    await waitFor(() => expect(pageStatus()).toHaveTextContent(/^Round \d+ : au tour de .+\.$/));
    await waitFor(() =>
      expect(within(list).getByText('Gorak').closest('li')).not.toHaveAttribute('aria-current'),
    );
  });

  it('proposes a monster attack, then applies it once the GM validates it', async () => {
    const { user } = await renderTable();
    await initiative();
    const act = screen.getByRole('region', { name: 'Faire agir une créature' });
    const turn = within(act).getByRole('form', { name: 'Tour de Gorak' });

    await user.selectOptions(within(turn).getByRole('combobox', { name: 'Cible' }), 'Arwen');
    await user.click(within(turn).getByRole('button', { name: "Proposer l'action" }));

    const pending = screen.getByRole('region', { name: 'Actions en attente de validation' });
    const apply = await within(pending).findByRole('button', { name: 'Appliquer' }, LOAD_TIMEOUT);
    expect(apply).toHaveAccessibleDescription(/^Gorak · /);
    expect(within(pending).getByText(/^Attaque 1d20\+\d+ = \d+ contre CA 14/)).toBeVisible();
    expect(within(pending).getByText(/^PV 24 → \d+$/)).toBeVisible();

    await user.click(apply);

    await waitFor(() => expect(pageStatus()).toHaveTextContent('Action appliquée.'));
    expect(within(pending).getByText(/Aucune action à valider/)).toBeVisible();
  });

  it('blocks the next turn until the pending action is validated', async () => {
    const { user } = await renderTable();
    const list = await initiative();
    const act = screen.getByRole('region', { name: 'Faire agir une créature' });
    expect(within(act).queryByRole('form', { name: 'Réaction' })).not.toBeInTheDocument();
    const turn = within(act).getByRole('form', { name: 'Tour de Gorak' });

    await user.click(within(turn).getByRole('button', { name: "Proposer l'action" }));
    const pending = screen.getByRole('region', { name: 'Actions en attente de validation' });
    const apply = await within(pending).findByRole('button', { name: 'Appliquer' }, LOAD_TIMEOUT);
    const nextTurn = screen.getByRole('button', { name: 'Tour suivant' });
    expect(nextTurn).toHaveAccessibleDescription(
      'Validez ou annulez les actions en attente avant de passer au tour suivant.',
    );

    await user.click(nextTurn);
    await waitFor(() => expect(pageStatus()).toHaveTextContent(/^Validez ou annulez/));
    expect(within(list).getByText('Gorak').closest('li')).toHaveAttribute('aria-current', 'step');

    await user.click(apply);
    await waitFor(() => expect(nextTurn).not.toHaveAccessibleDescription());
  });

  it('shows the effects in the initiative and rolls a start of turn effect', async () => {
    const { user } = await renderTable();
    const list = await initiative();
    await user.click(screen.getByRole('button', { name: 'Ajouter un effet' }));
    const dialog = await screen.findByRole('dialog', { name: 'Ajouter un effet' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Borin' }));
    await user.click(within(dialog).getByRole('radio', { name: 'Un effet libre' }));
    await user.type(within(dialog).getByRole('textbox', { name: /Nom de l'effet/ }), 'En feu');
    await user.selectOptions(
      within(dialog).getByLabelText('Déclenchement'),
      'Début du tour de la cible',
    );
    await user.type(within(dialog).getByRole('textbox', { name: 'Dés' }), '1d4');
    await user.selectOptions(within(dialog).getByLabelText('Type de dégâts'), 'fire');
    await user.type(within(dialog).getByRole('textbox', { name: /Durée en rounds/ }), '2');
    await user.click(within(dialog).getByRole('button', { name: "Appliquer l'effet" }));
    const pending = screen.getByRole('region', { name: 'Actions en attente de validation' });
    await user.click(
      await within(pending).findByRole('button', { name: 'Appliquer' }, LOAD_TIMEOUT),
    );

    const borin = within(list).getByText('Borin').closest('li') as HTMLElement;
    const effects = await within(borin).findByRole(
      'list',
      { name: 'Effets sur Borin' },
      LOAD_TIMEOUT,
    );
    expect(within(effects).getByText('En feu · 2 rounds')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Tour suivant' }));

    await waitFor(() =>
      expect(pageStatus()).toHaveTextContent(
        /^Round \d+ : au tour de Borin\. À valider : En feu sur Borin\.$/,
      ),
    );
    const burning = await within(pending).findByRole(
      'heading',
      { name: 'Effet de tour · En feu' },
      LOAD_TIMEOUT,
    );
    expect(burning).toBeVisible();
    expect(within(pending).getByText(/^Dégâts \d+ \(feu\)$/)).toBeVisible();
  });

  it('changes the damage of a pending action before applying it', async () => {
    const { user } = await renderTable();
    await initiative();
    const act = screen.getByRole('region', { name: 'Faire agir une créature' });
    await user.selectOptions(within(act).getByRole('combobox', { name: 'Cible' }), 'Borin');
    await user.click(within(act).getByRole('button', { name: "Proposer l'action" }));
    const pending = screen.getByRole('region', { name: 'Actions en attente de validation' });

    await user.click(
      await within(pending).findByRole('button', { name: 'Modifier' }, LOAD_TIMEOUT),
    );
    const dialog = await screen.findByRole('dialog');
    const damage = within(dialog).getByRole('textbox', { name: 'Dégâts infligés à Borin' });
    await user.clear(damage);
    await user.type(damage, 'abc');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer la modification' }));
    expect(await within(dialog).findByText('Saisissez des dégâts entre 0 et 999.')).toBeVisible();

    await user.clear(damage);
    await user.type(damage, '3');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer la modification' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(within(pending).getByText('Modifié par le MJ')).toBeVisible();
  });

  it('cancels a pending action', async () => {
    const { user } = await renderTable();
    await initiative();
    const act = screen.getByRole('region', { name: 'Faire agir une créature' });
    await user.click(within(act).getByRole('button', { name: "Proposer l'action" }));
    const pending = screen.getByRole('region', { name: 'Actions en attente de validation' });

    await user.click(await within(pending).findByRole('button', { name: 'Annuler' }, LOAD_TIMEOUT));

    await waitFor(() => expect(pageStatus()).toHaveTextContent('Action annulée.'));
  });

  it('asks for targets and a name before proposing a free effect', async () => {
    const { user } = await renderTable();
    await initiative();

    await user.click(screen.getByRole('button', { name: 'Ajouter un effet' }));
    const dialog = await screen.findByRole('dialog', { name: 'Ajouter un effet' });
    const submit = () =>
      user.click(within(dialog).getByRole('button', { name: "Appliquer l'effet" }));
    await submit();
    const targets = within(dialog).getByRole('group', { name: 'Cibles' });
    expect(targets).toHaveAccessibleDescription('Choisissez au moins une cible.');
    await waitFor(() => expect(within(targets).getAllByRole('checkbox')[0]).toHaveFocus());

    await user.click(within(targets).getByRole('checkbox', { name: 'Gorak' }));
    await user.click(within(dialog).getByRole('radio', { name: 'Un effet libre' }));
    await submit();
    const name = within(dialog).getByRole('textbox', { name: /Nom de l'effet/ });
    expect(name).toHaveAccessibleDescription(/Donnez un nom à l’effet\./);
    await waitFor(() => expect(name).toHaveFocus());

    await user.type(name, 'En feu');
    await user.selectOptions(within(dialog).getByLabelText('Type de dégâts'), 'fire');
    await submit();
    const dice = within(dialog).getByRole('textbox', { name: 'Dés' });
    expect(dice).toHaveAccessibleDescription(/Saisissez les dés des dégâts/);

    await user.type(dice, '1d4');
    await user.selectOptions(
      within(dialog).getByLabelText('Déclenchement'),
      'Début du tour de la cible',
    );
    await user.type(within(dialog).getByRole('textbox', { name: /Durée en rounds/ }), '2');
    await user.click(
      within(dialog).getByRole('checkbox', { name: 'Cacher cet effet aux joueurs' }),
    );
    await submit();

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const pending = screen.getByRole('region', { name: 'Actions en attente de validation' });
    expect(
      await within(pending).findByText('Effet : En feu, 2 rounds (caché aux joueurs)'),
    ).toBeVisible();
  });

  it('proposes an SRD condition on several targets', async () => {
    const { user } = await renderTable();
    await initiative();

    await user.click(screen.getByRole('button', { name: 'Ajouter un effet' }));
    const dialog = await screen.findByRole('dialog', { name: 'Ajouter un effet' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Gorak' }));
    await user.click(within(dialog).getByRole('checkbox', { name: /Arwen/ }));
    await user.click(within(dialog).getByRole('button', { name: "Appliquer l'effet" }));
    expect(await within(dialog).findByText('Choisissez un état.')).toBeVisible();
    await waitFor(() => expect(within(dialog).getByLabelText('État')).toHaveFocus());

    await user.selectOptions(within(dialog).getByLabelText('État'), 'Étourdi');
    await user.click(within(dialog).getByRole('button', { name: "Appliquer l'effet" }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const pending = screen.getByRole('region', { name: 'Actions en attente de validation' });
    expect(await within(pending).findAllByText('Effet : Étourdi')).toHaveLength(2);
  });

  it('reveals a hidden document', async () => {
    const { user } = await renderTable();
    await initiative();
    const documents = screen.getByRole('region', { name: 'Documents' });
    const hiddenTitle = within(documents).getByText('Caché aux joueurs').closest('li');

    await user.click(within(hiddenTitle as HTMLElement).getByRole('button', { name: 'Révéler' }));

    await waitFor(() => expect(pageStatus()).toHaveTextContent(/^Document révélé : .+\.$/));
    await waitFor(() =>
      expect(within(documents).queryByText('Caché aux joueurs')).not.toBeInTheDocument(),
    );
  });

  it('sends a player to the player game screen', async () => {
    const { router } = renderRoute(`/campagnes/${MOCK_DEMO_IDS.playerCampaign}`);

    await screen.findByRole('heading', { level: 1, name: 'Les Brumes du Nord' }, LOAD_TIMEOUT);
    expect(router.state.location.pathname).toBe(
      `/campagnes/${MOCK_DEMO_IDS.playerCampaign}/partie`,
    );
    router.dispose();
  });

  it('has no axe violations, in both palettes', async () => {
    const { router } = await renderTable();
    await initiative();

    await expectNoAxeViolationsInBothPalettes(document.body, { scope: 'page' });
    router.dispose();
  });
});
