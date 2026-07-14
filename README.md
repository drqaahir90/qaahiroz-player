# QAAHIROZ Music Player (Q)

A premium, ultra-synced music player application built with React, Capacitor, and native Android (Kotlin). Features Material You dynamic theming, word-level lyric synchronization, and professional-grade audio playback.

## 🎵 Features

- **Ultra-Synced Lyrics**: Enhanced LRC (ELRC) format support with word-level timing accuracy
- **Dynamic Material You Theme**: Automatic color extraction from album art using Android Palette API
- **Professional Audio Engine**: Jetpack Media3 (ExoPlayer) with background playback support
- **16ms Position Polling**: Sub-frame accurate lyric synchronization at 60fps
- **Folder Player**: Scan and play music from any device storage location
- **ID3 Tag Editor**: Read and edit track metadata
- **10-Band Equalizer**: Custom audio equalization
- **Sleep Timer**: Auto-stop playback after specified duration
- **Backup & Restore**: Export/import your library and settings
- **Room Database**: Efficient local caching of tracks, playlists, and playback state

## 🏗️ Architecture

```
/
├── android/                    # Native Android Studio Project
│   └── app/src/main/java/com/qaahiroz/music/
│       ├── plugins/
│       │   ├── AudioPlayerPlugin.kt    # ExoPlayer ↔ React bridge
│       │   ├── ThemePlugin.kt          # Palette API ↔ React bridge
│       │   └── DatabasePlugin.kt       # Room DB ↔ React bridge
│       └── services/
│           └── AudioBackgroundService.kt  # Media3 MediaSession
├── src/                        # React Web App (Capacitor Frontend)
│   ├── components/
│   │   └── LyricsPlayer.tsx    # Super-synced lyrics component
│   ├── hooks/
│   │   ├── useAudio.ts         # Audio control hook
│   │   ├── useDynamicTheme.ts  # Dynamic theming hook
│   │   └── useLyrics.ts        # Lyrics parsing & sync hook
│   ├── plugins/
│   │   ├── AudioPlayer.ts      # Capacitor plugin interface
│   │   ├── AudioPlayerWeb.ts   # Web fallback implementation
│   │   ├── ThemePlugin.ts      # Theme plugin interface
│   │   ├── ThemePluginWeb.ts   # Web fallback implementation
│   │   ├── DatabasePlugin.ts   # Database plugin interface
│   │   └── DatabasePluginWeb.ts# Web fallback implementation
│   └── store/
│       └── usePlayerStore.ts   # Zustand state management
├── package.json
└── capacitor.config.json
```

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- Android Studio (for native builds)
- Termux (for Android CLI development)

### Installation

```bash
# Install dependencies
npm install

# Sync Capacitor
npm run cap:sync

# Open Android project
npm run cap:android
```

### Development

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## 📱 Native Implementation

### AudioPlayerPlugin.kt

Bridges React with ExoPlayer for professional audio playback:

- **16ms Position Polling**: High-frequency updates for sub-frame lyric sync
- **MediaSession Integration**: Lock screen controls and media notification
- **Background Playback**: Continues playing when app is minimized

```kotlin
@CapacitorPlugin(name = "AudioPlayer")
class AudioPlayerPlugin : Plugin() {
    private val POSITION_POLL_INTERVAL_MS = 16L
    
    private fun startPositionPolling() {
        // 60fps position updates for ultra-synced lyrics
        positionHandler?.postDelayed(positionRunnable, POSITION_POLL_INTERVAL_MS)
    }
}
```

### ThemePlugin.kt

Extracts Material You colors from album art:

- **Android Palette API**: Dominant, vibrant, and muted color extraction
- **Material You Palette**: Generates complete color scheme
- **Auto-Contrast**: Ensures text readability

```kotlin
@CapacitorPlugin(name = "ThemePlugin")
class ThemePlugin : Plugin() {
    fun extractColors(call: PluginCall) {
        val palette = Palette.from(bitmap).generate()
        val colors = generateMaterialColors(palette)
        call.resolve(colors)
    }
}
```

### DatabasePlugin.kt

Room database for efficient local storage:

- **Track Metadata**: Caches ID3 tags and file information
- **Playlists**: Custom and system playlists
- **Backup/Restore**: JSON export/import functionality

## 🎨 React Implementation

### LyricsPlayer Component

Super-synced lyrics with word-level animation:

```tsx
<LyricsPlayer />
```

Features:
- ELRC format parsing: `[mm:ss.xx] <mm:ss.xx> word`
- 60fps requestAnimationFrame loop
- Visual sweep effect on active words
- Smooth scroll interpolation
- Fade/blur effects for inactive lines

### useDynamicTheme Hook

Dynamic theming with album art colors:

```tsx
const { colors, isLoading, error } = useDynamicTheme({
  albumArtUri: currentTrack?.albumArtUri,
  enabled: true,
  quality: 'normal'
});
```

### useLyrics Hook

Lyrics parsing and synchronization:

```tsx
const {
  lyrics,
  activeLineIndex,
  activeWordIndex,
  loadLyrics,
  getWordProgress
} = useLyrics();
```

## 📄 Enhanced LRC Format

The player supports Enhanced LRC (ELRC) format with word-level timing:

```lrc
[ti:Song Title]
[ar:Artist Name]
[al:Album Name]

[00:12.50] <00:12.50>Hello <00:13.00>world <00:13.50>this <00:14.00>is
[00:15.00] <00:15.00>word <00:15.50>level <00:16.00>sync
```

Standard LRC is also supported:

```lrc
[00:12.50] This is a standard lyric line
[00:15.00] Each line has one timestamp
```

## 🔧 Capacitor Configuration

```json
{
  "appId": "com.qaahiroz.music",
  "appName": "QAAHIROZ Music Player",
  "webDir": "dist",
  "plugins": {
    "SplashScreen": {
      "launchShowDuration": 2000,
      "backgroundColor": "#1a1a2e"
    }
  }
}
```

## 🎯 Performance Optimizations

1. **16ms Polling**: 60fps position updates for smooth lyric sync
2. **Bitmap Scaling**: Downsample album art before color extraction
3. **Room Database**: Efficient local caching with async operations
4. **Zustand Store**: Minimal re-renders with selective subscriptions
5. **Framer Motion**: GPU-accelerated animations

## 📦 Dependencies

### Frontend
- React 19
- Vite
- TailwindCSS 4
- Zustand (state management)
- Framer Motion (animations)
- Lucide React (icons)
- Capacitor 7

### Native Android
- Jetpack Media3 (ExoPlayer)
- Android Palette API
- Room Database
- Kotlin Coroutines

## 📝 License

MIT License - See LICENSE file for details

## 🤝 Contributing

Contributions are welcome! Please read the contributing guidelines before submitting PRs.

---

**QAAHIROZ Music Player** - Premium Ultra-Synced Music Experience 🎵
