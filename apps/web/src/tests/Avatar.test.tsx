import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Avatar } from '../components/Avatar';

describe('Avatar', () => {
  it('shows the initials of the name, hidden from assistive technologies', () => {
    const { container } = render(<Avatar name="Aldérick Fendlebrume" />);

    const avatar = container.firstElementChild;
    expect(avatar).toHaveTextContent('AF');
    expect(avatar).toHaveAttribute('aria-hidden', 'true');
    expect(avatar).toHaveClass('avatar', 'avatar--medium', 'avatar--accent');
  });

  it('takes a size and a tone', () => {
    const { container } = render(<Avatar name="Mira" size="large" tone="ally" className="extra" />);

    expect(container.firstElementChild).toHaveTextContent('MI');
    expect(container.firstElementChild).toHaveClass('avatar--large', 'avatar--ally', 'extra');
  });
});
