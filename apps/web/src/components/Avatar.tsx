import { tokenInitials } from './tokenLabels';

export type AvatarSize = 'small' | 'medium' | 'large';
export type AvatarTone = 'accent' | 'ally';

export interface AvatarProps {
  name: string;
  size?: AvatarSize;
  tone?: AvatarTone;
  className?: string;
}

export function Avatar({ name, size = 'medium', tone = 'accent', className }: AvatarProps) {
  const classes = ['avatar', `avatar--${size}`, `avatar--${tone}`, className]
    .filter(Boolean)
    .join(' ');
  return (
    <span className={classes} aria-hidden="true">
      {tokenInitials(name)}
    </span>
  );
}
