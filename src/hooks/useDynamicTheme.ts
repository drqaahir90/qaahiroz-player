import { useEffect, useCallback, useState } from 'react';
import { ThemePlugin, type ExtractedColors } from '../plugins/ThemePlugin';
import { usePlayerStore } from '../store/usePlayerStore';
import { Capacitor } from '@capacitor/core';

interface UseDynamicThemeOptions {
  albumArtUri: string | null;
  enabled?: boolean;
  quality?: 'low' | 'normal' | 'high';
}

interface UseDynamicThemeReturn {
  colors: ExtractedColors | null;
  isLoading: boolean;
  error: string | null;
  extractColors: (imageUrl: string) => Promise<void>;
  resetToDefault: () => void;
}

const defaultColors: ExtractedColors = {
  primary: '#8b5cf6',
  primaryVariant: '#7c3aed',
  secondary: '#06b6d4',
  background: '#0f0f1a',
  surface: '#1a1a2e',
  surfaceVariant: '#252542',
  onPrimary: '#ffffff',
  onSecondary: '#000000',
  onBackground: '#ffffff',
  onSurface: '#ffffff',
  onSurfaceVariant: '#e0e0e0',
  tertiary: '#22c55e',
  tertiaryVariant: '#16a34a',
  error: '#ef4444',
  errorVariant: '#dc2626',
  onError: '#ffffff',
  onErrorVariant: '#fef2f2',
};

export function useDynamicTheme({
  albumArtUri,
  enabled = true,
  quality = 'normal',
}: UseDynamicThemeOptions): UseDynamicThemeReturn {
  const [colors, setColors] = useState<ExtractedColors | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setThemeColors = usePlayerStore((state) => state.setThemeColors);

  const extractColors = useCallback(
    async (imageUrl: string) => {
      if (!enabled || !imageUrl) return;

      setIsLoading(true);
      setError(null);

      try {
        if (Capacitor.isNativePlatform()) {
          // Use native Palette API for better color extraction
          const extracted = await ThemePlugin.extractColors({
            imageUrl,
            quality,
          });
          setColors(extracted);
          setThemeColors(extracted);
        } else {
          // Use web implementation
          const extracted = await ThemePlugin.extractColors({
            imageUrl,
            quality,
          });
          setColors(extracted);
          setThemeColors(extracted);
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to extract colors';
        setError(errorMessage);
        console.warn('Theme extraction error:', err);
        // Fall back to default colors
        setColors(defaultColors);
        setThemeColors(defaultColors);
      } finally {
        setIsLoading(false);
      }
    },
    [enabled, quality, setThemeColors]
  );

  const resetToDefault = useCallback(() => {
    setColors(defaultColors);
    setThemeColors(defaultColors);
    setError(null);
  }, [setThemeColors]);

  useEffect(() => {
    if (enabled && albumArtUri) {
      extractColors(albumArtUri);
    } else if (!albumArtUri) {
      resetToDefault();
    }
  }, [albumArtUri, enabled, extractColors, resetToDefault]);

  // Listen for system theme changes
  useEffect(() => {
    if (!enabled) return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const handleChange = async () => {
      if (Capacitor.isNativePlatform()) {
        try {
          const systemTheme = await ThemePlugin.getSystemTheme();
          console.log('System theme changed to:', systemTheme);
        } catch (err) {
          console.warn('Failed to get system theme:', err);
        }
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [enabled]);

  return {
    colors: colors || defaultColors,
    isLoading,
    error,
    extractColors,
    resetToDefault,
  };
}

// Hook to check if dynamic theming is supported
export function useThemeSupport(): {
  isSupported: boolean;
  isNative: boolean;
} {
  const [isNative, setIsNative] = useState(false);

  useEffect(() => {
    setIsNative(Capacitor.isNativePlatform());
  }, []);

  return {
    isSupported: true, // Both web and native support theming
    isNative,
  };
}

// Hook to get current theme colors
export function useCurrentTheme(): ExtractedColors {
  const themeColors = usePlayerStore((state) => state.themeColors);
  return themeColors || defaultColors;
}
