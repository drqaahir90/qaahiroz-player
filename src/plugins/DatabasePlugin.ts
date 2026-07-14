import { registerPlugin } from '@capacitor/core';

export interface TrackMetadata {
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
  dateAdded: number;
  playCount: number;
  lastPlayed?: number;
  isFavorite: boolean;
  rating: number;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
  isSystem: boolean;
}

export interface FolderScanOptions {
  paths: string[];
  includeSubfolders?: boolean;
  extensions?: string[];
}

export interface ScanResult {
  tracks: TrackMetadata[];
  folders: string[];
  errors: string[];
}

export interface BackupData {
  tracks: TrackMetadata[];
  playlists: Playlist[];
  playbackState: {
    lastTrackId?: string;
    lastPosition: number;
    queue: string[];
    settings: {
      volume: number;
      shuffle: boolean;
      repeatMode: string;
      equalizerBands: number[];
    };
  };
  metadata: {
    version: string;
    exportedAt: number;
    deviceInfo?: string;
  };
}

export interface ID3TagOptions {
  filePath: string;
  title?: string;
  artist?: string;
  album?: string;
  year?: number;
  genre?: string;
  trackNumber?: number;
  albumArtUri?: string;
}

export interface DatabasePlugin {
  // Track management
  getTrack(filePath: string): Promise<TrackMetadata | null>;
  getTrackById(id: string): Promise<TrackMetadata | null>;
  getAllTracks(): Promise<TrackMetadata[]>;
  getFavoriteTracks(): Promise<TrackMetadata[]>;
  updateTrack(track: TrackMetadata): Promise<void>;
  deleteTrack(filePath: string): Promise<void>;
  
  // Playlist management
  getPlaylists(): Promise<Playlist[]>;
  getPlaylist(id: string): Promise<Playlist | null>;
  createPlaylist(name: string, description?: string): Promise<Playlist>;
  updatePlaylist(playlist: Playlist): Promise<void>;
  deletePlaylist(id: string): Promise<void>;
  addTrackToPlaylist(playlistId: string, trackId: string): Promise<void>;
  removeTrackFromPlaylist(playlistId: string, trackId: string): Promise<void>;
  
  // Folder scanning
  scanFolders(options: FolderScanOptions): Promise<ScanResult>;
  getAvailableStoragePaths(): Promise<string[]>;
  
  // ID3 Tag editing
  readId3Tags(filePath: string): Promise<Partial<TrackMetadata>>;
  writeId3Tags(options: ID3TagOptions): Promise<void>;
  extractAlbumArt(filePath: string): Promise<string | null>;
  
  // Backup & Restore
  exportDatabase(): Promise<BackupData>;
  importDatabase(data: BackupData): Promise<void>;
  
  // Statistics
  getMostPlayedTracks(limit?: number): Promise<TrackMetadata[]>;
  getRecentlyPlayedTracks(limit?: number): Promise<TrackMetadata[]>;
  
  // Settings
  getPlaybackSettings(): Promise<{
    volume: number;
    shuffle: boolean;
    repeatMode: string;
    equalizerBands: number[];
  }>;
  savePlaybackSettings(settings: {
    volume: number;
    shuffle: boolean;
    repeatMode: string;
    equalizerBands: number[];
  }): Promise<void>;
}

export const DatabasePlugin = registerPlugin<DatabasePlugin>('DatabasePlugin', {
  web: () => import('./DatabasePluginWeb').then((m) => new m.DatabasePluginWeb()),
});
