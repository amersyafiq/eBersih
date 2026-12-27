import * as SecureStore from 'expo-secure-store';
import { PanelUITheme } from 'panelui-native';

const KEY = 'ebersih_theme';
const THEMES = ['light', 'dark', 'moon', 'moon-dark', 'grass', 'grass-dark'] as const;
type Theme = (typeof THEMES)[number];

/** Applies the saved theme, or Moon light on first launch. */
export async function restoreTheme() {
    const saved = await SecureStore.getItemAsync(KEY).catch(() => null);
    PanelUITheme.setTheme(THEMES.find((t) => t === saved) ?? 'moon');
}

export function saveTheme(theme: Theme) {
    SecureStore.setItemAsync(KEY, theme).catch(() => {});
}
