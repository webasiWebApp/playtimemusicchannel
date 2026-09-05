"use client";

/**
 * ============================================================================
 * components/VideoPlayer.tsx — Next.js (App Router) Adaptive HLS Video Player
 * ============================================================================
 *
 * HOW CHUNK-LOADING WORKS IN THIS COMPONENT:
 * ----------------------------------------------------------------------------
 * 1. THE HLS MANIFEST (.m3u8):
 *    Instead of serving one monolithic video file (e.g., a 2GB .mp4 that stalls
 *    or forces the client to download everything upfront), an HLS stream splits
 *    the media into a master playlist and short segments (typically 2–10 seconds
 *    each, encoded as .ts or .m4s fragments).
 *
 * 2. PROGRESSIVE CHUNK ACQUISITION:
 *    When initialized, hls.js downloads only the master manifest and the first
 *    media playlist. It then requests only the next 1–3 chunks necessary to
 *    fill an initial buffer (configured via `maxBufferLength: 30` seconds).
 *    As playback progresses, hls.js continuously purges past chunks and fetches
 *    subsequent chunks ahead of the playhead.
 *
 * 3. ADAPTIVE BITRATE STREAMING (ABR):
 *    Multiple renditions (e.g. 4K, 1080p, 720p, 480p) are listed in the manifest.
 *    By default (Auto mode), hls.js monitors the download speed of each chunk
 *    along with buffer fullness. If network bandwidth drops, it automatically
 *    switches to a lower bitrate for the next chunk without interrupting playback.
 *    Users can also override this by choosing a fixed rendition from `hls.levels`.
 *
 * 4. BROWSER DUAL-PATH ARCHITECTURE:
 *    - Safari / iOS: Supports native HLS in the <video> tag via AVPlayer.
 *    - Chrome / Firefox / Edge / Android: Uses hls.js to fetch chunks via
 *      fetch/XHR and feed them into the browser's Media Source Extensions (MSE).
 *
 * 5. MEMORY SAFETY & LIFECYCLE:
 *    On unmount or src change, `hls.destroy()` is called to abort active chunk
 *    downloads, detach media elements, and release SourceBuffers from memory.
 * ============================================================================
 */

import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  forwardRef,
  useImperativeHandle,
} from "react";
import Hls from "hls.js";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Settings,
  RotateCcw,
  RotateCw,
  Check,
  Loader2,
  AlertCircle,
  Layers,
  Radio,
} from "lucide-react";

// ─── Interfaces ───────────────────────────────────────────────────────────────

export interface QualityLevel {
  id: number; // -1 for Auto, 0..N for manual levels
  height: number;
  width?: number;
  bitrate: number;
  name: string;
}

export interface VideoPlayerProps {
  /**
   * The HLS manifest URL (*.m3u8) or Mux playback ID / stream URL.
   * Also accepts direct MP4 URLs as a graceful fallback.
   */
  src: string;

  /** Optional poster image displayed before video starts playing */
  poster?: string;

  /** Video title for overlay and accessibility */
  title?: string;

  /** Whether playback should begin automatically (default: false) */
  autoPlay?: boolean;

  /** Additional Tailwind or CSS classes applied to the root container */
  className?: string;

  /** Optional callback fired when playback starts */
  onPlay?: () => void;

  /** Optional callback fired when playback is paused */
  onPause?: () => void;

  /** Optional callback fired when playback finishes */
  onEnded?: () => void;

  /** Optional callback fired periodically during playback */
  onTimeUpdate?: (currentTime: number, duration: number) => void;

  /** Optional callback fired when a fatal or recoverable error occurs */
  onError?: (error: any) => void;

  /** Backward-compatible alias for HLS errors */
  onHlsError?: (data: any) => void;
}

// ─── Utility Helpers ─────────────────────────────────────────────────────────

/**
 * Formats time in seconds to mm:ss or hh:mm:ss.
 */
function formatTime(seconds: number): string {
  if (isNaN(seconds) || !isFinite(seconds) || seconds < 0) return "0:00";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  if (h > 0) {
    return `${h}:${pad(m)}:${pad(s)}`;
  }
  return `${m}:${pad(s)}`;
}

/**
 * Normalizes input source URLs. If given a Mux playback ID, converts to .m3u8.
 */
function normalizeHlsUrl(input: string): string {
  if (!input) return "";
  const trimmed = input.trim();

  // If a raw Mux playback ID is provided (e.g. "EcHgOK9coz5K4rjSwOkoE7Y7O01201YMIC200RI6lNxnhs")
  const isMuxId = /^[a-zA-Z0-9_-]{10,64}$/.test(trimmed) && !trimmed.includes("/");
  if (isMuxId) {
    return `https://stream.mux.com/${trimmed}.m3u8`;
  }

  // If a stream.mux.com without extension was provided
  const muxStreamMatch = trimmed.match(/^https?:\/\/stream\.mux\.com\/([a-zA-Z0-9_-]+)$/i);
  if (muxStreamMatch && muxStreamMatch[1]) {
    return `https://stream.mux.com/${muxStreamMatch[1]}.m3u8`;
  }

  return trimmed;
}

// ─── Component ────────────────────────────────────────────────────────────────

export const VideoPlayer = forwardRef<HTMLVideoElement, VideoPlayerProps>(
  (
    {
      src,
      poster,
      title,
      autoPlay = false,
      className = "",
      onPlay,
      onPause,
      onEnded,
      onTimeUpdate,
      onError,
      onHlsError,
    },
    ref
  ) => {
    // ── Element Refs ──────────────────────────────────────────────────────────
    const containerRef = useRef<HTMLDivElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const hlsRef = useRef<Hls | null>(null);
    const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const retryCountRef = useRef<number>(0);

    // Forward the underlying HTMLVideoElement
    useImperativeHandle(ref, () => videoRef.current as HTMLVideoElement);

    // ── Playback State ────────────────────────────────────────────────────────
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [bufferedEnd, setBufferedEnd] = useState(0);
    const [volume, setVolume] = useState(1);
    const [isMuted, setIsMuted] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showControls, setShowControls] = useState(true);

    // ── Chunk & Buffer Loading State ──────────────────────────────────────────
    const [isBuffering, setIsBuffering] = useState(false);
    const [isChunkLoading, setIsChunkLoading] = useState(false);
    const [currentChunkSn, setCurrentChunkSn] = useState<number | null>(null);

    // ── Quality & ABR State ───────────────────────────────────────────────────
    const [qualities, setQualities] = useState<QualityLevel[]>([]);
    const [currentQualityId, setCurrentQualityId] = useState<number>(-1); // -1 = Auto
    const [activeRendition, setActiveRendition] = useState<string>("Auto");
    const [showQualityMenu, setShowQualityMenu] = useState(false);

    // ── Error State ───────────────────────────────────────────────────────────
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const resolvedUrl = normalizeHlsUrl(src);

    // ── Effect: Initialize HLS or Native Player ──────────────────────────────
    useEffect(() => {
      const video = videoRef.current;
      if (!video || !resolvedUrl) return;

      // Reset state for new source
      setErrorMessage(null);
      setIsBuffering(true);
      setIsPlaying(false);
      setQualities([]);
      setCurrentQualityId(-1);
      setActiveRendition("Auto");
      retryCountRef.current = 0;

      // Safely tear down existing hls instance
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }

      // Check if browser has Media Source Extensions and hls.js is supported
      if (Hls.isSupported()) {
        /**
         * CHUNK-LOADING CONFIGURATION:
         * - maxBufferLength: Keeps up to 30 seconds of forward chunks in memory.
         * - maxMaxBufferLength: Strict 60s maximum buffer ceiling.
         * - capLevelToPlayerSize: Helps ABR not request 4K chunks when player is small.
         * - startLevel: -1 enables adaptive start (chooses optimal first chunk).
         */
        const hls = new Hls({
          startLevel: -1,
          capLevelToPlayerSize: true,
          maxBufferLength: 30,
          maxMaxBufferLength: 60,
          maxBufferSize: 60 * 1000 * 1000, // 60MB max SourceBuffer
          autoStartLoad: true,
          enableWorker: true,
          lowLatencyMode: false,
        });

        // 1. Manifest Parsed: Extract adaptive bitrate renditions (levels)
        hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
          const parsedLevels: QualityLevel[] = [
            { id: -1, height: 0, bitrate: 0, name: "Auto" },
          ];

          data.levels.forEach((level, index) => {
            const h = level.height;
            let label = `${h}p`;
            if (h >= 2160) label = "4K";
            else if (h >= 1440) label = "1440p (2K)";
            else if (h >= 1080) label = "1080p (HD)";
            else if (h >= 720) label = "720p";
            else if (h >= 480) label = "480p";
            else if (h >= 360) label = "360p";

            parsedLevels.push({
              id: index,
              height: h,
              width: level.width,
              bitrate: level.bitrate,
              name: label,
            });
          });

          // Sort descending by resolution (keep Auto first)
          const autoOption = parsedLevels[0];
          const manualOptions = parsedLevels.slice(1).sort((a, b) => b.height - a.height);
          setQualities([autoOption, ...manualOptions]);

          setIsBuffering(false);
          if (autoPlay) {
            video.play().catch(() => undefined);
          }
        });

        // 2. Chunk Fragment Lifecycle Events:
        // When a video segment chunk (.ts/.m4s) begins downloading over the wire
        hls.on(Hls.Events.FRAG_LOADING, (_event, data) => {
          setIsChunkLoading(true);
          if (data?.frag?.sn !== undefined) {
            setCurrentChunkSn(data.frag.sn);
          }
        });

        // When a chunk finishes downloading
        hls.on(Hls.Events.FRAG_LOADED, () => {
          setIsChunkLoading(false);
        });

        // When a chunk is being appended to the MSE SourceBuffer
        hls.on(Hls.Events.BUFFER_APPENDING, () => {
          setIsBuffering(true);
        });

        // When the chunk is successfully buffered in memory
        hls.on(Hls.Events.BUFFER_APPENDED, () => {
          setIsBuffering(false);
        });

        // 3. Adaptive Bitrate (ABR) Rendition Switch Notification:
        hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
          const active = hls.levels[data.level];
          if (active) {
            const label = active.height >= 2160 ? "4K" : `${active.height}p`;
            setActiveRendition(label);
          }
        });

        // 4. Robust Error Recovery:
        hls.on(Hls.Events.ERROR, (_event, data) => {
          onError?.(data);
          onHlsError?.(data);

          if (data.fatal) {
            switch (data.type) {
              case Hls.ErrorTypes.NETWORK_ERROR:
                if (retryCountRef.current < 4) {
                  retryCountRef.current += 1;
                  console.warn(
                    `[HLS.js] Network error loading chunk/manifest. Retrying (${retryCountRef.current}/4)...`
                  );
                  hls.startLoad();
                } else {
                  setErrorMessage("Network error: Failed to download stream chunks.");
                  hls.destroy();
                }
                break;

              case Hls.ErrorTypes.MEDIA_ERROR:
                console.warn("[HLS.js] Media error detected in segment buffer. Recovering...");
                hls.recoverMediaError();
                break;

              default:
                console.error("[HLS.js] Unrecoverable streaming error:", data);
                setErrorMessage("An unrecoverable error occurred during video streaming.");
                hls.destroy();
                break;
            }
          }
        });

        // Attach Media Source and load HLS manifest
        hls.attachMedia(video);
        hls.loadSource(resolvedUrl);
        hlsRef.current = hls;

      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        // Native HLS Path (Safari on macOS and iOS)
        video.src = resolvedUrl;
        if (autoPlay) {
          video.play().catch(() => undefined);
        }
      } else {
        // Direct MP4 fallback for browsers without HLS or MSE
        video.src = resolvedUrl;
        if (autoPlay) {
          video.play().catch(() => undefined);
        }
      }

      // ── Cleanup on unmount or URL change ────────────────────────────────────
      return () => {
        if (hlsRef.current) {
          hlsRef.current.destroy();
          hlsRef.current = null;
        }
      };
    }, [resolvedUrl, autoPlay, onError, onHlsError]);

    // ── Native Video Element Event Listeners ───────────────────────────────────
    useEffect(() => {
      const video = videoRef.current;
      if (!video) return;

      const handlePlay = () => {
        setIsPlaying(true);
        setIsBuffering(false);
        onPlay?.();
      };

      const handlePause = () => {
        setIsPlaying(false);
        onPause?.();
      };

      const handleEnded = () => {
        setIsPlaying(false);
        onEnded?.();
      };

      const handleTimeUpdate = () => {
        setCurrentTime(video.currentTime);
        setDuration(video.duration || 0);

        // Update buffered range progress bar for chunk visualization
        if (video.buffered && video.buffered.length > 0) {
          for (let i = 0; i < video.buffered.length; i++) {
            if (
              video.buffered.start(i) <= video.currentTime &&
              video.currentTime <= video.buffered.end(i)
            ) {
              setBufferedEnd(video.buffered.end(i));
              break;
            }
          }
        }

        onTimeUpdate?.(video.currentTime, video.duration || 0);
      };

      const handleWaiting = () => setIsBuffering(true);
      const handlePlaying = () => setIsBuffering(false);
      const handleCanPlay = () => setIsBuffering(false);

      video.addEventListener("play", handlePlay);
      video.addEventListener("pause", handlePause);
      video.addEventListener("ended", handleEnded);
      video.addEventListener("timeupdate", handleTimeUpdate);
      video.addEventListener("waiting", handleWaiting);
      video.addEventListener("playing", handlePlaying);
      video.addEventListener("canplay", handleCanPlay);

      return () => {
        video.removeEventListener("play", handlePlay);
        video.removeEventListener("pause", handlePause);
        video.removeEventListener("ended", handleEnded);
        video.removeEventListener("timeupdate", handleTimeUpdate);
        video.removeEventListener("waiting", handleWaiting);
        video.removeEventListener("playing", handlePlaying);
        video.removeEventListener("canplay", handleCanPlay);
      };
    }, [onPlay, onPause, onEnded, onTimeUpdate]);

    // ── Controls Autohide Timer ───────────────────────────────────────────────
    const resetControlsTimer = useCallback(() => {
      setShowControls(true);
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
      if (isPlaying) {
        controlsTimeoutRef.current = setTimeout(() => {
          setShowControls(false);
          setShowQualityMenu(false);
        }, 2500);
      }
    }, [isPlaying]);

    const handleMouseMove = () => {
      resetControlsTimer();
    };

    // ── Fullscreen Listeners ──────────────────────────────────────────────────
    useEffect(() => {
      const handleFullscreenChange = () => {
        setIsFullscreen(Boolean(document.fullscreenElement));
      };
      document.addEventListener("fullscreenchange", handleFullscreenChange);
      return () => {
        document.removeEventListener("fullscreenchange", handleFullscreenChange);
      };
    }, []);

    // ── Control Actions ───────────────────────────────────────────────────────
    const togglePlay = useCallback(() => {
      const video = videoRef.current;
      if (!video) return;
      if (video.paused || video.ended) {
        video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    }, []);

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
      const video = videoRef.current;
      if (!video) return;
      const targetTime = Number(e.target.value);
      video.currentTime = targetTime;
      setCurrentTime(targetTime);
    };

    const skipTime = (seconds: number) => {
      const video = videoRef.current;
      if (!video) return;
      video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + seconds));
    };

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const video = videoRef.current;
      if (!video) return;
      const newVol = Number(e.target.value);
      video.volume = newVol;
      setVolume(newVol);
      if (newVol > 0 && isMuted) {
        video.muted = false;
        setIsMuted(false);
      }
    };

    const toggleMute = () => {
      const video = videoRef.current;
      if (!video) return;
      const nextMute = !isMuted;
      video.muted = nextMute;
      setIsMuted(nextMute);
      if (!nextMute && volume === 0) {
        video.volume = 0.7;
        setVolume(0.7);
      }
    };

    const toggleFullscreen = async () => {
      const container = containerRef.current;
      if (!container) return;
      if (!document.fullscreenElement) {
        await container.requestFullscreen().catch(() => undefined);
      } else {
        await document.exitFullscreen().catch(() => undefined);
      }
    };

    const selectQuality = (levelId: number) => {
      setCurrentQualityId(levelId);
      setShowQualityMenu(false);

      if (hlsRef.current) {
        /**
         * Manual Quality Selection:
         * - Setting `hls.currentLevel = -1` returns player to Adaptive Bitrate (ABR).
         * - Setting `hls.currentLevel = N` locks player to specific rendition.
         */
        hlsRef.current.currentLevel = levelId;
      }
    };

    const retryPlayback = () => {
      setErrorMessage(null);
      retryCountRef.current = 0;
      if (hlsRef.current) {
        hlsRef.current.startLoad();
      } else if (videoRef.current) {
        videoRef.current.load();
        videoRef.current.play().catch(() => undefined);
      }
    };

    // Calculate percentage progress for progress bar and buffered chunk ranges
    const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
    const bufferedPercent = duration > 0 ? (bufferedEnd / duration) * 100 : 0;

    return (
      <div
        ref={containerRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => isPlaying && setShowControls(false)}
        className={`relative w-full h-full bg-black select-none overflow-hidden group font-body ${className}`}
      >
        {/* Native Video Element */}
        <video
          ref={videoRef}
          poster={poster}
          playsInline
          className="w-full h-full object-contain cursor-pointer"
          onClick={togglePlay}
        />

        {/* Video Title Header Overlay */}
        {title && showControls && (
          <div className="absolute top-0 left-0 right-0 p-4 bg-gradient-to-b from-black/80 via-black/40 to-transparent z-20 pointer-events-none transition-opacity duration-300">
            <h3 className="text-white text-base sm:text-lg font-semibold tracking-wide drop-shadow-md line-clamp-1">
              {title}
            </h3>
          </div>
        )}

        {/* Chunk Loading / Active ABR Indicator Badge */}
        {showControls && (
          <div className="absolute top-4 right-4 z-20 flex items-center gap-2 pointer-events-none">
            {isChunkLoading && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono bg-black/70 text-emerald-400 border border-emerald-500/30 backdrop-blur-md animate-pulse">
                <Radio size={12} className="text-emerald-400 animate-spin" />
                Chunk {currentChunkSn !== null ? `#${currentChunkSn}` : "loading"}
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-mono bg-black/60 text-white/90 border border-white/10 backdrop-blur-md">
              <Layers size={12} className="text-primary" />
              {currentQualityId === -1 ? `Auto (${activeRendition})` : activeRendition}
            </span>
          </div>
        )}

        {/* Buffering Spinner */}
        {isBuffering && !errorMessage && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 pointer-events-none z-30">
            <div className="flex flex-col items-center gap-2.5 bg-black/75 p-4 rounded-2xl backdrop-blur-md border border-white/10 shadow-2xl">
              <Loader2 size={36} className="text-primary animate-spin" />
              <span className="text-xs font-medium text-white/90">Buffering chunks…</span>
            </div>
          </div>
        )}

        {/* Error State Banner */}
        {errorMessage && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 z-40 p-6 text-center">
            <AlertCircle size={44} className="text-red-500 mb-3 animate-bounce" />
            <h4 className="text-white font-bold text-lg mb-1">Playback Error</h4>
            <p className="text-sm text-gray-300 max-w-md mb-4">{errorMessage}</p>
            <button
              onClick={retryPlayback}
              className="px-5 py-2 rounded-lg bg-primary text-white font-medium text-sm hover:bg-primary/90 transition-all shadow-lg active:scale-95"
            >
              Retry Stream
            </button>
          </div>
        )}

        {/* Big Center Play/Pause Overlay Button */}
        {!isPlaying && !isBuffering && !errorMessage && (
          <div
            onClick={togglePlay}
            className="absolute inset-0 flex items-center justify-center bg-black/30 cursor-pointer z-20"
          >
            <button
              aria-label="Play"
              className="p-5 rounded-full bg-primary/90 hover:bg-primary text-white shadow-2xl hover:scale-110 active:scale-95 transition-all"
            >
              <Play size={36} fill="white" className="ml-1" />
            </button>
          </div>
        )}

        {/* ── Bottom Controls Bar ───────────────────────────────────────────── */}
        <div
          className={`absolute bottom-0 left-0 right-0 z-30 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-4 transition-opacity duration-300 ${
            showControls ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        >
          {/* Seek Bar with Chunk-Buffered Ranges */}
          <div className="relative w-full h-5 flex items-center group/seek cursor-pointer mb-2">
            {/* Background track */}
            <div className="absolute left-0 right-0 h-1.5 bg-white/20 rounded-full overflow-hidden">
              {/* Buffered chunks progress bar */}
              <div
                className="h-full bg-white/40 transition-all duration-200"
                style={{ width: `${Math.min(100, Math.max(0, bufferedPercent))}%` }}
                title={`Buffered: ${formatTime(bufferedEnd)}`}
              />
            </div>

            {/* Played progress bar */}
            <div
              className="absolute left-0 h-1.5 bg-primary rounded-full pointer-events-none"
              style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
            />

            {/* Range Input for interactive scrubbing */}
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.1}
              value={currentTime}
              onChange={handleSeek}
              className="absolute w-full h-full opacity-0 cursor-pointer"
              aria-label="Seek progress"
            />

            {/* Playhead Scrubber Thumb */}
            <div
              className="absolute w-3.5 h-3.5 bg-primary rounded-full shadow-md pointer-events-none -translate-x-1/2 scale-0 group-hover/seek:scale-100 transition-transform"
              style={{ left: `${Math.min(100, Math.max(0, progressPercent))}%` }}
            />
          </div>

          {/* Control Buttons Row */}
          <div className="flex items-center justify-between gap-2 text-white">
            {/* Left Controls: Play/Pause, Skips, Time */}
            <div className="flex items-center gap-3">
              <button
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause" : "Play"}
                className="p-1.5 hover:text-primary transition-colors"
              >
                {isPlaying ? <Pause size={20} /> : <Play size={20} />}
              </button>

              <button
                onClick={() => skipTime(-10)}
                aria-label="Skip backward 10 seconds"
                className="p-1.5 text-white/80 hover:text-white transition-colors"
                title="Backward 10s"
              >
                <RotateCcw size={18} />
              </button>

              <button
                onClick={() => skipTime(10)}
                aria-label="Skip forward 10 seconds"
                className="p-1.5 text-white/80 hover:text-white transition-colors"
                title="Forward 10s"
              >
                <RotateCw size={18} />
              </button>

              {/* Volume & Slider */}
              <div className="flex items-center gap-2 group/volume">
                <button
                  onClick={toggleMute}
                  aria-label={isMuted ? "Unmute" : "Mute"}
                  className="p-1.5 text-white/80 hover:text-white transition-colors"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX size={20} className="text-red-400" />
                  ) : (
                    <Volume2 size={20} />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  className="w-16 sm:w-20 h-1 bg-white/30 accent-primary rounded-lg cursor-pointer"
                  aria-label="Volume slider"
                />
              </div>

              {/* Current / Total Duration */}
              <div className="text-xs font-mono text-white/80 ml-2">
                <span>{formatTime(currentTime)}</span>
                <span className="mx-1 text-white/40">/</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            {/* Right Controls: Quality Selector & Fullscreen */}
            <div className="flex items-center gap-3 relative">
              {/* Quality Selector Dropdown */}
              {qualities.length > 0 && (
                <div className="relative">
                  <button
                    onClick={() => setShowQualityMenu(!showQualityMenu)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono transition-colors ${
                      showQualityMenu
                        ? "bg-white/20 text-white"
                        : "text-white/80 hover:text-white bg-black/40 hover:bg-black/60"
                    }`}
                    aria-label="Quality settings"
                  >
                    <Settings size={15} />
                    <span>{currentQualityId === -1 ? "Auto" : activeRendition}</span>
                  </button>

                  {showQualityMenu && (
                    <div className="absolute bottom-9 right-0 w-44 bg-zinc-900/95 border border-white/10 rounded-xl shadow-2xl p-1.5 z-50 backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-150">
                      <div className="px-3 py-1.5 text-[11px] font-semibold text-white/50 uppercase tracking-wider border-b border-white/10">
                        Quality
                      </div>
                      <div className="mt-1 space-y-0.5 max-h-56 overflow-y-auto">
                        {qualities.map((level) => {
                          const isSelected = currentQualityId === level.id;
                          return (
                            <button
                              key={level.id}
                              onClick={() => selectQuality(level.id)}
                              className={`w-full flex items-center justify-between px-3 py-1.5 text-xs rounded-lg text-left transition-colors ${
                                isSelected
                                  ? "bg-primary text-white font-medium"
                                  : "text-white/80 hover:bg-white/10 hover:text-white"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                {isSelected && <Check size={14} className="stroke-[2.5]" />}
                                <span>{level.name}</span>
                              </div>
                              {level.id === -1 && (
                                <span className="text-[10px] text-white/60">
                                  ({activeRendition})
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Fullscreen Button */}
              <button
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                className="p-1.5 text-white/80 hover:text-white transition-colors"
              >
                {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

VideoPlayer.displayName = "VideoPlayer";

export default VideoPlayer;
