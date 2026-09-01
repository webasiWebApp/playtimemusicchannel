/**
 * upload-hls-to-supabase.mjs
 *
 * Uploads an HLS folder (produced by transcode-to-hls.sh) to the Supabase
 * Storage "videos" bucket, then updates the `video_url` column in the
 * `videos` Postgres table so the VideoPlayer component picks up the new
 * master playlist URL.
 *
 * Usage:
 *   node scripts/upload-hls-to-supabase.mjs <hls_output_dir> <video_db_id>
 *
 * Example:
 *   node scripts/upload-hls-to-supabase.mjs ./output/concert-4k abc123-uuid
 *
 * Environment variables (loaded from .env automatically):
 *   VITE_SUPABASE_URL              — your Supabase project URL
 *   VITE_SUPABASE_ANON_KEY         — anon/publishable key (read/write if
 *                                    Storage bucket is public)
 *   SUPABASE_SERVICE_ROLE_KEY      — (optional) service-role key for
 *                                    bypassing RLS; recommended for scripts
 *
 * The script is idempotent: re-running it with the same video_db_id will
 * overwrite existing files in Storage (upsert: true) without duplicating DB rows.
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

// ─── Load .env manually (no dotenv dependency needed in Node 20+) ────────────

function loadEnv(envPath = ".env") {
  const resolved = path.resolve(process.cwd(), envPath);
  if (!fs.existsSync(resolved)) return;
  const lines = readFileSync(resolved, "utf8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const value = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnv();

// ─── Argument validation ─────────────────────────────────────────────────────

const [, , hlsDir, videoDbId] = process.argv;

if (!hlsDir || !videoDbId) {
  console.error(
    "Usage: node scripts/upload-hls-to-supabase.mjs <hls_output_dir> <video_db_id>"
  );
  process.exit(1);
}

if (!fs.existsSync(hlsDir)) {
  console.error(`ERROR: HLS directory not found: ${hlsDir}`);
  process.exit(1);
}

const masterPlaylistPath = path.join(hlsDir, "master.m3u8");
if (!fs.existsSync(masterPlaylistPath)) {
  console.error(
    `ERROR: master.m3u8 not found in ${hlsDir}. Run transcode-to-hls.sh first.`
  );
  process.exit(1);
}

// ─── Supabase client ─────────────────────────────────────────────────────────

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error(
    "ERROR: Missing Supabase credentials.\n" +
      "  Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (or SUPABASE_SERVICE_ROLE_KEY) in .env"
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const BUCKET = "videos";
const HLS_PREFIX = `hls/${videoDbId}`;

// ─── Walk directory recursively ───────────────────────────────────────────────

function walkDir(dir, baseDir = dir) {
  const entries = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      entries.push(...walkDir(fullPath, baseDir));
    } else {
      const relativePath = path.relative(baseDir, fullPath).replace(/\\/g, "/");
      entries.push({ fullPath, relativePath });
    }
  }
  return entries;
}

// ─── Determine content-type ───────────────────────────────────────────────────

function contentType(filename) {
  if (filename.endsWith(".m3u8")) return "application/vnd.apple.mpegurl";
  if (filename.endsWith(".ts")) return "video/mp2t";
  return "application/octet-stream";
}

// ─── Upload all files ────────────────────────────────────────────────────────

async function uploadAll() {
  const files = walkDir(hlsDir);

  console.log(`\nFound ${files.length} files to upload.`);
  console.log(`Bucket: ${BUCKET}  Prefix: ${HLS_PREFIX}\n`);

  let uploaded = 0;
  let failed = 0;

  for (const { fullPath, relativePath } of files) {
    const storagePath = `${HLS_PREFIX}/${relativePath}`;
    const fileBuffer = fs.readFileSync(fullPath);
    const ct = contentType(relativePath);

    process.stdout.write(`  Uploading ${relativePath} … `);

    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, fileBuffer, {
        contentType: ct,
        upsert: true,
        cacheControl: relativePath.endsWith(".m3u8")
          ? "no-cache"       // Playlists should never be cached aggressively
          : "public, max-age=31536000", // Segments are immutable
      });

    if (error) {
      console.error(`FAILED — ${error.message}`);
      failed++;
    } else {
      console.log("OK");
      uploaded++;
    }
  }

  return { uploaded, failed };
}

// ─── Get master playlist public URL ──────────────────────────────────────────

function getMasterPublicUrl() {
  const masterStoragePath = `${HLS_PREFIX}/master.m3u8`;
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(masterStoragePath);
  return data.publicUrl;
}

// ─── Update DB record ─────────────────────────────────────────────────────────

async function updateDbRecord(masterUrl) {
  console.log(`\nUpdating videos.video_url for id=${videoDbId}…`);
  const { error } = await supabase
    .from("videos")
    .update({ video_url: masterUrl })
    .eq("id", videoDbId);

  if (error) {
    console.error(`ERROR updating DB: ${error.message}`);
    return false;
  }
  console.log("  DB record updated ✅");
  return true;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

(async () => {
  console.log("=".repeat(60));
  console.log("  Playtime Music Channel — HLS Upload to Supabase");
  console.log("=".repeat(60));
  console.log(`HLS source dir : ${path.resolve(hlsDir)}`);
  console.log(`Video DB id    : ${videoDbId}`);
  console.log(`Supabase URL   : ${supabaseUrl}`);

  const { uploaded, failed } = await uploadAll();

  console.log(`\nUpload summary: ${uploaded} succeeded, ${failed} failed.`);

  if (failed > 0) {
    console.error("\nSome files failed to upload. Fix the errors above and re-run.");
    process.exit(1);
  }

  const masterUrl = getMasterPublicUrl();
  console.log(`\nMaster playlist URL:\n  ${masterUrl}`);

  const dbOk = await updateDbRecord(masterUrl);

  if (!dbOk) {
    console.error(
      "\nDB update failed. You can update it manually:\n" +
        `  UPDATE videos SET video_url = '${masterUrl}' WHERE id = '${videoDbId}';`
    );
    process.exit(1);
  }

  console.log("\n✅ Done! The VideoPlayer will now serve HLS for this video.");
  console.log(`   master.m3u8 → ${masterUrl}`);
  console.log(
    "\n   NOTE: The original MP4 has NOT been deleted from Storage.\n" +
    "   Keep it as a fallback until you confirm HLS playback is working.\n"
  );
})();
