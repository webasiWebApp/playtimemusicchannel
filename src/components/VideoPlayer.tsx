/**
 * VideoPlayer.tsx
 *
 * Drop-in replacement for the inline <video> elements in Index.tsx and
 * CategoryPage.tsx. Adds HLS adaptive bitrate streaming via hls.js while
 * remaining fully backward-compatible with plain MP4 src URLs.
 *
 * Features:
 *  - HLS detection: any src ending in .m3u8 or explicit `isHls` prop
 *  - hls.js path: used on browsers that support Media Source Extensions
 *    (Chrome, Firefox, Edge, most Android browsers)
 *  - Native HLS path: Safari (and iOS) which natively support HLS but
 *    not MSE — detected via canPlayType('application/vnd.apple.mpegurl')
 *  - Graceful error state: banner shown when neither path is available
 *  - Buffering spinner: tied to <video> `waiting`/`stalled` and
 *    `playing`/`canplay` events — appears while segments are loading
 *  - Plain MP4 pass-through: when src is not HLS, works exactly as the
 *    original <video> element did
 */

import {
  useEffect,
  useRef,
  useState,
  forwardRef,
  useImperativeHandle,
} from "react";
import Hls from "hls.js";
import { Loader2, AlertCircle } from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface VideoPlayerProps {
  /** Video source URL. Accepts:
   *  - An HLS master playlist URL (*.m3u8)
   *  - A plain MP4 / WebM URL (falls back to native <video> behaviour)
   */
  src: string;

  /** Optional poster image shown before playback begins. */
  poster?: string;

  /** Whether to start playback automatically (default: false). */
  autoPlay?: boolean;

  /** Additional className applied to the outermost wrapper div. */
  className?: string;

  /** Force HLS mode regardless of the src extension (optional). */
  isHls?: boolean;

  /** Called when the video element emits "play". */
  onPlay?: () => void;

  /** Called when the video element emits "pause". */
  onPause?: () => void;

  /** Called when the video element emits "ended". */
  onEnded?: () => void;

  /** Called when the video element emits "timeupdate". */
  onTimeUpdate?: (currentTime: number, duration: number) => void;

  /** Called when hls.js emits an error (HLS mode only). */
  onHlsError?: (data: Hls.errorData) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const isHlsUrl = (src: string) =>
  src.includes(".m3u8") || src.endsWith("/hls");

// ─── Component ────────────────────────────────────────────────────────────────

const VideoPlayer = forwardRef<HTMLVideoElement, VideoPlayerProps>(
  (
    {
      src,
      poster,
      autoPlay = false,
      className = "",
      isHls: isHlsProp,
      onPlay,
      onPause,
      onEnded,
      onTimeUpdate,
      onHlsError,
    },
    ref
  ) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const hlsRef = useRef<Hls | null>(null);

    const [isBuffering, setIsBuffering] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Expose the underlying HTMLVideoElement via ref (preserves existing
    // usage patterns if any parent ever accesses the video node directly).
    useImperativeHandle(ref, () => videoRef.current as HTMLVideoElement);

    const hlsMode = isHlsProp !== undefined ? isHlsProp : isHlsUrl(src);

    // ── Effect: mount / src-change ──────────────────────────────────────────
    useEffect(() => {
      const video = videoRef.current;
      if (!video || !src) return;

      setErrorMsg(null);
      setIsBuffering(false);

      // Tear down any previous hls.js instance before re-initialising
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }

      if (!hlsMode) {
        // ── Plain MP4 / WebM path ─────────────────────────────────────────
        video.src = src;
        if (autoPlay) video.play().catch(() => undefined);
        return;
      }

      // ── HLS path ─────────────────────────────────────────────────────────

      if (Hls.isSupported()) {
        // hls.js path (Chrome, Firefox, Edge, most Android browsers)
        const hls = new Hls({
          // Start at the lowest quality so playback begins instantly,
          // then let ABR ramp up quality as bandwidth allows.
          startLevel: -1,
          // Cap initial level selection using the first-level bandwidth cap.
          abrEwmaDefaultEstimate: 500_000,
          // Maximum buffer to hold ahead of current time (seconds).
          maxBufferLength: 30,
          maxMaxBufferLength: 60,
          // Recover automatically from most network errors.
          enableWorker: true,
          lowLatencyMode: false,
        });

        hls.loadSource(src);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (autoPlay) video.play().catch(() => undefined);
        });

        hls.on(Hls.Events.ERROR, (_event, data) => {
          onHlsError?.(data);
          if (data.fatal) {
            switch (data.type) {
              case Hls.ErrorTypes.NETWORK_ERROR:
                // Try to recover from network errors
                hls.startLoad();
                break;
              case Hls.ErrorTypes.MEDIA_ERROR:
                hls.recoverMediaError();
                break;
              default:
                setErrorMsg(
                  "An unrecoverable streaming error occurred. Please try again."
                );
                hls.destroy();
                break;
            }
          }
        });

        hlsRef.current = hls;
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        // Native HLS path (Safari on macOS / iOS)
        video.src = src;
        if (autoPlay) video.play().catch(() => undefined);
      } else {
        setErrorMsg(
          "Your browser does not support HLS streaming. Please try Chrome, Firefox, Edge, or Safari."
        );
      }

      // Cleanup when src changes or component unmounts
      return () => {
        if (hlsRef.current) {
          hlsRef.current.destroy();
          hlsRef.current = null;
        }
      };
    }, [src, hlsMode, autoPlay]);
    // onHlsError deliberately excluded — it's a callback, callers should
    // memoize it or accept it changing without re-mounting hls.

    // ── Effect: buffering indicator ─────────────────────────────────────────
    useEffect(() => {
      const video = videoRef.current;
      if (!video) return;

      const showSpinner = () => setIsBuffering(true);
      const hideSpinner = () => setIsBuffering(false);

      video.addEventListener("waiting", showSpinner);
      video.addEventListener("stalled", showSpinner);
      video.addEventListener("playing", hideSpinner);
      video.addEventListener("canplay", hideSpinner);
      video.addEventListener("canplaythrough", hideSpinner);

      return () => {
        video.removeEventListener("waiting", showSpinner);
        video.removeEventListener("stalled", showSpinner);
        video.removeEventListener("playing", hideSpinner);
        video.removeEventListener("canplay", hideSpinner);
        video.removeEventListener("canplaythrough", hideSpinner);
      };
    }, []);

    // ── Effect: external event callbacks ────────────────────────────────────
    useEffect(() => {
      const video = videoRef.current;
      if (!video) return;

      const handlePlay = () => onPlay?.();
      const handlePause = () => onPause?.();
      const handleEnded = () => onEnded?.();
      const handleTimeUpdate = () =>
        onTimeUpdate?.(video.currentTime, video.duration);

      video.addEventListener("play", handlePlay);
      video.addEventListener("pause", handlePause);
      video.addEventListener("ended", handleEnded);
      video.addEventListener("timeupdate", handleTimeUpdate);

      return () => {
        video.removeEventListener("play", handlePlay);
        video.removeEventListener("pause", handlePause);
        video.removeEventListener("ended", handleEnded);
        video.removeEventListener("timeupdate", handleTimeUpdate);
      };
    }, [onPlay, onPause, onEnded, onTimeUpdate]);

    // ── Render ───────────────────────────────────────────────────────────────
    return (
      <div className={`relative w-full h-full bg-black ${className}`}>
        {/* The <video> element — exactly the same attributes that were
            previously inlined in Index.tsx and CategoryPage.tsx */}
        <video
          ref={videoRef}
          poster={poster}
          controls
          playsInline
          className="w-full h-full object-contain"
          // autoPlay is handled programmatically above to satisfy browser
          // autoplay policies; the attribute is NOT set here to avoid a
          // double-play race condition with hls.js.
        />

        {/* Buffering spinner — shown during `waiting` / `stalled` events */}
        {isBuffering && !errorMsg && (
          <div
            className="absolute inset-0 flex items-center justify-center pointer-events-none"
            aria-label="Buffering…"
          >
            <div className="bg-black/50 rounded-full p-3">
              <Loader2
                size={40}
                className="text-white animate-spin"
              />
            </div>
          </div>
        )}

        {/* Error state */}
        {errorMsg && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 text-white text-center px-6 gap-3">
            <AlertCircle size={40} className="text-red-400" />
            <p className="text-sm font-body font-medium max-w-xs">{errorMsg}</p>
          </div>
        )}
      </div>
    );
  }
);

VideoPlayer.displayName = "VideoPlayer";

export default VideoPlayer;
