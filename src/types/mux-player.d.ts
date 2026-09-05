import type React from "react";
import type MuxPlayerElement from "@mux/mux-player";

export interface MuxPlayerAttributes extends React.HTMLAttributes<MuxPlayerElement> {
  src?: string;
  "playback-id"?: string;
  playbackId?: string;
  poster?: string;
  autoplay?: boolean | string;
  autoPlay?: boolean | string;
  playsinline?: boolean | string;
  playsInline?: boolean | string;
  controls?: boolean | string;
  loop?: boolean | string;
  muted?: boolean | string;
  "accent-color"?: string;
  accentColor?: string;
  "primary-color"?: string;
  primaryColor?: string;
  "secondary-color"?: string;
  secondaryColor?: string;
  "stream-type"?: "on-demand" | "live" | "ll-live" | string;
  streamType?: "on-demand" | "live" | "ll-live" | string;
  "metadata-video-title"?: string;
  "metadata-video-id"?: string;
  "metadata-viewer-user-id"?: string;
  "prefer-playback"?: "mse" | "native" | string;
  preferPlayback?: "mse" | "native" | string;
  forwardSeekOffset?: number;
  backwardSeekOffset?: number;
  "start-time"?: number;
  startTime?: number;
  ref?: React.Ref<MuxPlayerElement>;
  [key: string]: any;
}

declare global {
  namespace JSX {
    interface IntrinsicElements {
      "mux-player": MuxPlayerAttributes;
    }
  }

  namespace React {
    namespace JSX {
      interface IntrinsicElements {
        "mux-player": MuxPlayerAttributes;
      }
    }
  }
}

