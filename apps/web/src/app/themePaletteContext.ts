import { createContext } from 'react';
import type { ThemePreferenceScreenState } from '../viewModels/useThemePreference';

export const ThemePaletteContext = createContext<ThemePreferenceScreenState | null>(null);
