import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JoinCampaignView } from '../views/JoinCampaignView';
import {
  CODE_STEP_MESSAGE,
  INVITATION_NOT_FOUND_MESSAGE,
  PREVIEW_STEP_MESSAGE,
  useJoinCampaign,
  type JoinCampaignScreenState,
} from '../viewModels/useJoinCampaign';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';

vi.mock('../viewModels/useJoinCampaign', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../viewModels/useJoinCampaign')>()),
  useJoinCampaign: vi.fn(),
}));

const mockedUseJoinCampaign = vi.mocked(useJoinCampaign);

const preview = {
  campaignName: 'Le Bastion des Marées',
  gm: { id: '00000000-0000-4000-8300-000000000001', username: 'CapitaineAzur' },
  playerCount: 3,
};

function codeStep(overrides: Partial<JoinCampaignScreenState> = {}): JoinCampaignScreenState {
  return {
    invitationCode: '7KQ2M-9XMAT',
    setInvitationCode: vi.fn(),
    invitationCodeError: null,
    formError: null,
    preview: null,
    isChecking: false,
    isJoining: false,
    focusRequest: null,
    statusMessage: '',
    check: vi.fn(),
    join: vi.fn(),
    cancel: vi.fn(),
    ...overrides,
  };
}

function previewStep(overrides: Partial<JoinCampaignScreenState> = {}): JoinCampaignScreenState {
  return codeStep({ preview, statusMessage: PREVIEW_STEP_MESSAGE, ...overrides });
}

function renderView(state: JoinCampaignScreenState) {
  mockedUseJoinCampaign.mockReturnValue(state);
  const rendered = render(<JoinCampaignView />);
  return {
    ...rendered,
    show(next: JoinCampaignScreenState) {
      mockedUseJoinCampaign.mockReturnValue(next);
      rendered.rerender(<JoinCampaignView />);
    },
  };
}

function codeField() {
  return screen.getByRole('textbox', { name: /Code d\'invitation/ });
}

function pageStatus() {
  return screen
    .getAllByRole('status')
    .find((status) => !status.parentElement?.classList.contains('button'));
}

beforeEach(() => {
  mockedUseJoinCampaign.mockReset();
});

describe('JoinCampaignView', () => {
  describe('code step', () => {
    it('shows the prefilled code field with its format, and a Vérifier button', () => {
      renderView(codeStep());

      expect(
        screen.getByRole('heading', { level: 1, name: 'Rejoindre une campagne' }),
      ).toBeVisible();
      expect(codeField()).toHaveValue('7KQ2M-9XMAT');
      expect(codeField()).toBeRequired();
      expect(codeField()).toHaveAccessibleDescription('Format : 7KQ2M-9XMAT');
      expect(screen.getByRole('button', { name: 'Vérifier' })).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Rejoindre' })).not.toBeInTheDocument();
    });

    it('passes what is typed to the ViewModel and checks with Enter', async () => {
      const user = userEvent.setup();
      const state = codeStep({ invitationCode: '' });
      renderView(state);

      await user.type(codeField(), 'a');
      await user.keyboard('{Enter}');

      expect(state.setInvitationCode).toHaveBeenCalledWith('a');
      expect(state.check).toHaveBeenCalledTimes(1);
    });

    it('ties the error to the field, which takes the focus', () => {
      renderView(
        codeStep({
          invitationCodeError: INVITATION_NOT_FOUND_MESSAGE,
          focusRequest: { target: 'invitationCode' },
        }),
      );

      expect(codeField()).toHaveAttribute('aria-invalid', 'true');
      expect(codeField()).toHaveAccessibleDescription(
        `Format : 7KQ2M-9XMAT ${INVITATION_NOT_FOUND_MESSAGE}`,
      );
      expect(codeField()).toHaveFocus();
    });

    it('moves the focus to the message of the form', () => {
      renderView(
        codeStep({
          formError: 'Trop de tentatives, réessayez plus tard.',
          focusRequest: { target: 'form' },
        }),
      );

      expect(screen.getByRole('alert')).toHaveTextContent('Trop de tentatives');
      expect(screen.getByRole('alert')).toHaveFocus();
    });

    it('does not move the focus when the screen opens', () => {
      renderView(codeStep());

      expect(document.body).toHaveFocus();
      expect(pageStatus()).toHaveTextContent('');
    });

    it('has no axe violation', async () => {
      const { container } = renderView(codeStep({ invitationCodeError: 'Erreur' }));

      await expectNoAxeViolationsInBothPalettes(container);
    });
  });

  describe('preview step', () => {
    it('shows the campaign, its game master and its players, with Rejoindre and Annuler', async () => {
      const user = userEvent.setup();
      const state = previewStep();
      renderView(state);

      const region = screen.getByRole('region', { name: 'Le Bastion des Marées' });
      expect(
        within(region)
          .getAllByRole('term')
          .map((term) => term.textContent),
      ).toEqual(['MJ', 'Joueurs']);
      expect(
        within(region)
          .getAllByRole('definition')
          .map((definition) => definition.textContent),
      ).toEqual(['CapitaineAzur', '3 joueurs']);
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Rejoindre' }));
      await user.click(screen.getByRole('button', { name: 'Annuler' }));
      expect(state.join).toHaveBeenCalledTimes(1);
      expect(state.cancel).toHaveBeenCalledTimes(1);
    });

    it.each([
      [0, "Aucun joueur pour l'instant"],
      [1, '1 joueur'],
    ])('writes %i player(s) in words', (playerCount, label) => {
      renderView(previewStep({ preview: { ...preview, playerCount } }));

      expect(screen.getByText(label)).toBeVisible();
    });

    it('marks Rejoindre as busy and Annuler as unavailable while joining', () => {
      renderView(previewStep({ isJoining: true }));

      expect(screen.getByRole('button', { name: 'Rejoindre' })).toHaveAttribute(
        'aria-busy',
        'true',
      );
      expect(screen.getByRole('button', { name: 'Annuler' })).toBeDisabled();
    });

    it('has no axe violation', async () => {
      const { container } = renderView(previewStep());

      await expectNoAxeViolationsInBothPalettes(container);
    });
  });

  describe('step change', () => {
    it('moves the focus to the preview title and announces the new step', () => {
      const { show } = renderView(codeStep());

      show(previewStep());

      expect(
        screen.getByRole('heading', { level: 2, name: 'Le Bastion des Marées' }),
      ).toHaveFocus();
      expect(pageStatus()).toHaveTextContent(PREVIEW_STEP_MESSAGE);
    });

    it('brings the focus back to the code field on cancel and announces it', () => {
      const { show } = renderView(codeStep());
      show(previewStep());

      show(codeStep({ statusMessage: CODE_STEP_MESSAGE }));

      expect(codeField()).toHaveFocus();
      expect(pageStatus()).toHaveTextContent(CODE_STEP_MESSAGE);
    });

    it('keeps the focus where it is while the step stays the same', () => {
      const { show } = renderView(codeStep());
      show(previewStep());
      const rejoindre = screen.getByRole('button', { name: 'Rejoindre' });
      rejoindre.focus();

      show(previewStep({ isJoining: true }));

      expect(rejoindre).toHaveFocus();
    });
  });
});
