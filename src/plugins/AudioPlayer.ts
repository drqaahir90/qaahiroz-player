import { registerPlugin } from '@capacitor/core';

export interface LoadTrackOptions {
  filePath: string;
  title: string;
  artist: string;
  album: string;
  albumArtUri?: string;
}

export interface SeekOptions {
  position: number;
}

export interface SetVolumeOptions {
  volume: number;
}

export interface SetPlaybackRateOptions {
  rate: number;
}

export interface EqualizerBandOptions {
  band: number;
  gain: number;
}

export interface PlaybackState {
  isPlaying: boolean;
  currentPosition: number;
  duration: number;
}

export interface AudioPlayerPlugin {
  loadTrack(options: LoadTrackOptions): Promise<void>;
  play(): Promise<void>;
  pause(): Promise<void>;
  togglePlay(): Promise<void>;
  stop(): Promise<void>;
  seek(options: SeekOptions): Promise<void>;
  skipForward(seconds?: number): Promise<void>;
  skipBackward(seconds?: number): Promise<void>;
  setVolume(options: SetVolumeOptions): Promise<void>;
  setPlaybackRate(options: SetPlaybackRateOptions): Promise<void>;
  setEqualizerBand(options: EqualizerBandOptions): Promise<void>;
  resetEqualizer(): Promise<void>;
  getPlaybackState(): Promise<PlaybackState>;
  addToFavorites(filePath: string): Promise<void>;
  removeFromFavorites(filePath: string): Promise<void>;
  getFavorites(): Promise<string[]>;
}

export const AudioPlayer = registerPlugin<AudioPlayerPlugin>('AudioPlayer', {
  web: () => import('./AudioPlayerWeb').then((m) => new m.AudioPlayerWeb()),
});
