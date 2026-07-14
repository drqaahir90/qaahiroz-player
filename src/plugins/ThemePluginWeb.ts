import type {
  ThemePlugin,
  ExtractedColors,
  ExtractColorsOptions,
} from './ThemePlugin';

export class ThemePluginWeb implements ThemePlugin {
  private defaultColors: ExtractedColors = {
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

  async extractColors(options: ExtractColorsOptions): Promise<ExtractedColors> {
    try {
      const { imageUrl } = options;

      // Create an image element to load the album art
      const img = new Image();
      img.crossOrigin = 'anonymous';
      
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load image'));
        img.src = imageUrl;
      });

      // Create a canvas to extract pixel data
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        return this.defaultColors;
      }

      // Resize image for faster processing
      const size = 100;
      canvas.width = size;
      canvas.height = size;
      ctx.drawImage(img, 0, 0, size, size);

      // Get pixel data
      const imageData = ctx.getImageData(0, 0, size, size);
      const pixels = imageData.data;

      // Extract dominant colors using a simple algorithm
      const colorCounts = new Map<string, number>();
      
      // Sample pixels (every 4th pixel for performance)
      for (let i = 0; i < pixels.length; i += 16) {
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];
        const a = pixels[i + 3];

        // Skip transparent pixels
        if (a < 128) continue;

        // Quantize colors to reduce variations
        const qr = Math.round(r / 32) * 32;
        const qg = Math.round(g / 32) * 32;
        const qb = Math.round(b / 32) * 32;

        const colorKey = `${qr},${qg},${qb}`;
        colorCounts.set(colorKey, (colorCounts.get(colorKey) || 0) + 1);
      }

      // Sort colors by frequency
      const sortedColors = Array.from(colorCounts.entries())
        .sort((a, b) => b[1] - a[1]);

      if (sortedColors.length === 0) {
        return this.defaultColors;
      }

      // Extract primary color (most frequent)
      const primaryParts = sortedColors[0][0].split(',').map((n) => parseInt(n, 10));
      const primary = this.rgbToHex(primaryParts[0], primaryParts[1], primaryParts[2]);

      // Extract secondary color (second most frequent, different hue)
      let secondaryRgb = sortedColors[0][0];
      for (let i = 1; i < sortedColors.length; i++) {
        const colorParts = sortedColors[i][0].split(',').map((n) => parseInt(n, 10));
        const r = colorParts[0];
        const g = colorParts[1];
        const b = colorParts[2];
        const hsl = this.rgbToHsl(r, g, b);
        const primaryHsl = this.rgbToHsl(primaryParts[0], primaryParts[1], primaryParts[2]);
        
        // Find a color with significantly different hue
        if (Math.abs(hsl.h - primaryHsl.h) > 30 || Math.abs(hsl.h - primaryHsl.h) < 330) {
          secondaryRgb = sortedColors[i][0];
          break;
        }
      }
      const [sr, sg, sb] = secondaryRgb.split(',').map(Number);
      const secondary = this.rgbToHex(sr, sg, sb);

      // Generate color variations
      const colors = this.generateMaterialColors(primary, secondary);

      // Apply theme to CSS variables
      await this.applyTheme(colors);

      return colors;
    } catch (error) {
      console.warn('Failed to extract colors from image:', error);
      return this.defaultColors;
    }
  }

  private generateMaterialColors(primary: string, secondary: string): ExtractedColors {
    // Parse primary color
    const prgb = this.hexToRgb(primary);
    const phsl = this.rgbToHsl(prgb.r, prgb.g, prgb.b);

    // Generate primary variant (darker)
    const primaryVariant = this.hslToHex(
      phsl.h,
      phsl.s,
      Math.max(0, phsl.l - 0.15)
    );

    // Generate background and surface colors
    const background = '#0f0f1a';
    const surface = '#1a1a2e';
    const surfaceVariant = '#252542';

    // Calculate on-colors for contrast
    const onPrimary = this.getContrastColor(primary);
    const onSecondary = this.getContrastColor(secondary);
    const onBackground = '#ffffff';
    const onSurface = '#ffffff';
    const onSurfaceVariant = '#e0e0e0';

    // Generate tertiary from secondary
    const srgb = this.hexToRgb(secondary);
    const shsl = this.rgbToHsl(srgb.r, srgb.g, srgb.b);
    const tertiary = this.hslToHex(
      (shsl.h + 60) % 360,
      shsl.s * 0.8,
      shsl.l
    );
    const tertiaryVariant = this.hslToHex(
      (shsl.h + 60) % 360,
      shsl.s * 0.8,
      Math.max(0, shsl.l - 0.1)
    );

    // Error colors
    const error = '#ef4444';
    const errorVariant = '#dc2626';
    const onError = '#ffffff';
    const onErrorVariant = '#fef2f2';

    return {
      primary,
      primaryVariant,
      secondary,
      background,
      surface,
      surfaceVariant,
      onPrimary,
      onSecondary,
      onBackground,
      onSurface,
      onSurfaceVariant,
      tertiary,
      tertiaryVariant,
      error,
      errorVariant,
      onError,
      onErrorVariant,
    };
  }

  private getContrastColor(hexColor: string): string {
    const rgb = this.hexToRgb(hexColor);
    const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
    return luminance > 0.5 ? '#000000' : '#ffffff';
  }

  async applyTheme(colors: ExtractedColors): Promise<void> {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.style.setProperty('--color-primary', colors.primary);
      root.style.setProperty('--color-primary-variant', colors.primaryVariant);
      root.style.setProperty('--color-secondary', colors.secondary);
      root.style.setProperty('--color-background', colors.background);
      root.style.setProperty('--color-surface', colors.surface);
      root.style.setProperty('--color-surface-variant', colors.surfaceVariant);
      root.style.setProperty('--color-on-primary', colors.onPrimary);
      root.style.setProperty('--color-on-secondary', colors.onSecondary);
      root.style.setProperty('--color-on-background', colors.onBackground);
      root.style.setProperty('--color-on-surface', colors.onSurface);
      root.style.setProperty('--color-on-surface-variant', colors.onSurfaceVariant);
      root.style.setProperty('--color-tertiary', colors.tertiary);
      root.style.setProperty('--color-tertiary-variant', colors.tertiaryVariant);
    }
  }

  async getSystemTheme(): Promise<'light' | 'dark'> {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'dark';
  }

  async isDarkModeSupported(): Promise<boolean> {
    return typeof window !== 'undefined' && 'matchMedia' in window;
  }

  // Utility methods
  private rgbToHex(r: number, g: number, b: number): string {
    return `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
  }

  private hexToRgb(hex: string): { r: number; g: number; b: number } {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? {
          r: parseInt(result[1], 16),
          g: parseInt(result[2], 16),
          b: parseInt(result[3], 16),
        }
      : { r: 0, g: 0, b: 0 };
  }

  private rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
    r /= 255;
    g /= 255;
    b /= 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

      switch (max) {
        case r:
          h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
          break;
        case g:
          h = ((b - r) / d + 2) / 6;
          break;
        case b:
          h = ((r - g) / d + 4) / 6;
          break;
      }
    }

    return { h: h * 360, s, l };
  }

  private hslToHex(h: number, s: number, l: number): string {
    h /= 360;
    let r: number, g: number, b: number;

    if (s === 0) {
      r = g = b = l;
    } else {
      const hue2rgb = (p: number, q: number, t: number) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };

      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }

    return this.rgbToHex(Math.round(r * 255), Math.round(g * 255), Math.round(b * 255));
  }
}
