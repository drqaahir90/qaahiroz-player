import type {
  DatabasePlugin,
  TrackMetadata,
  Playlist,
  FolderScanOptions,
  ScanResult,
  BackupData,
  ID3TagOptions,
} from './DatabasePlugin';

export class DatabasePluginWeb implements DatabasePlugin {
  private tracks: Map<string, TrackMetadata> = new Map();
  private playlists: Map<string, Playlist> = new Map();
  private playbackSettings = {
    volume: 1.0,
    shuffle: false,
    repeatMode: 'off',
    equalizerBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };

  constructor() {
    this.loadFromLocalStorage();
  }

  private loadFromLocalStorage() {
    try {
      const storedTracks = localStorage.getItem('qaahiroz_tracks');
      const storedPlaylists = localStorage.getItem('qaahiroz_playlists');
      const storedSettings = localStorage.getItem('qaahiroz_settings');

      if (storedTracks) {
        const trackArray = JSON.parse(storedTracks);
        trackArray.forEach((track: TrackMetadata) => {
          this.tracks.set(track.filePath, track);
        });
      }

      if (storedPlaylists) {
        const playlistArray = JSON.parse(storedPlaylists);
        playlistArray.forEach((playlist: Playlist) => {
          this.playlists.set(playlist.id, playlist);
        });
      }

      if (storedSettings) {
        this.playbackSettings = { ...this.playbackSettings, ...JSON.parse(storedSettings) };
      }
    } catch (error) {
      console.warn('Failed to load from localStorage:', error);
    }
  }

  private saveToLocalStorage() {
    try {
      localStorage.setItem('qaahiroz_tracks', JSON.stringify(Array.from(this.tracks.values())));
      localStorage.setItem('qaahiroz_playlists', JSON.stringify(Array.from(this.playlists.values())));
      localStorage.setItem('qaahiroz_settings', JSON.stringify(this.playbackSettings));
    } catch (error) {
      console.warn('Failed to save to localStorage:', error);
    }
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // Track management
  async getTrack(filePath: string): Promise<TrackMetadata | null> {
    return this.tracks.get(filePath) || null;
  }

  async getTrackById(id: string): Promise<TrackMetadata | null> {
    for (const track of this.tracks.values()) {
      if (track.id === id) return track;
    }
    return null;
  }

  async getAllTracks(): Promise<TrackMetadata[]> {
    return Array.from(this.tracks.values());
  }

  async getFavoriteTracks(): Promise<TrackMetadata[]> {
    return Array.from(this.tracks.values()).filter((track) => track.isFavorite);
  }

  async updateTrack(track: TrackMetadata): Promise<void> {
    this.tracks.set(track.filePath, track);
    this.saveToLocalStorage();
  }

  async deleteTrack(filePath: string): Promise<void> {
    this.tracks.delete(filePath);
    this.saveToLocalStorage();
  }

  // Playlist management
  async getPlaylists(): Promise<Playlist[]> {
    return Array.from(this.playlists.values());
  }

  async getPlaylist(id: string): Promise<Playlist | null> {
    return this.playlists.get(id) || null;
  }

  async createPlaylist(name: string, description?: string): Promise<Playlist> {
    const playlist: Playlist = {
      id: this.generateId(),
      name,
      description,
      trackIds: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isSystem: false,
    };
    this.playlists.set(playlist.id, playlist);
    this.saveToLocalStorage();
    return playlist;
  }

  async updatePlaylist(playlist: Playlist): Promise<void> {
    playlist.updatedAt = Date.now();
    this.playlists.set(playlist.id, playlist);
    this.saveToLocalStorage();
  }

  async deletePlaylist(id: string): Promise<void> {
    const playlist = this.playlists.get(id);
    if (playlist && !playlist.isSystem) {
      this.playlists.delete(id);
      this.saveToLocalStorage();
    }
  }

  async addTrackToPlaylist(playlistId: string, trackId: string): Promise<void> {
    const playlist = this.playlists.get(playlistId);
    if (playlist && !playlist.trackIds.includes(trackId)) {
      playlist.trackIds.push(trackId);
      playlist.updatedAt = Date.now();
      this.playlists.set(playlistId, playlist);
      this.saveToLocalStorage();
    }
  }

  async removeTrackFromPlaylist(playlistId: string, trackId: string): Promise<void> {
    const playlist = this.playlists.get(playlistId);
    if (playlist) {
      playlist.trackIds = playlist.trackIds.filter((id) => id !== trackId);
      playlist.updatedAt = Date.now();
      this.playlists.set(playlistId, playlist);
      this.saveToLocalStorage();
    }
  }

  // Folder scanning (web simulation)
  async scanFolders(options: FolderScanOptions): Promise<ScanResult> {
    console.log('Scanning folders:', options);
    // In web, we can't actually scan folders, so return empty
    return {
      tracks: [],
      folders: options.paths,
      errors: [],
    };
  }

  async getAvailableStoragePaths(): Promise<string[]> {
    // Web doesn't have direct storage access
    return [];
  }

  // ID3 Tag editing (web simulation)
  async readId3Tags(_filePath: string): Promise<Partial<TrackMetadata>> {
    // In web, we can't read actual ID3 tags from local files
    // This would require a file input and a library like jsmediatags
    return {
      title: 'Unknown Title',
      artist: 'Unknown Artist',
      album: 'Unknown Album',
    };
  }

  async writeId3Tags(options: ID3TagOptions): Promise<void> {
    console.log('Writing ID3 tags:', options);
    // Web cannot write ID3 tags to local files
  }

  async extractAlbumArt(_filePath: string): Promise<string | null> {
    // Web cannot extract album art from local files
    return null;
  }

  // Backup & Restore
  async exportDatabase(): Promise<BackupData> {
    return {
      tracks: Array.from(this.tracks.values()),
      playlists: Array.from(this.playlists.values()),
      playbackState: {
        lastTrackId: undefined,
        lastPosition: 0,
        queue: [],
        settings: { ...this.playbackSettings },
      },
      metadata: {
        version: '1.0.0',
        exportedAt: Date.now(),
        deviceInfo: navigator.userAgent,
      },
    };
  }

  async importDatabase(data: BackupData): Promise<void> {
    this.tracks.clear();
    this.playlists.clear();

    data.tracks.forEach((track) => {
      this.tracks.set(track.filePath, track);
    });

    data.playlists.forEach((playlist) => {
      this.playlists.set(playlist.id, playlist);
    });

    if (data.playbackState.settings) {
      this.playbackSettings = { ...this.playbackSettings, ...data.playbackState.settings };
    }

    this.saveToLocalStorage();
  }

  // Statistics
  async getMostPlayedTracks(limit: number = 10): Promise<TrackMetadata[]> {
    return Array.from(this.tracks.values())
      .sort((a, b) => b.playCount - a.playCount)
      .slice(0, limit);
  }

  async getRecentlyPlayedTracks(limit: number = 10): Promise<TrackMetadata[]> {
    return Array.from(this.tracks.values())
      .filter((track) => track.lastPlayed !== undefined)
      .sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0))
      .slice(0, limit);
  }

  // Settings
  async getPlaybackSettings(): Promise<{
    volume: number;
    shuffle: boolean;
    repeatMode: string;
    equalizerBands: number[];
  }> {
    return { ...this.playbackSettings };
  }

  async savePlaybackSettings(settings: {
    volume: number;
    shuffle: boolean;
    repeatMode: string;
    equalizerBands: number[];
  }): Promise<void> {
    this.playbackSettings = { ...this.playbackSettings, ...settings };
    this.saveToLocalStorage();
  }
}
