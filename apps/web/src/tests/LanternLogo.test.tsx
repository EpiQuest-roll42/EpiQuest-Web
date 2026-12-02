import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LanternLogo } from '../components/LanternLogo';

describe('LanternLogo', () => {
  it('is hidden from screen readers and never receives the focus: the name is written next to it', () => {
    const { container } = render(<LanternLogo />);

    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
  });

  it('takes the color of the text, so it shows on light and dark backgrounds', () => {
    const { container } = render(<LanternLogo />);

    const colors = [...container.querySelectorAll('path')].flatMap((path) =>
      ['fill', 'stroke'].map((attribute) => path.getAttribute(attribute)).filter(Boolean),
    );
    expect(new Set(colors)).toEqual(new Set(['currentColor']));
    expect(container.innerHTML).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it('draws the flame with its own class, colored by --brand-flame', () => {
    const { container } = render(<LanternLogo />);

    expect(container.querySelectorAll('.lantern-logo__flame')).toHaveLength(1);
  });

  it('keeps the class given by the screen, to size it', () => {
    const { container } = render(<LanternLogo className="logo-de-la-barre" />);

    expect(container.querySelector('svg')).toHaveClass('lantern-logo', 'logo-de-la-barre');
  });
});
