import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLyrics } from '../hooks/useLyrics';
import { usePlayerStore } from '../store/usePlayerStore';
import { Music, FileText } from 'lucide-react';
import { cn } from '../utils/cn';

interface LyricsPlayerProps {
  className?: string;
  showControls?: boolean;
}

export const LyricsPlayer: React.FC<LyricsPlayerProps> = ({
  className,
  showControls = true,
}) => {
  const {
    lyrics,
    activeLineIndex,
    isLoading,
    error,
    hasWordLevel,
    scrollContainerRef,
    activeLineRef,
    clearLyrics,
    getStyledLyrics,
  } = useLyrics();

  const currentTrack = usePlayerStore((state) => state.currentTrack);
  const styledLyrics = getStyledLyrics();

  // Empty state
  if (lyrics.length === 0 && !isLoading) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center h-full p-8 text-center',
          className
        )}
      >
        <div className="w-20 h-20 mb-4 rounded-full bg-surface-variant flex items-center justify-center">
          <Music className="w-10 h-10 text-on-surface-variant opacity-50" />
        </div>
        <h3 className="text-lg font-medium text-on-surface mb-2">No Lyrics Available</h3>
        <p className="text-sm text-on-surface-variant opacity-70">
          {currentTrack?.title
            ? `Lyrics for "${currentTrack.title}" are not available`
            : 'Lyrics will appear here when available'}
        </p>
        {showControls && (
          <button
            onClick={clearLyrics}
            className="mt-4 px-4 py-2 text-sm text-primary hover:text-primary-variant transition-colors"
          >
            Clear
          </button>
        )}
      </div>
    );
  }

  // Loading state
  if (isLoading) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center h-full p-8',
          className
        )}
      >
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full spin mb-4" />
        <p className="text-on-surface-variant">Loading lyrics...</p>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center h-full p-8 text-center',
          className
        )}
      >
        <div className="w-20 h-20 mb-4 rounded-full bg-error/20 flex items-center justify-center">
          <FileText className="w-10 h-10 text-error" />
        </div>
        <h3 className="text-lg font-medium text-on-surface mb-2">Error Loading Lyrics</h3>
        <p className="text-sm text-on-surface-variant opacity-70">{error}</p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative h-full flex flex-col overflow-hidden',
        className
      )}
    >
      {/* Word-level indicator */}
      {hasWordLevel && (
        <div className="absolute top-4 right-4 z-10">
          <span className="px-3 py-1 text-xs font-medium rounded-full bg-primary/20 text-primary">
            Word-Level Sync
          </span>
        </div>
      )}

      {/* Lyrics container with smooth scrolling */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-6 py-16 space-y-4 scrollbar-thin"
        style={{
          scrollBehavior: 'smooth',
        }}
      >
        <AnimatePresence>
          {styledLyrics.map((line, index) => (
            <LyricsLine
              key={`${line.lineIndex}-${index}`}
              line={line}
              isActive={line.isActive}
              isPrevious={line.isPrevious}
              isFuture={line.isFuture}
              ref={line.isActive ? activeLineRef : null}
            />
          ))}
        </AnimatePresence>

        {/* Spacer for better scrolling */}
        <div className="h-32" />
      </div>

      {/* Progress indicator */}
      {showControls && (
        <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-background to-transparent">
          <div className="flex items-center justify-center gap-2 text-xs text-on-surface-variant">
            <span>
              {activeLineIndex >= 0 ? `Line ${activeLineIndex + 1} of ${lyrics.length}` : 'No active line'}
            </span>
            {hasWordLevel && (
              <>
                <span>•</span>
                <span>Word-level sync enabled</span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface LyricsLineProps {
  line: {
    lineIndex: number;
    startTime: number;
    words: { word: string; startTime: number; endTime: number }[];
    fullText: string;
  };
  isActive: boolean;
  isPrevious: boolean;
  isFuture: boolean;
}

const LyricsLine = React.forwardRef<HTMLDivElement, LyricsLineProps>(
  ({ line, isActive, isPrevious, isFuture }, ref) => {
    const activeWordIndex = usePlayerStore((state) => state.activeWordIndex);
    const activeLineIndex = usePlayerStore((state) => state.activeLineIndex);
    const currentPosition = usePlayerStore((state) => state.currentPosition);

    // Calculate word-level progress
    const getWordStyle = (wordIndex: number, word: { word: string; startTime: number; endTime: number }) => {
      if (activeLineIndex !== line.lineIndex) {
        return {};
      }

      const isCurrentWord = wordIndex === activeWordIndex;
      const isPastWord = wordIndex < activeWordIndex;

      if (isCurrentWord) {
        // Calculate fill progress within the word
        const duration = word.endTime - word.startTime;
        const progress = Math.max(0, Math.min(1, (currentPosition - word.startTime) / duration));
        
        return {
          background: `linear-gradient(90deg, var(--color-primary) ${progress * 100}%, var(--color-on-surface-variant) ${progress * 100}%)`,
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
        };
      }

      if (isPastWord) {
        return {
          color: 'var(--color-primary)',
          opacity: 0.7,
        };
      }

      return {
        opacity: 0.3,
      };
    };

    return (
      <motion.div
        ref={ref}
        initial={false}
        animate={{
          opacity: isActive ? 1 : isPrevious ? 0.5 : 0.2,
          scale: isActive ? 1.05 : 1,
          filter: isFuture ? 'blur(2px)' : 'none',
          y: isActive ? 0 : isPrevious ? -8 : 8,
        }}
        transition={{
          duration: 0.3,
          ease: [0.4, 0, 0.2, 1],
        }}
        className={cn(
          'lyric-line py-2 px-4 rounded-lg transition-all duration-300',
          isActive && 'lyric-line-active bg-surface/30',
          isPrevious && 'lyric-line-previous',
          isFuture && 'lyric-line-future'
        )}
      >
        {/* Word-level rendering */}
        {line.words.length > 1 ? (
          <p className="text-center leading-relaxed">
            {line.words.map((word, wordIndex) => (
              <span
                key={wordIndex}
                className="inline transition-all duration-150"
                style={getWordStyle(wordIndex, word)}
              >
                {word.word}
                {wordIndex < line.words.length - 1 ? ' ' : ''}
              </span>
            ))}
          </p>
        ) : (
          // Line-level rendering (standard LRC)
          <p className="text-center leading-relaxed">{line.fullText}</p>
        )}
      </motion.div>
    );
  }
);

LyricsLine.displayName = 'LyricsLine';

export default LyricsPlayer;
