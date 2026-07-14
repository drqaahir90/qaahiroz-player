import { useState, useCallback, useEffect, useRef } from 'react';
import { usePlayerStore, type LyricsLine, type LyricsWord } from '../store/usePlayerStore';

// Enhanced LRC (ELRC) format parser
// Format: [mm:ss.xx] <mm:ss.xx> word <mm:ss.xx> word2
// Standard LRC: [mm:ss.xx] line text

interface ParseLyricsOptions {
  format?: 'lrc' | 'elrc' | 'auto';
  offset?: number; // Time offset in milliseconds
}

interface ParsedLyrics {
  lines: LyricsLine[];
  format: 'lrc' | 'elrc';
  hasWordLevel: boolean;
}

// Regex patterns for LRC parsing
const LINE_TIME_REGEX = /\[(\d{2}):(\d{2})\.(\d{2,3})\]/;
const WORD_TIME_REGEX = /<(\d{2}):(\d{2})\.(\d{2,3})>/;

/**
 * Parse Enhanced LRC (ELRC) lyrics with word-level timing
 */
export function parseELRCLyrics(lrcText: string, options: ParseLyricsOptions = {}): ParsedLyrics {
  const { offset = 0, format = 'auto' } = options;
  const lines: LyricsLine[] = [];
  let hasWordLevel = false;
  let detectedFormat: 'lrc' | 'elrc' = 'lrc';

  // Split into lines and filter empty ones
  const rawLines = lrcText.split('\n').filter((line) => line.trim() !== '');

  rawLines.forEach((rawLine, _lineIndex) => {
    // Skip metadata lines (e.g., [ti:Title], [ar:Artist])
    if (rawLine.match(/^\[(ti|ar|al|au|by|length|offset):/i)) {
      // Parse offset metadata if present
      const offsetMatch = rawLine.match(/^\[offset:(-?\d+)\]/i);
      if (offsetMatch) {
        // Metadata offset is in milliseconds
        return;
      }
      return;
    }

    // Parse line timestamp
    const lineTimeMatch = rawLine.match(LINE_TIME_REGEX);
    if (!lineTimeMatch) return;

    const lineMinutes = parseInt(lineTimeMatch[1], 10);
    const lineSeconds = parseInt(lineTimeMatch[2], 10);
    const lineMilliseconds = parseInt(lineTimeMatch[3].padEnd(3, '0').slice(0, 3), 10);
    const lineStartTime = (lineMinutes * 60 + lineSeconds) * 1000 + lineMilliseconds + offset;

    // Extract text after timestamp
    const textAfterTimestamp = rawLine.replace(LINE_TIME_REGEX, '').trim();

    // Check for word-level timing (ELRC format)
    const wordMatches = textAfterTimestamp.matchAll(WORD_TIME_REGEX);
    const words: LyricsWord[] = [];
    let fullText = '';

    if (format === 'elrc' || (format === 'auto' && WORD_TIME_REGEX.test(textAfterTimestamp))) {
      detectedFormat = 'elrc';
      hasWordLevel = true;

      // Parse word-level timing
      let lastIndex = 0;
      let wordIndex = 0;

      for (const match of wordMatches) {
        const wordStartTime =
          (parseInt(match[1], 10) * 60 + parseInt(match[2], 10)) * 1000 +
          parseInt(match[3].padEnd(3, '0').slice(0, 3), 10) +
          offset;

        // Extract word text between timestamps
        const wordText = textAfterTimestamp
          .substring(lastIndex, match.index)
          .trim()
          .replace(/[<>[\]:\d.]+/g, '')
          .trim();

        if (wordText) {
          // Calculate end time (start of next word or end of line)
          const nextMatch = Array.from(wordMatches)[wordIndex + 1];
          const wordEndTime = nextMatch
            ? (parseInt(nextMatch[1], 10) * 60 + parseInt(nextMatch[2], 10)) * 1000 +
              parseInt(nextMatch[3].padEnd(3, '0').slice(0, 3), 10) +
              offset
            : lineStartTime + 5000; // Default 5 second duration if no next word

          words.push({
            word: wordText,
            startTime: wordStartTime,
            endTime: wordEndTime,
          });
          fullText += wordText + ' ';
        }

        lastIndex = (match.index || 0) + match[0].length;
        wordIndex++;
      }

      // Add any remaining text
      const remainingText = textAfterTimestamp.substring(lastIndex).trim();
      if (remainingText && words.length > 0) {
        words[words.length - 1].word += ' ' + remainingText;
        fullText += remainingText;
      }
    } else {
      // Standard LRC - treat entire line as one "word"
      const cleanText = textAfterTimestamp.replace(/<[^>]*>/g, '').trim();
      if (cleanText) {
        words.push({
          word: cleanText,
          startTime: lineStartTime,
          endTime: lineStartTime + 4000, // Default 4 second duration
        });
        fullText = cleanText;
      }
    }

    if (words.length > 0) {
      lines.push({
        lineIndex: lines.length,
        startTime: lineStartTime,
        words,
        fullText: fullText.trim(),
      });
    }
  });

  // Sort lines by start time
  lines.sort((a, b) => a.startTime - b.startTime);

  // Update line indices after sorting
  lines.forEach((line, index) => {
    line.lineIndex = index;
  });

  return {
    lines,
    format: detectedFormat,
    hasWordLevel,
  };
}

/**
 * Hook for managing lyrics state and synchronization
 */
export function useLyrics() {
  const {
    lyrics,
    activeLineIndex,
    activeWordIndex,
    currentPosition,
    setLyrics,
    clearLyrics,
    updateLyricsSync,
  } = usePlayerStore();

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasWordLevel, setHasWordLevel] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const activeLineRef = useRef<HTMLDivElement>(null);

  // Load lyrics from text
  const loadLyrics = useCallback(
    (lrcText: string, options: ParseLyricsOptions = {}) => {
      setIsLoading(true);
      setError(null);

      try {
        const parsed = parseELRCLyrics(lrcText, options);
        setLyrics(parsed.lines);
        setHasWordLevel(parsed.hasWordLevel);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to parse lyrics';
        setError(errorMessage);
        console.error('Lyrics parsing error:', err);
      } finally {
        setIsLoading(false);
      }
    },
    [setLyrics]
  );

  // Load lyrics from URL
  const loadLyricsFromUrl = useCallback(
    async (url: string, options: ParseLyricsOptions = {}) => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`Failed to fetch lyrics: ${response.status}`);
        }
        const lrcText = await response.text();
        loadLyrics(lrcText, options);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load lyrics';
        setError(errorMessage);
        console.error('Lyrics fetch error:', err);
      } finally {
        setIsLoading(false);
      }
    },
    [loadLyrics]
  );

  // Auto-scroll to active line
  useEffect(() => {
    if (activeLineIndex >= 0 && scrollContainerRef.current && activeLineRef.current) {
      const container = scrollContainerRef.current;
      const activeLine = activeLineRef.current;

      const containerHeight = container.clientHeight;
      const lineTop = activeLine.offsetTop;
      const lineHeight = activeLine.clientHeight;

      // Center the active line in the container
      const targetScroll = lineTop - containerHeight / 2 + lineHeight / 2;

      container.scrollTo({
        top: targetScroll,
        behavior: 'smooth',
      });
    }
  }, [activeLineIndex]);

  // Get word-level progress within current line
  const getWordProgress = useCallback(() => {
    if (activeLineIndex < 0 || !lyrics[activeLineIndex]) {
      return { progress: 0, currentWord: null };
    }

    const line = lyrics[activeLineIndex];
    const currentWord = line.words[activeWordIndex] || null;

    if (!currentWord || activeWordIndex < 0) {
      return { progress: 0, currentWord: null };
    }

    const wordDuration = currentWord.endTime - currentWord.startTime;
    const wordProgress = (currentPosition - currentWord.startTime) / wordDuration;

    return {
      progress: Math.max(0, Math.min(1, wordProgress)),
      currentWord,
    };
  }, [activeLineIndex, activeWordIndex, currentPosition, lyrics]);

  // Get lyrics for display with styling info
  const getStyledLyrics = useCallback(() => {
    return lyrics.map((line, index) => {
      const isActive = index === activeLineIndex;
      const isPrevious = index < activeLineIndex;
      const isFuture = index > activeLineIndex;

      return {
        ...line,
        isActive,
        isPrevious,
        isFuture,
        style: {
          opacity: isActive ? 1 : isPrevious ? 0.5 : 0.2,
          filter: isFuture ? 'blur(2px)' : 'none',
          transform: isActive ? 'scale(1.05)' : 'scale(1)',
        },
      };
    });
  }, [lyrics, activeLineIndex]);

  return {
    // State
    lyrics,
    activeLineIndex,
    activeWordIndex,
    isLoading,
    error,
    hasWordLevel,

    // Refs
    scrollContainerRef,
    activeLineRef,

    // Actions
    loadLyrics,
    loadLyricsFromUrl,
    clearLyrics,
    updateLyricsSync,

    // Computed
    getWordProgress,
    getStyledLyrics,
  };
}
