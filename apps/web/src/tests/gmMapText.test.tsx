import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { templateLabel } from '../viewModels/mapEditor';
import { renderRoute } from './renderRoute';

const LOAD = { timeout: 5_000 };

async function openTextView() {
  const user = userEvent.setup();
  const rendered = renderRoute(`/campagnes/${MOCK_DEMO_IDS.gameMasterCampaign}`);
  await screen.findByRole('heading', { level: 1, name: 'La Mine perdue' }, LOAD);
  await user.click(await screen.findByText('Vue texte de la carte', undefined, LOAD));
  const details = screen.getByText('Vue texte de la carte').closest('details');
  if (details === null) throw new Error('The text view is missing.');
  return { ...rendered, user, view: details };
}

describe('template label', () => {
  it('describes the shape, the origin and the covered cells', () => {
    expect(
      templateLabel(
        { shape: 'sphere', sizeMeters: 6, origin: { x: 2.5, y: 3.5 } },
        'Nuage',
        12,
        false,
      ),
    ).toBe('Sphère de 6 m « Nuage » depuis C4 : 12 cases (réservé au MJ)');
    expect(
      templateLabel(
        { shape: 'cone', sizeMeters: 4.5, origin: { x: 0, y: 0 }, directionDegrees: 90 },
        null,
        1,
        true,
      ),
    ).toBe('Cône de 4,5 m depuis A1 vers 90° : 1 case');
  });
});

describe('GM text view of the map', { timeout: 20_000 }, () => {
  it('lists the zones, the doors and the fog, secrets included for the GM', async () => {
    const { router, view } = await openTextView();

    expect(within(view).getByText(/^Galerie principale : 64 cases, pions : /)).toBeInTheDocument();
    expect(
      within(view).getByText(/^Réserve secrète \(réservée au MJ\) : 6 cases/),
    ).toBeInTheDocument();
    expect(within(view).getByText('Porte secrète fermée de H4 à H4, côté est')).toBeInTheDocument();
    expect(
      within(view).getByText(/^64 cases visibles des joueurs, 0 explorée, 16 cachées\.$/),
    ).toBeInTheDocument();
    expect(within(view).getByText('Aucun gabarit.')).toBeInTheDocument();
    expect(
      within(view).getByText('Aucun déplacement ni porte ouverte pour le moment.'),
    ).toBeInTheDocument();
    router.dispose();
  });

  it('gives the distances from the chosen token', async () => {
    const { router, user, view } = await openTextView();

    await user.selectOptions(within(view).getByLabelText('Pion choisi'), 'Gorak (G5)');
    expect(within(view).getByText(/case C4 : à 4 cases, 6 m$/)).toBeInTheDocument();
    expect(
      within(view).queryByLabelText('Déplacer le pion choisi vers la case'),
    ).not.toBeInTheDocument();
    router.dispose();
  });
});
