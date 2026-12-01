import { useEffect } from 'react';
import { Outlet } from 'react-router';
import { useThemePreference } from '../../viewModels/useThemePreference';
import { ThemePaletteContext } from '../themePaletteContext';
import { applyThemePreference } from '../themePreferenceDom';
import { useThemePreferenceStorage } from '../useThemePreferenceStorage';

export function ThemePreferenceLayout() {
  const { storage, initialPreference } = useThemePreferenceStorage();
  const themePreference = useThemePreference(storage, { initialPreference });
  const { chosenPalette } = themePreference;

  useEffect(() => {
    applyThemePreference(chosenPalette, document.documentElement);
  }, [chosenPalette]);

  return (
    <ThemePaletteContext.Provider value={themePreference}>
      <Outlet />
    </ThemePaletteContext.Provider>
  );
}
