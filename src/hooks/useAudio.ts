import { useEffect, useCallback, useRef } from 'react';
import { usePlayerStore } from '../store/usePlayerStore';
import { AudioPlayer } from '../plugins/AudioPlayer';
import { Capacitor } from '@capacitor/core';

interface UseAudioOptions {
  autoPlay?: boolean;
  onTrackEnd?: () => void;
  onError?: (error: Error) => void;
}

export function useAudio(options: UseAudioOptions = {}) {
  const { autoPlay = false, onTrackEnd, onError } = options;
  
  const {
    currentTrack,
    isPlaying,
    currentPosition,
    duration,
    volume,
    playbackRate,
    equalizerBands,
    repeatMode,
    play,
    pause,
    updatePosition,
    setDuration,
    setLoading,
    setError,
    skipToNext,
    skipToPrevious,
  } = usePlayerStore();

  const positionUpdateInterval = useRef<number | null>(null);
  const isInitialized = useRef(false);

  // Initialize audio and set up event listeners
  useEffect(() => {
    if (isInitialized.current) return;
    isInitialized.current = true;

    // Set up position polling (16ms for 60fps sync)
    const startPositionPolling = () => {
      positionUpdateInterval.current = window.setInterval(async () => {
        try {
          if (Capacitor.isNativePlatform()) {
            const state = await AudioPlayer.getPlaybackState();
            updatePosition(state.currentPosition);
            setDuration(state.duration);
          }
        } catch (error) {
          console.warn('Position polling error:', error);
        }
      }, 16);
    };

    // Listen for custom events from web audio implementation
    const handlePositionUpdate = (event: CustomEvent<{ position: number; duration: number }>) => {
      updatePosition(event.detail.position);
      setDuration(event.detail.duration);
    };

    const handleTrackEnded = () => {
      if (onTrackEnd) {
        onTrackEnd();
      } else {
        // Auto-skip based on repeat mode
        if (repeatMode === 'one') {
          // Replay current track
          usePlayerStore.getState().seek(0);
          usePlayerStore.getState().play();
        } else {
          skipToNext();
        }
      }
    };

    const handleError = (event: CustomEvent<{ message: string }>) => {
      const error = new Error(event.detail.message);
      if (onError) {
        onError(error);
      } else {
        setError(event.detail.message);
      }
    };

    const handleSkipNext = () => skipToNext();
    const handleSkipPrevious = () => skipToPrevious();

    // Add event listeners
    window.addEventListener('qaahiroz-position-update', handlePositionUpdate as EventListener);
    window.addEventListener('qaahiroz-track-ended', handleTrackEnded as EventListener);
    window.addEventListener('qaahiroz-error', handleError as EventListener);
    window.addEventListener('qaahiroz-skip-next', handleSkipNext as EventListener);
    window.addEventListener('qaahiroz-skip-previous', handleSkipPrevious as EventListener);

    startPositionPolling();

    // Cleanup
    return () => {
      if (positionUpdateInterval.current) {
        clearInterval(positionUpdateInterval.current);
      }
      window.removeEventListener('qaahiroz-position-update', handlePositionUpdate as EventListener);
      window.removeEventListener('qaahiroz-track-ended', handleTrackEnded as EventListener);
      window.removeEventListener('qaahiroz-error', handleError as EventListener);
      window.removeEventListener('qaahiroz-skip-next', handleSkipNext as EventListener);
      window.removeEventListener('qaahiroz-skip-previous', handleSkipPrevious as EventListener);
    };
  }, [onTrackEnd, onError, repeatMode, skipToNext, skipToPrevious, updatePosition, setDuration, setError]);

  // Load track when currentTrack changes
  useEffect(() => {
    if (!currentTrack) return;

    const loadTrack = async () => {
      setLoading(true);
      setError(null);

      try {
        if (Capacitor.isNativePlatform()) {
          await AudioPlayer.loadTrack({
            filePath: currentTrack.filePath,
            title: currentTrack.title,
            artist: currentTrack.artist,
            album: currentTrack.album,
            albumArtUri: currentTrack.albumArtUri,
          });

          if (autoPlay) {
            await AudioPlayer.play();
          }
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Failed to load track';
        setError(errorMessage);
        console.error('Track load error:', error);
      } finally {
        setLoading(false);
      }
    };

    loadTrack();
  }, [currentTrack, autoPlay, setLoading, setError]);

  // Update volume when it changes
  useEffect(() => {
    const updateVolume = async () => {
      try {
        if (Capacitor.isNativePlatform()) {
          await AudioPlayer.setVolume({ volume });
        }
      } catch (error) {
        console.warn('Volume update error:', error);
      }
    };

    updateVolume();
  }, [volume]);

  // Update playback rate when it changes
  useEffect(() => {
    const updateRate = async () => {
      try {
        if (Capacitor.isNativePlatform()) {
          await AudioPlayer.setPlaybackRate({ rate: playbackRate });
        }
      } catch (error) {
        console.warn('Playback rate update error:', error);
      }
    };

    updateRate();
  }, [playbackRate]);

  // Update equalizer bands when they change
  useEffect(() => {
    const updateEqualizer = async () => {
      try {
        if (Capacitor.isNativePlatform()) {
          await AudioPlayer.resetEqualizer();
          for (let i = 0; i < equalizerBands.length; i++) {
            if (equalizerBands[i] !== 0) {
              await AudioPlayer.setEqualizerBand({
                band: i,
                gain: equalizerBands[i],
              });
            }
          }
        }
      } catch (error) {
        console.warn('Equalizer update error:', error);
      }
    };

    updateEqualizer();
  }, [equalizerBands]);

  // Playback control callbacks
  const togglePlay = useCallback(async () => {
    try {
      if (Capacitor.isNativePlatform()) {
        await AudioPlayer.togglePlay();
      }
    } catch (error) {
      console.error('Toggle play error:', error);
    }
  }, []);

  const seek = useCallback(async (position: number) => {
    try {
      if (Capacitor.isNativePlatform()) {
        await AudioPlayer.seek({ position });
      }
      updatePosition(Math.max(0, Math.min(position, duration)));
    } catch (error) {
      console.error('Seek error:', error);
    }
  }, [duration, updatePosition]);

  const skipForward = useCallback(async (seconds: number = 10) => {
    try {
      if (Capacitor.isNativePlatform()) {
        await AudioPlayer.skipForward(seconds);
      }
    } catch (error) {
      console.error('Skip forward error:', error);
    }
  }, []);

  const skipBackward = useCallback(async (seconds: number = 10) => {
    try {
      if (Capacitor.isNativePlatform()) {
        await AudioPlayer.skipBackward(seconds);
      }
    } catch (error) {
      console.error('Skip backward error:', error);
    }
  }, []);

  return {
    // State
    currentTrack,
    isPlaying,
    currentPosition,
    duration,
    isLoading: usePlayerStore((state) => state.isLoading),
    error: usePlayerStore((state) => state.error),

    // Controls
    play,
    pause,
    togglePlay,
    seek,
    skipForward,
    skipBackward,
    skipToNext,
    skipToPrevious,

    // Settings
    volume,
    playbackRate,
    equalizerBands,
    repeatMode,
  };
}
