/**
 * VideoPlayer.tsx
 *
 * Video player powered by Mux Player (@mux/mux-player).
 * Features:
 *  - Native Mux Playback ID support (automatic adaptive HLS streaming, timeline previews, Mux Data)
 *  - Direct HLS (.m3u8) and MP4 video URL fallback
 *  - Brand-themed controls (Playtime red accent color)
 *  - Responsive adaptive controls and fullscreen / picture-in-picture support
 */

import {
  useEffect,
  useRef,
  forwardRef,
  useImperativeHandle,
  useMemo,
} from "react";
import "@mux/mux-player";
import type MuxPlayerElement from "@mux/mux-player";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface VideoPlayerProps {
  /** Video source URL (HLS master playlist *.m3u8, MP4, etc.) or Mux Playback ID. */
  src?: string;

  /** Optional explicit Mux Playback ID */
  playbackId?: string;

  /** Optional video title (displayed in player UI and reported to Mux Data). */
  title?: string;

  /** Optional poster image shown before playback begins. */
  poster?: string;

  /** Whether to start playback automatically (default: false). */
  autoPlay?: boolean;

  /** Additional className applied to the outermost wrapper div. */
  className?: string;

  /** Accent color for player controls (defaults to brand red #ef4444). */
  accentColor?: string;

  /** Stream type: 'on-demand' | 'live' | 'll-live' (default: 'on-demand'). */
  streamType?: "on-demand" | "live" | "ll-live";

  /** Force HLS mode flag for backward-compatibility. */
  isHls?: boolean;

  /** Called when playback starts. */
  onPlay?: () => void;

  /** Called when playback is paused. */
  onPause?: () => void;

  /** Called when playback finishes. */
  onEnded?: () => void;

  /** Called as playback progresses with (currentTime, duration). */
  onTimeUpdate?: (currentTime: number, duration: number) => void;

  /** Called when playback encounters an error. */
  onError?: (error: any) => void;

  /** Backward-compatible alias for HLS errors. */
  onHlsError?: (data: any) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Resolves whether the source is a Mux playback ID or a standard video URL.
 */
function resolveVideoSource(src?: string, explicitPlaybackId?: string): {
  playbackId?: string;
  mediaSrc?: string;
} {
  if (explicitPlaybackId) {
    return { playbackId: explicitPlaybackId };
  }

  if (!src) {
    return {};
  }

  const clean = src.trim();

  // 1. Check for stream.mux.com URL
  const muxStreamMatch = clean.match(/stream\.mux\.com\/([a-zA-Z0-9_-]+)(?:\.m3u8)?/i);
  if (muxStreamMatch && muxStreamMatch[1]) {
    return { playbackId: muxStreamMatch[1] };
  }

  // 2. Check for player.mux.com URL
  const muxPlayerMatch = clean.match(/player\.mux\.com\/([a-zA-Z0-9_-]+)/i);
  if (muxPlayerMatch && muxPlayerMatch[1]) {
    return { playbackId: muxPlayerMatch[1] };
  }

  // 3. Check for standalone Mux Playback ID (alphanumeric string without slashes/dots)
  const isMuxId = /^[a-zA-Z0-9_-]{10,64}$/.test(clean);
  if (isMuxId) {
    return { playbackId: clean };
  }

  // 4. Default to standard URL
  return { mediaSrc: clean };
}

// ─── Component ────────────────────────────────────────────────────────────────

const VideoPlayer = forwardRef<MuxPlayerElement, VideoPlayerProps>(
  (
    {
      src = "",
      playbackId: explicitPlaybackId,
      title,
      poster,
      autoPlay = false,
      className = "",
      accentColor = "#ef4444",
      streamType = "on-demand",
      onPlay,
      onPause,
      onEnded,
      onTimeUpdate,
      onError,
      onHlsError,
    },
    ref
  ) => {
    const playerRef = useRef<MuxPlayerElement | null>(null);

    // Expose MuxPlayerElement to forwarded ref
    useImperativeHandle(ref, () => playerRef.current as MuxPlayerElement);

    const { playbackId, mediaSrc } = useMemo(
      () => resolveVideoSource(src, explicitPlaybackId),
      [src, explicitPlaybackId]
    );

    // Event listeners attached directly to custom element
    useEffect(() => {
      const player = playerRef.current;
      if (!player) return;

      const handlePlay = () => onPlay?.();
      const handlePause = () => onPause?.();
      const handleEnded = () => onEnded?.();
      const handleTimeUpdate = () => {
        onTimeUpdate?.(player.currentTime, player.duration || 0);
      };
      const handleError = (e: any) => {
        onError?.(e);
        onHlsError?.(e);
      };

      player.addEventListener("play", handlePlay);
      player.addEventListener("pause", handlePause);
      player.addEventListener("ended", handleEnded);
      player.addEventListener("timeupdate", handleTimeUpdate);
      player.addEventListener("error", handleError);

      return () => {
        player.removeEventListener("play", handlePlay);
        player.removeEventListener("pause", handlePause);
        player.removeEventListener("ended", handleEnded);
        player.removeEventListener("timeupdate", handleTimeUpdate);
        player.removeEventListener("error", handleError);
      };
    }, [onPlay, onPause, onEnded, onTimeUpdate, onError, onHlsError]);

    return (
      <div className={`relative w-full h-full bg-black overflow-hidden flex items-center justify-center ${className}`}>
        <mux-player
          ref={playerRef}
          playback-id={playbackId}
          src={mediaSrc}
          poster={poster}
          autoplay={autoPlay ? true : undefined}
          playsinline
          controls
          accent-color={accentColor}
          stream-type={streamType}
          metadata-video-title={title}
          style={{
            width: "100%",
            height: "100%",
            display: "block",
            ["--media-object-fit" as any]: "contain",
          }}
        />
      </div>
    );
  }
);

VideoPlayer.displayName = "VideoPlayer";

export default VideoPlayer;
