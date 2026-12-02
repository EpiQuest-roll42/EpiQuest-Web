import { Moon, Sun } from 'lucide-react';
import { Button } from './Button';

export interface ThemeToggleProps {
  isTablePalette: boolean;
  onToggle: () => void;
  className?: string;
}

export function ThemeToggle({ isTablePalette, onToggle, className }: ThemeToggleProps) {
  return (
    <Button
      variant="secondary"
      icon={isTablePalette ? Moon : Sun}
      label="Palette table de jeu"
      pressed={isTablePalette}
      onClick={onToggle}
      className={['theme-toggle', className].filter(Boolean).join(' ')}
    />
  );
}
