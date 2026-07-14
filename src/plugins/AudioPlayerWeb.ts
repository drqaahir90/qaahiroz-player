import type {
  AudioPlayerPlugin,
  LoadTrackOptions,
  SeekOptions,
  SetVolumeOptions,
  SetPlaybackRateOptions,
  EqualizerBandOptions,
  PlaybackState,
} from './AudioPlayer';

export class AudioPlayerWeb implements AudioPlayerPlugin {
  private audio: HTMLAudioElement | null = null;
  private audioContext: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private equalizerNodes: BiquadFilterNode[] = [];
  private favorites: string[] = [];
  private positionUpdateInterval: number | null = null;

  constructor() {
    this.initializeAudio();
  }

  private initializeAudio() {
    this.audio = new Audio();
    this.audio.preload = 'metadata';

    // Initialize Web Audio API for equalizer
    try {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.source = this.audioContext.createMediaElementSource(this.audio);
      this.gainNode = this.audioContext.createGain();

      // Create 10-band equalizer
      const frequencies = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
      this.equalizerNodes = frequencies.map((freq) => {
        const filter = this.audioContext!.createBiquadFilter();
        filter.type = 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.4;
        filter.gain.value = 0;
        return filter;
      });

      // Connect nodes: source -> eq1 -> eq2 -> ... -> gain -> destination
      this.source.connect(this.equalizerNodes[0]);
      for (let i = 0; i < this.equalizerNodes.length - 1; i++) {
        this.equalizerNodes[i].connect(this.equalizerNodes[i + 1]);
      }
      this.equalizerNodes[this.equalizerNodes.length - 1].connect(this.gainNode!);
      this.gainNode!.connect(this.audioContext!.destination);
    } catch (error) {
      console.warn('Web Audio API not fully supported:', error);
    }

    // Event listeners
    this.audio.addEventListener('timeupdate', this.handleTimeUpdate);
    this.audio.addEventListener('loadedmetadata', this.handleLoadedMetadata);
    this.audio.addEventListener('ended', this.handleEnded);
    this.audio.addEventListener('error', this.handleError);
  }

  private handleTimeUpdate = () => {
    // Dispatch custom event for position updates (16ms polling simulation)
    if (this.audio) {
      window.dispatchEvent(
        new CustomEvent('qaahiroz-position-update', {
          detail: {
            position: Math.floor(this.audio.currentTime * 1000),
            duration: Math.floor(this.audio.duration * 1000),
          },
        })
      );
    }
  };

  private handleLoadedMetadata = () => {
    if (this.audio) {
      window.dispatchEvent(
        new CustomEvent('qaahiroz-metadata-loaded', {
          detail: {
            duration: Math.floor(this.audio.duration * 1000),
          },
        })
      );
    }
  };

  private handleEnded = () => {
    window.dispatchEvent(new CustomEvent('qaahiroz-track-ended'));
  };

  private handleError = (e: Event) => {
    const error = e as ErrorEvent;
    window.dispatchEvent(
      new CustomEvent('qaahiroz-error', {
        detail: { message: error.message || 'Audio playback error' },
      })
    );
  };

  async loadTrack(options: LoadTrackOptions): Promise<void> {
    if (!this.audio) throw new Error('Audio not initialized');

    // Stop position updates
    if (this.positionUpdateInterval) {
      clearInterval(this.positionUpdateInterval);
      this.positionUpdateInterval = null;
    }

    // Load the track
    this.audio.src = options.filePath;
    this.audio.load();

    // Set metadata
    if (this.audio && 'mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: options.title,
        artist: options.artist,
        album: options.album,
        artwork: options.albumArtUri
          ? [{ src: options.albumArtUri, sizes: '512x512', type: 'image/jpeg' }]
          : undefined,
      });

      navigator.mediaSession.setActionHandler('play', () => this.play());
      navigator.mediaSession.setActionHandler('pause', () => this.pause());
      navigator.mediaSession.setActionHandler('previoustrack', () =>
        window.dispatchEvent(new CustomEvent('qaahiroz-skip-previous'))
      );
      navigator.mediaSession.setActionHandler('nexttrack', () =>
        window.dispatchEvent(new CustomEvent('qaahiroz-skip-next'))
      );
    }

    // Start high-frequency position polling (16ms ~ 60fps)
    this.positionUpdateInterval = window.setInterval(() => {
      if (this.audio && !this.audio.paused) {
        this.handleTimeUpdate();
      }
    }, 16);
  }

  async play(): Promise<void> {
    if (!this.audio) throw new Error('Audio not initialized');
    
    if (this.audioContext?.state === 'suspended') {
      await this.audioContext.resume();
    }
    
    await this.audio.play();
  }

  async pause(): Promise<void> {
    if (!this.audio) throw new Error('Audio not initialized');
    this.audio.pause();
  }

  async togglePlay(): Promise<void> {
    if (!this.audio) throw new Error('Audio not initialized');
    if (this.audio.paused) {
      await this.play();
    } else {
      await this.pause();
    }
  }

  async stop(): Promise<void> {
    if (!this.audio) throw new Error('Audio not initialized');
    this.audio.pause();
    this.audio.currentTime = 0;
  }

  async seek(options: SeekOptions): Promise<void> {
    if (!this.audio) throw new Error('Audio not initialized');
    this.audio.currentTime = options.position / 1000;
  }

  async skipForward(seconds: number = 10): Promise<void> {
    if (!this.audio) throw new Error('Audio not initialized');
    this.audio.currentTime = Math.min(
      this.audio.currentTime + seconds,
      this.audio.duration
    );
  }

  async skipBackward(seconds: number = 10): Promise<void> {
    if (!this.audio) throw new Error('Audio not initialized');
    this.audio.currentTime = Math.max(this.audio.currentTime - seconds, 0);
  }

  async setVolume(options: SetVolumeOptions): Promise<void> {
    if (!this.audio || !this.gainNode) throw new Error('Audio not initialized');
    this.audio.volume = options.volume;
    this.gainNode.gain.value = options.volume;
  }

  async setPlaybackRate(options: SetPlaybackRateOptions): Promise<void> {
    if (!this.audio) throw new Error('Audio not initialized');
    this.audio.playbackRate = options.rate;
  }

  async setEqualizerBand(options: EqualizerBandOptions): Promise<void> {
    if (!this.equalizerNodes[options.band]) {
      throw new Error(`Invalid equalizer band: ${options.band}`);
    }
    this.equalizerNodes[options.band].gain.value = options.gain;
  }

  async resetEqualizer(): Promise<void> {
    this.equalizerNodes.forEach((node) => {
      node.gain.value = 0;
    });
  }

  async getPlaybackState(): Promise<PlaybackState> {
    if (!this.audio) {
      throw new Error('Audio not initialized');
    }
    return {
      isPlaying: !this.audio.paused,
      currentPosition: Math.floor(this.audio.currentTime * 1000),
      duration: Math.floor(this.audio.duration * 1000) || 0,
    };
  }

  async addToFavorites(filePath: string): Promise<void> {
    if (!this.favorites.includes(filePath)) {
      this.favorites.push(filePath);
    }
  }

  async removeFromFavorites(filePath: string): Promise<void> {
    this.favorites = this.favorites.filter((f) => f !== filePath);
  }

  async getFavorites(): Promise<string[]> {
    return [...this.favorites];
  }

  // Cleanup
  destroy() {
    if (this.positionUpdateInterval) {
      clearInterval(this.positionUpdateInterval);
    }
    if (this.audio) {
      this.audio.removeEventListener('timeupdate', this.handleTimeUpdate);
      this.audio.removeEventListener('loadedmetadata', this.handleLoadedMetadata);
      this.audio.removeEventListener('ended', this.handleEnded);
      this.audio.removeEventListener('error', this.handleError);
      this.audio.pause();
      this.audio.src = '';
    }
    if (this.audioContext) {
      this.audioContext.close();
    }
  }
}
