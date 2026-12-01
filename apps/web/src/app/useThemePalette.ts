import { useContext } from 'react';
import { ThemePaletteContext } from './themePaletteContext';
import type { ThemePreferenceScreenState } from '../viewModels/useThemePreference';

export function useThemePalette(): ThemePreferenceScreenState {
  const palette = useContext(ThemePaletteContext);
  if (palette === null) {
    throw new Error('La palette doit être fournie par ThemePreferenceLayout.');
  }
  return palette;
}
