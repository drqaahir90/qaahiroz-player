import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Play, Pause, SkipBack, SkipForward, Volume2, VolumeX,
  Repeat, Shuffle, ListMusic,
  Maximize2, Minimize2, Heart, MoreVertical,
  Music2, FileText, Sliders
} from 'lucide-react';
import { useAudio } from './hooks/useAudio';
import { useDynamicTheme } from './hooks/useDynamicTheme';
import { usePlayerStore } from './store/usePlayerStore';
import LyricsPlayer from './components/LyricsPlayer';
import { cn } from './utils/cn';

export default function App() {
  const {
    currentTrack,
    isPlaying,
    currentPosition,
    duration,
    isLoading,
    togglePlay,
    seek,
    skipToNext,
    skipToPrevious,
    volume,
    repeatMode,
  } = useAudio({ autoPlay: false });

  useDynamicTheme({
    albumArtUri: currentTrack?.albumArtUri || null,
    enabled: true,
  });

  const { showLyrics, showEqualizer, showPlaylist, isFullscreen } = usePlayerStore();
  const toggleLyrics = usePlayerStore((state) => state.toggleLyrics);
  const toggleEqualizer = usePlayerStore((state) => state.toggleEqualizer);
  const togglePlaylist = usePlayerStore((state) => state.togglePlaylist);
  const toggleFullscreen = usePlayerStore((state) => state.toggleFullscreen);
  const cycleRepeat = usePlayerStore((state) => state.cycleRepeat);
  const toggleShuffle = usePlayerStore((state) => state.toggleShuffle);
  const isShuffled = usePlayerStore((state) => state.isShuffled);
  const setVolume = usePlayerStore((state) => state.setVolume);

  const [showVolumeSlider, setShowVolumeSlider] = useState(false);

  // Format time display
  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  // Handle progress bar click
  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = x / rect.width;
    seek(Math.floor(percentage * duration));
  };

  // Demo track data (in production, this would come from DatabasePlugin)
  useEffect(() => {
    if (!currentTrack) {
      // Set a demo track
      usePlayerStore.getState().setQueue([
        {
          id: 'demo-1',
          title: 'Midnight Dreams',
          artist: 'Synthwave Artist',
          album: 'Neon Nights',
          duration: 245000,
          filePath: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
          albumArtUri: 'https://picsum.photos/seed/music1/500/500',
          trackNumber: 1,
        },
        {
          id: 'demo-2',
          title: 'Electric Sunset',
          artist: 'Retro Wave',
          album: 'Digital Horizons',
          duration: 198000,
          filePath: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
          albumArtUri: 'https://picsum.photos/seed/music2/500/500',
          trackNumber: 2,
        },
      ], 0);
    }
  }, [currentTrack]);

  return (
    <div className={cn(
      'relative min-h-screen overflow-hidden transition-colors duration-500',
      isFullscreen ? 'h-screen' : 'min-h-screen'
    )}>
      {/* Dynamic blur background */}
      <div
        className="album-blur-bg"
        style={{
          backgroundImage: currentTrack?.albumArtUri ? `url(${currentTrack.albumArtUri})` : 'none',
        }}
      />

      {/* Gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-background/60 via-background/80 to-background" />

      {/* Main content */}
      <div className="relative z-10 flex flex-col h-screen safe-top safe-bottom">
        {/* Header */}
        <header className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <motion.div
              initial={{ rotate: 0 }}
              animate={{ rotate: isPlaying ? 360 : 0 }}
              transition={{ duration: 3, repeat: isPlaying ? Infinity : 0, ease: 'linear' }}
              className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center"
            >
              <Music2 className="w-5 h-5 text-on-primary" />
            </motion.div>
            <div>
              <h1 className="text-lg font-semibold text-on-surface">QAAHIROZ</h1>
              <p className="text-xs text-on-surface-variant">Music Player</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleEqualizer}
              className={cn(
                'p-2 rounded-full transition-colors',
                showEqualizer ? 'bg-primary/20 text-primary' : 'text-on-surface-variant hover:bg-surface-variant'
              )}
            >
              <Sliders className="w-5 h-5" />
            </button>
            <button
              onClick={toggleLyrics}
              className={cn(
                'p-2 rounded-full transition-colors',
                showLyrics ? 'bg-primary/20 text-primary' : 'text-on-surface-variant hover:bg-surface-variant'
              )}
            >
              <FileText className="w-5 h-5" />
            </button>
            <button
              onClick={togglePlaylist}
              className={cn(
                'p-2 rounded-full transition-colors',
                showPlaylist ? 'bg-primary/20 text-primary' : 'text-on-surface-variant hover:bg-surface-variant'
              )}
            >
              <ListMusic className="w-5 h-5" />
            </button>
            <button
              onClick={toggleFullscreen}
              className="p-2 rounded-full text-on-surface-variant hover:bg-surface-variant transition-colors"
            >
              {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
            </button>
          </div>
        </header>

        {/* Main player area */}
        <main className="flex-1 flex flex-col md:flex-row gap-4 p-4 overflow-hidden">
          {/* Album art and controls */}
          <div className="flex-1 flex flex-col">
            {/* Album art */}
            <motion.div
              className="relative aspect-square max-w-md mx-auto mb-6"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5 }}
            >
              <div className="absolute inset-0 rounded-3xl overflow-hidden shadow-2xl">
                <img
                  src={currentTrack?.albumArtUri || 'https://picsum.photos/seed/default/500/500'}
                  alt={currentTrack?.album || 'Album art'}
                  className="w-full h-full object-cover"
                />
                {/* Vinyl effect overlay */}
                <div className={cn(
                  'absolute inset-0 rounded-3xl transition-opacity duration-300',
                  isPlaying ? 'opacity-0' : 'opacity-30 bg-black/30'
                )} />
              </div>

              {/* Loading indicator */}
              {isLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-3xl">
                  <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full spin" />
                </div>
              )}
            </motion.div>

            {/* Track info */}
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-on-surface mb-1 line-clamp-1">
                {currentTrack?.title || 'No Track Selected'}
              </h2>
              <p className="text-on-surface-variant line-clamp-1">
                {currentTrack?.artist || 'Unknown Artist'}
              </p>
            </div>

            {/* Progress bar */}
            <div className="mb-4">
              <div
                className="relative h-2 bg-surface-variant rounded-full cursor-pointer group"
                onClick={handleProgressClick}
              >
                <motion.div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-primary to-secondary rounded-full"
                  style={{ width: `${duration > 0 ? (currentPosition / duration) * 100 : 0}%` }}
                  transition={{ duration: 0.1 }}
                />
                {/* Thumb */}
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-on-surface rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ left: `calc(${duration > 0 ? (currentPosition / duration) * 100 : 0}% - 8px)` }}
                />
              </div>
              <div className="flex justify-between text-xs text-on-surface-variant mt-2">
                <span>{formatTime(currentPosition)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            {/* Playback controls */}
            <div className="flex items-center justify-center gap-4 mb-6">
              <button
                onClick={toggleShuffle}
                className={cn(
                  'p-2 rounded-full transition-colors',
                  isShuffled ? 'text-primary' : 'text-on-surface-variant'
                )}
              >
                <Shuffle className="w-5 h-5" />
              </button>

              <button
                onClick={skipToPrevious}
                className="p-3 rounded-full text-on-surface hover:bg-surface-variant transition-colors"
              >
                <SkipBack className="w-6 h-6" />
              </button>

              <button
                onClick={togglePlay}
                disabled={isLoading}
                className="w-16 h-16 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-on-primary shadow-lg hover:shadow-xl transition-all hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isPlaying ? (
                  <Pause className="w-8 h-8" />
                ) : (
                  <Play className="w-8 h-8 ml-1" />
                )}
              </button>

              <button
                onClick={skipToNext}
                className="p-3 rounded-full text-on-surface hover:bg-surface-variant transition-colors"
              >
                <SkipForward className="w-6 h-6" />
              </button>

              <button
                onClick={cycleRepeat}
                className={cn(
                  'p-2 rounded-full transition-colors',
                  repeatMode !== 'off' ? 'text-primary' : 'text-on-surface-variant'
                )}
              >
                <Repeat className="w-5 h-5" />
              </button>
            </div>

            {/* Bottom controls */}
            <div className="flex items-center justify-center gap-4">
              <button className="p-2 rounded-full text-on-surface-variant hover:bg-surface-variant transition-colors">
                <Heart className="w-5 h-5" />
              </button>

              <div className="relative">
                <button
                  onClick={() => setShowVolumeSlider(!showVolumeSlider)}
                  onMouseEnter={() => setShowVolumeSlider(true)}
                  className="p-2 rounded-full text-on-surface-variant hover:bg-surface-variant transition-colors"
                >
                  {volume === 0 ? (
                    <VolumeX className="w-5 h-5" />
                  ) : (
                    <Volume2 className="w-5 h-5" />
                  )}
                </button>

                <AnimatePresence>
                  {showVolumeSlider && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 p-3 glass-panel rounded-xl"
                      onMouseLeave={() => setShowVolumeSlider(false)}
                    >
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.01"
                        value={volume}
                        onChange={(e) => setVolume(parseFloat(e.target.value))}
                        className="w-24 h-1"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <button className="p-2 rounded-full text-on-surface-variant hover:bg-surface-variant transition-colors">
                <MoreVertical className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Lyrics panel */}
          <AnimatePresence>
            {showLyrics && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="flex-1 md:max-w-md glass-panel rounded-3xl overflow-hidden"
              >
                <LyricsPlayer />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Equalizer panel */}
        <AnimatePresence>
          {showEqualizer && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="p-4 glass-panel mx-4 mb-4 rounded-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-on-surface">Equalizer</h3>
                <button
                  onClick={toggleEqualizer}
                  className="text-on-surface-variant hover:text-on-surface"
                >
                  <Minimize2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-end justify-center gap-2 h-32">
                {[32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000].map((freq) => (
                  <div key={freq} className="flex flex-col items-center gap-1">
                    <div className="w-6 h-24 bg-surface-variant rounded-full overflow-hidden relative">
                      <motion.div
                        className="absolute bottom-0 left-0 right-0 equalizer-bar"
                        style={{ height: '50%' }}
                      />
                    </div>
                    <span className="text-xs text-on-surface-variant">{freq >= 1000 ? `${freq / 1000}k` : freq}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Playlist panel */}
        <AnimatePresence>
          {showPlaylist && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="absolute bottom-20 left-4 right-4 glass-panel rounded-2xl overflow-hidden"
              style={{ maxHeight: '40vh' }}
            >
              <div className="p-4 border-b border-surface-variant">
                <h3 className="text-sm font-medium text-on-surface">Queue</h3>
              </div>
              <div className="overflow-y-auto p-2">
                <div className="p-4 text-center text-on-surface-variant">
                  <ListMusic className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Queue will appear here</p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
