#!/usr/bin/env bash
# =============================================================================
# transcode-to-hls.sh
#
# Transcodes a single input video into a multi-bitrate HLS package with
# renditions at 480p, 720p, 1080p, and 4K (if the source is ≥ 2160p).
#
# Usage:
#   ./scripts/transcode-to-hls.sh <input_video_path> <output_directory>
#
# Example:
#   ./scripts/transcode-to-hls.sh /videos/concert-4k.mp4 /output/hls/concert-4k
#
# Requirements:
#   - ffmpeg ≥ 4.0 (with libx264 and aac support)
#   - ffprobe (bundled with ffmpeg)
#
# Output layout:
#   <output_directory>/
#     master.m3u8           ← variant playlist (feed this URL to VideoPlayer)
#     480p/
#       playlist.m3u8
#       segment000.ts  segment001.ts  ...
#     720p/
#       playlist.m3u8
#       segment000.ts  ...
#     1080p/
#       playlist.m3u8
#       segment000.ts  ...
#     2160p/               ← only created when source height ≥ 2160
#       playlist.m3u8
#       segment000.ts  ...
#
# Bitrate ladder:
#   480p  → 1,400 kbps video + 128 kbps audio
#   720p  → 3,000 kbps video + 128 kbps audio
#   1080p → 6,000 kbps video + 192 kbps audio
#   2160p → 16,000 kbps video + 256 kbps audio
# =============================================================================

set -euo pipefail

# ─── Argument validation ─────────────────────────────────────────────────────

if [[ $# -lt 2 ]]; then
  echo "Usage: $0 <input_video_path> <output_directory>"
  exit 1
fi

INPUT="$1"
OUTPUT_DIR="$2"
SEGMENT_DURATION=6  # seconds per .ts chunk

if [[ ! -f "$INPUT" ]]; then
  echo "ERROR: Input file not found: $INPUT"
  exit 1
fi

if ! command -v ffmpeg &>/dev/null; then
  echo "ERROR: ffmpeg is not installed or not in PATH."
  echo "  Windows: winget install ffmpeg"
  echo "  macOS:   brew install ffmpeg"
  echo "  Ubuntu:  sudo apt install ffmpeg"
  exit 1
fi

# ─── Probe source resolution ─────────────────────────────────────────────────

SOURCE_HEIGHT=$(ffprobe -v error \
  -select_streams v:0 \
  -show_entries stream=height \
  -of csv=p=0 \
  "$INPUT")

echo "Source height: ${SOURCE_HEIGHT}p"
echo "Input:         $INPUT"
echo "Output dir:    $OUTPUT_DIR"
echo "Segment length: ${SEGMENT_DURATION}s"
echo ""

# ─── Prepare output directories ───────────────────────────────────────────────

mkdir -p "$OUTPUT_DIR/480p"
mkdir -p "$OUTPUT_DIR/720p"
mkdir -p "$OUTPUT_DIR/1080p"

INCLUDE_4K=false
if [[ "$SOURCE_HEIGHT" -ge 2160 ]]; then
  mkdir -p "$OUTPUT_DIR/2160p"
  INCLUDE_4K=true
fi

# ─── Build ffmpeg filter/stream arguments ────────────────────────────────────
# We use a single ffmpeg pass with the split filter so the input is only
# decoded once, producing all renditions simultaneously.
#
# Video codec : libx264 (H.264) — maximum device compatibility
# Audio codec : aac              — native AAC encoder
# Preset      : fast             — good encode speed / quality tradeoff
# CRF         : not used — we target a specific bitrate ladder via -b:v
# Segment type: mpegts (.ts)
# ─────────────────────────────────────────────────────────────────────────────

FFMPEG_ARGS=()

# Input
FFMPEG_ARGS+=(-i "$INPUT")

# Number of output streams (varies if 4K is included)
if $INCLUDE_4K; then
  NUM_RENDITIONS=4
else
  NUM_RENDITIONS=3
fi

# Split the video stream N ways for simultaneous scaling
SPLIT_FILTER="[v:0]split=${NUM_RENDITIONS}"
for i in $(seq 0 $((NUM_RENDITIONS - 1))); do
  SPLIT_FILTER+="[v${i}]"
done

FILTER_COMPLEX="${SPLIT_FILTER};"
FILTER_COMPLEX+="[v0]scale=w=-2:h=480[v480];"
FILTER_COMPLEX+="[v1]scale=w=-2:h=720[v720];"
FILTER_COMPLEX+="[v2]scale=w=-2:h=1080[v1080]"
if $INCLUDE_4K; then
  FILTER_COMPLEX+=";[v3]scale=w=-2:h=2160[v2160]"
fi

FFMPEG_ARGS+=(-filter_complex "$FILTER_COMPLEX")

# ─── 480p output ─────────────────────────────────────────────────────────────
FFMPEG_ARGS+=(
  -map "[v480]" -map a:0
  -c:v:0 libx264 -preset fast -b:v:0 1400k -maxrate:v:0 1600k -bufsize:v:0 2800k
  -c:a:0 aac -b:a:0 128k
  -hls_time "$SEGMENT_DURATION"
  -hls_playlist_type vod
  -hls_segment_filename "$OUTPUT_DIR/480p/segment%03d.ts"
  -hls_flags independent_segments
  "$OUTPUT_DIR/480p/playlist.m3u8"
)

# ─── 720p output ─────────────────────────────────────────────────────────────
FFMPEG_ARGS+=(
  -map "[v720]" -map a:0
  -c:v:1 libx264 -preset fast -b:v:1 3000k -maxrate:v:1 3500k -bufsize:v:1 6000k
  -c:a:1 aac -b:a:1 128k
  -hls_time "$SEGMENT_DURATION"
  -hls_playlist_type vod
  -hls_segment_filename "$OUTPUT_DIR/720p/segment%03d.ts"
  -hls_flags independent_segments
  "$OUTPUT_DIR/720p/playlist.m3u8"
)

# ─── 1080p output ────────────────────────────────────────────────────────────
FFMPEG_ARGS+=(
  -map "[v1080]" -map a:0
  -c:v:2 libx264 -preset fast -b:v:2 6000k -maxrate:v:2 7000k -bufsize:v:2 12000k
  -c:a:2 aac -b:a:2 192k
  -hls_time "$SEGMENT_DURATION"
  -hls_playlist_type vod
  -hls_segment_filename "$OUTPUT_DIR/1080p/segment%03d.ts"
  -hls_flags independent_segments
  "$OUTPUT_DIR/1080p/playlist.m3u8"
)

# ─── 4K / 2160p output (conditional) ─────────────────────────────────────────
if $INCLUDE_4K; then
  FFMPEG_ARGS+=(
    -map "[v2160]" -map a:0
    -c:v:3 libx264 -preset fast -b:v:3 16000k -maxrate:v:3 18000k -bufsize:v:3 32000k
    -c:a:3 aac -b:a:3 256k
    -hls_time "$SEGMENT_DURATION"
    -hls_playlist_type vod
    -hls_segment_filename "$OUTPUT_DIR/2160p/segment%03d.ts"
    -hls_flags independent_segments
    "$OUTPUT_DIR/2160p/playlist.m3u8"
  )
fi

# ─── Run ffmpeg ───────────────────────────────────────────────────────────────
echo "Starting transcode…  (this can take several minutes for large files)"
echo ""
ffmpeg "${FFMPEG_ARGS[@]}"

# ─── Write master.m3u8 ────────────────────────────────────────────────────────
# Build the HLS master variant playlist manually so we have full control over
# the BANDWIDTH / RESOLUTION / CODECS attributes that hls.js uses for ABR.

MASTER="$OUTPUT_DIR/master.m3u8"

cat > "$MASTER" << 'HEADER'
#EXTM3U
#EXT-X-VERSION:3
HEADER

# 480p
cat >> "$MASTER" << 'RENDITION_480'
#EXT-X-STREAM-INF:BANDWIDTH=1528000,RESOLUTION=854x480,CODECS="avc1.42e01e,mp4a.40.2",NAME="480p"
480p/playlist.m3u8
RENDITION_480

# 720p
cat >> "$MASTER" << 'RENDITION_720'
#EXT-X-STREAM-INF:BANDWIDTH=3128000,RESOLUTION=1280x720,CODECS="avc1.4d401f,mp4a.40.2",NAME="720p"
720p/playlist.m3u8
RENDITION_720

# 1080p
cat >> "$MASTER" << 'RENDITION_1080'
#EXT-X-STREAM-INF:BANDWIDTH=6192000,RESOLUTION=1920x1080,CODECS="avc1.640028,mp4a.40.2",NAME="1080p"
1080p/playlist.m3u8
RENDITION_1080

# 4K (only if included)
if $INCLUDE_4K; then
cat >> "$MASTER" << 'RENDITION_2160'
#EXT-X-STREAM-INF:BANDWIDTH=16256000,RESOLUTION=3840x2160,CODECS="avc1.640033,mp4a.40.2",NAME="2160p"
2160p/playlist.m3u8
RENDITION_2160
fi

echo ""
echo "✅ Transcode complete!"
echo ""
echo "Output: $OUTPUT_DIR"
echo "Master playlist: $MASTER"
echo ""
echo "Next step — upload to Supabase Storage:"
echo "  node scripts/upload-hls-to-supabase.mjs \"$OUTPUT_DIR\" <video_db_id>"
