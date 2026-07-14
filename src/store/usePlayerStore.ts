import { create } from 'zustand';

// Types
export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  filePath: string;
  albumArtUri?: string;
  trackNumber: number;
  year?: number;
  genre?: string;
}

export interface LyricsWord {
  word: string;
  startTime: number;
  endTime: number;
}

export interface LyricsLine {
  lineIndex: number;
  startTime: number;
  words: LyricsWord[];
  fullText: string;
}

export interface ThemeColors {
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

export interface PlayerState {
  // Playback state
  isPlaying: boolean;
  currentPosition: number;
  duration: number;
  currentTrack: Track | null;
  queue: Track[];
  queueIndex: number;
  isShuffled: boolean;
  repeatMode: 'off' | 'all' | 'one';
  
  // Audio settings
  volume: number;
  playbackRate: number;
  equalizerBands: number[];
  
  // Lyrics
  lyrics: LyricsLine[];
  activeWordIndex: number;
  activeLineIndex: number;
  
  // UI state
  isFullscreen: boolean;
  showLyrics: boolean;
  showEqualizer: boolean;
  showPlaylist: boolean;
  sleepTimer: number | null;
  
  // Theme
  themeColors: ThemeColors | null;
  albumArtUri: string | null;
  
  // Playback state
  isLoading: boolean;
  error: string | null;
}

export interface PlayerActions {
  // Playback controls
  play: () => Promise<void>;
  pause: () => Promise<void>;
  togglePlay: () => Promise<void>;
  seek: (position: number) => Promise<void>;
  seekRelative: (delta: number) => Promise<void>;
  skipToNext: () => Promise<void>;
  skipToPrevious: () => Promise<void>;
  skipToTrack: (index: number) => Promise<void>;
  
  // Queue management
  setQueue: (tracks: Track[], startIndex?: number) => void;
  addToQueue: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  
  // Settings
  setVolume: (volume: number) => void;
  setPlaybackRate: (rate: number) => void;
  setEqualizerBands: (bands: number[]) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  
  // Lyrics
  setLyrics: (lyrics: LyricsLine[]) => void;
  clearLyrics: () => void;
  updateLyricsSync: (position: number) => void;
  
  // UI
  toggleFullscreen: () => void;
  toggleLyrics: () => void;
  toggleEqualizer: () => void;
  togglePlaylist: () => void;
  setSleepTimer: (minutes: number | null) => void;
  
  // Theme
  setThemeColors: (colors: ThemeColors) => void;
  setAlbumArt: (uri: string | null) => void;
  
  // Track
  setCurrentTrack: (track: Track | null) => void;
  updatePosition: (position: number) => void;
  setDuration: (duration: number) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

const initialState: PlayerState = {
  isPlaying: false,
  currentPosition: 0,
  duration: 0,
  currentTrack: null,
  queue: [],
  queueIndex: -1,
  isShuffled: false,
  repeatMode: 'off',
  volume: 1.0,
  playbackRate: 1.0,
  equalizerBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  lyrics: [],
  activeWordIndex: -1,
  activeLineIndex: -1,
  isFullscreen: false,
  showLyrics: true,
  showEqualizer: false,
  showPlaylist: false,
  sleepTimer: null,
  themeColors: null,
  albumArtUri: null,
  isLoading: false,
  error: null,
};

export const usePlayerStore = create<PlayerState & PlayerActions>((set, get) => ({
  ...initialState,

  // Playback controls
  play: async () => {
    try {
      const { Capacitor } = await import('@capacitor/core');
      const { AudioPlayer } = await import('../plugins/AudioPlayer');
      
      if (Capacitor.isNativePlatform()) {
        await AudioPlayer.play();
      }
      set({ isPlaying: true, error: null });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to play' });
    }
  },

  pause: async () => {
    try {
      const { Capacitor } = await import('@capacitor/core');
      const { AudioPlayer } = await import('../plugins/AudioPlayer');
      
      if (Capacitor.isNativePlatform()) {
        await AudioPlayer.pause();
      }
      set({ isPlaying: false });
    } catch (error) {
      console.error('Pause error:', error);
    }
  },

  togglePlay: async () => {
    const { isPlaying } = get();
    if (isPlaying) {
      await get().pause();
    } else {
      await get().play();
    }
  },

  seek: async (position: number) => {
    try {
      const { Capacitor } = await import('@capacitor/core');
      const { AudioPlayer } = await import('../plugins/AudioPlayer');
      
      if (Capacitor.isNativePlatform()) {
        await AudioPlayer.seek({ position });
      }
      set({ currentPosition: Math.max(0, Math.min(position, get().duration)) });
    } catch (error) {
      console.error('Seek error:', error);
    }
  },

  seekRelative: async (delta: number) => {
    const { currentPosition } = get();
    await get().seek(currentPosition + delta);
  },

  skipToNext: async () => {
    const { queue, queueIndex, isShuffled, repeatMode } = get();
    if (queue.length === 0) return;

    let nextIndex: number;
    if (isShuffled) {
      nextIndex = Math.floor(Math.random() * queue.length);
    } else {
      nextIndex = queueIndex + 1;
      if (nextIndex >= queue.length) {
        if (repeatMode === 'all') {
          nextIndex = 0;
        } else {
          nextIndex = queueIndex;
          await get().pause();
          return;
        }
      }
    }

    await get().skipToTrack(nextIndex);
  },

  skipToPrevious: async () => {
    const { queue, queueIndex, currentPosition } = get();
    if (queue.length === 0) return;

    // If more than 3 seconds into track, restart it
    if (currentPosition > 3000) {
      await get().seek(0);
      return;
    }

    let prevIndex = queueIndex - 1;
    if (prevIndex < 0) {
      prevIndex = queue.length - 1;
    }

    await get().skipToTrack(prevIndex);
  },

  skipToTrack: async (index: number) => {
    try {
      const { queue } = get();
      if (index < 0 || index >= queue.length) return;

      const track = queue[index];
      const { Capacitor } = await import('@capacitor/core');
      const { AudioPlayer } = await import('../plugins/AudioPlayer');

      set({ 
        currentTrack: track, 
        queueIndex: index, 
        currentPosition: 0, 
        isLoading: true,
        error: null 
      });

      if (Capacitor.isNativePlatform()) {
        await AudioPlayer.loadTrack({
          filePath: track.filePath,
          title: track.title,
          artist: track.artist,
          album: track.album,
          albumArtUri: track.albumArtUri,
        });
        await AudioPlayer.play();
      }

      set({ isPlaying: true, isLoading: false });
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to load track',
        isLoading: false 
      });
    }
  },

  // Queue management
  setQueue: (tracks, startIndex = 0) => {
    set({ 
      queue: tracks, 
      queueIndex: startIndex,
      currentTrack: tracks[startIndex] || null 
    });
  },

  addToQueue: (track) => {
    set((state) => ({ queue: [...state.queue, track] }));
  },

  removeFromQueue: (index) => {
    set((state) => {
      const newQueue = state.queue.filter((_, i) => i !== index);
      let newQueueIndex = state.queueIndex;
      
      if (index < state.queueIndex) {
        newQueueIndex = Math.max(0, state.queueIndex - 1);
      } else if (index === state.queueIndex) {
        newQueueIndex = Math.min(state.queueIndex, newQueue.length - 1);
      }
      
      return {
        queue: newQueue,
        queueIndex: newQueueIndex,
        currentTrack: newQueue[newQueueIndex] || null,
      };
    });
  },

  clearQueue: () => {
    set({ queue: [], queueIndex: -1, currentTrack: null, isPlaying: false });
  },

  // Settings
  setVolume: (volume) => {
    set({ volume: Math.max(0, Math.min(1, volume)) });
  },

  setPlaybackRate: (rate) => {
    set({ playbackRate: Math.max(0.5, Math.min(2, rate)) });
  },

  setEqualizerBands: (bands) => {
    set({ equalizerBands: bands });
  },

  toggleShuffle: () => {
    set((state) => ({ isShuffled: !state.isShuffled }));
  },

  cycleRepeat: () => {
    set((state) => ({
      repeatMode: state.repeatMode === 'off' ? 'all' : state.repeatMode === 'all' ? 'one' : 'off',
    }));
  },

  // Lyrics
  setLyrics: (lyrics) => {
    set({ lyrics, activeLineIndex: -1, activeWordIndex: -1 });
  },

  clearLyrics: () => {
    set({ lyrics: [], activeLineIndex: -1, activeWordIndex: -1 });
  },

  updateLyricsSync: (position) => {
    const { lyrics } = get();
    if (lyrics.length === 0) return;

    let activeLineIndex = -1;
    let activeWordIndex = -1;

    // Find active line
    for (let i = lyrics.length - 1; i >= 0; i--) {
      if (position >= lyrics[i].startTime) {
        activeLineIndex = i;
        break;
      }
    }

    // Find active word within active line
    if (activeLineIndex >= 0) {
      const line = lyrics[activeLineIndex];
      for (let i = line.words.length - 1; i >= 0; i--) {
        if (position >= line.words[i].startTime) {
          activeWordIndex = i;
          break;
        }
      }
    }

    set({ activeLineIndex, activeWordIndex });
  },

  // UI
  toggleFullscreen: () => {
    set((state) => ({ isFullscreen: !state.isFullscreen }));
  },

  toggleLyrics: () => {
    set((state) => ({ showLyrics: !state.showLyrics }));
  },

  toggleEqualizer: () => {
    set((state) => ({ showEqualizer: !state.showEqualizer }));
  },

  togglePlaylist: () => {
    set((state) => ({ showPlaylist: !state.showPlaylist }));
  },

  setSleepTimer: (minutes) => {
    set({ sleepTimer: minutes });
  },

  // Theme
  setThemeColors: (colors) => {
    set({ themeColors: colors });
    
    // Update CSS variables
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
    }
  },

  setAlbumArt: (uri) => {
    set({ albumArtUri: uri });
  },

  // Track state
  setCurrentTrack: (track) => {
    set({ currentTrack: track });
  },

  updatePosition: (position) => {
    set({ currentPosition: position });
    get().updateLyricsSync(position);
  },

  setDuration: (duration) => {
    set({ duration });
  },

  setLoading: (loading) => {
    set({ isLoading: loading });
  },

  setError: (error) => {
    set({ error });
  },
}));
