import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ThemeToggle } from '../components/ThemeToggle';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';

describe('ThemeToggle', () => {
  it('shows a sun and is not pressed in the light palette', () => {
    render(<ThemeToggle isTablePalette={false} onToggle={() => {}} />);

    const button = screen.getByRole('button', { name: 'Palette table de jeu' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button.querySelector('svg.lucide-sun')).toBeInTheDocument();
    expect(button.querySelector('svg.lucide-moon')).not.toBeInTheDocument();
  });

  it('shows a moon and is pressed in the game-table palette', () => {
    render(<ThemeToggle isTablePalette onToggle={() => {}} />);

    const button = screen.getByRole('button', { name: 'Palette table de jeu' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button.querySelector('svg.lucide-moon')).toBeInTheDocument();
    expect(button.querySelector('svg.lucide-sun')).not.toBeInTheDocument();
  });

  it('keeps the same accessible name in both states, the state being carried by aria-pressed', () => {
    const { rerender } = render(<ThemeToggle isTablePalette={false} onToggle={() => {}} />);
    const button = screen.getByRole('button', { name: 'Palette table de jeu' });

    rerender(<ThemeToggle isTablePalette onToggle={() => {}} />);

    expect(screen.getByRole('button', { name: 'Palette table de jeu' })).toBe(button);
  });

  it('hides its icon from screen readers, which read the name and the state', () => {
    render(<ThemeToggle isTablePalette={false} onToggle={() => {}} />);

    const icon = screen.getByRole('button').querySelector('svg');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
  });

  it('asks for the other palette with a click, Enter and Space', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(<ThemeToggle isTablePalette={false} onToggle={onToggle} />);
    const button = screen.getByRole('button', { name: 'Palette table de jeu' });

    await user.click(button);
    button.focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');

    expect(onToggle).toHaveBeenCalledTimes(3);
  });

  it('keeps the classes given by the screen, to place it', () => {
    render(<ThemeToggle isTablePalette={false} onToggle={() => {}} className="pied-de-page" />);

    expect(screen.getByRole('button')).toHaveClass('button', 'theme-toggle', 'pied-de-page');
  });

  it('has no axe violations in both states and both palettes', async () => {
    const { container, rerender } = render(
      <ThemeToggle isTablePalette={false} onToggle={() => {}} />,
    );
    await expectNoAxeViolationsInBothPalettes(container);

    rerender(<ThemeToggle isTablePalette onToggle={() => {}} />);
    await expectNoAxeViolationsInBothPalettes(container);
  });
});
