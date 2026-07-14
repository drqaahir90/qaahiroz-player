import { registerPlugin } from '@capacitor/core';

export interface ExtractedColors {
  primary: string;
  primaryVariant: string;
  secondary: string;
  background: string;
  surface: string;
  surfaceVariant: string;
  onPrimary: string;
  onSecondary: string;
  onBackground: string;
  onSurface: string;
  onSurfaceVariant: string;
  // Additional Material You colors
  tertiary: string;
  tertiaryVariant: string;
  error: string;
  errorVariant: string;
  onError: string;
  onErrorVariant: string;
}

export interface ExtractColorsOptions {
  imageUrl: string;
  quality?: 'low' | 'normal' | 'high';
}

export interface ThemePlugin {
  extractColors(options: ExtractColorsOptions): Promise<ExtractedColors>;
  applyTheme(colors: ExtractedColors): Promise<void>;
  getSystemTheme(): Promise<'light' | 'dark'>;
  isDarkModeSupported(): Promise<boolean>;
}

export const ThemePlugin = registerPlugin<ThemePlugin>('ThemePlugin', {
  web: () => import('./ThemePluginWeb').then((m) => new m.ThemePluginWeb()),
});
