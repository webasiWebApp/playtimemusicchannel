import { createClient } from "@supabase/supabase-js";

// Import local thumbnails for fallback seed data
import thumb1 from "@/assets/thumb-1.jpg";
import thumb2 from "@/assets/thumb-2.jpg";
import thumb3 from "@/assets/thumb-3.jpg";
import thumb4 from "@/assets/thumb-4.jpg";
import thumb5 from "@/assets/thumb-5.jpg";
import thumb6 from "@/assets/thumb-6.jpg";

export interface Video {
  id: string;
  title: string;
  artist: string;
  category: string; // e.g. "Series", "Movies", "Documentaries", "Live", "Music"
  duration: string;
  views: string;
  timeAgo: string;
  thumbnail: string; // URL or base64/dataURI
  videoUrl: string; // URL to the video file
  isLive?: boolean;
  createdAt?: string;
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Check if Supabase keys are configured properly
const isSupabaseConfigured =
  supabaseUrl &&
  supabaseUrl !== "" &&
  supabaseUrl !== "YOUR_SUPABASE_URL" &&
  supabaseAnonKey &&
  supabaseAnonKey !== "" &&
  supabaseAnonKey !== "YOUR_SUPABASE_ANON_KEY";

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

if (!isSupabaseConfigured) {
  console.warn(
    "Supabase credentials not found or are placeholders. Playtime+ is running in Local Fallback Mode (localStorage)."
  );
}

// --------------------------------------------------
// LOCAL FALLBACK DATA & SERVICE
// --------------------------------------------------

const defaultVideos: Video[] = [
  // --- Series ---
  {
    id: "s1",
    title: "Neon Dreams - Episode 1: The Spark",
    artist: "Zephyr",
    category: "Series",
    views: "2.4M",
    duration: "45:12",
    timeAgo: "3 days ago",
    thumbnail: thumb1,
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
  },
  {
    id: "s2",
    title: "Digital Pulse - Season Premiere",
    artist: "NOVA",
    category: "Series",
    views: "1.8M",
    duration: "42:30",
    timeAgo: "5 days ago",
    thumbnail: thumb2,
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
  },
  {
    id: "s3",
    title: "Electric Fury - Ep. 3: Neon Highway",
    artist: "Volt",
    category: "Series",
    views: "980K",
    duration: "38:15",
    timeAgo: "1 week ago",
    thumbnail: thumb4,
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
  },
  {
    id: "s4",
    title: "Shadows - Episode 2: The Eclipse",
    artist: "KAGE",
    category: "Series",
    views: "1.2M",
    duration: "40:55",
    timeAgo: "4 days ago",
    thumbnail: thumb6,
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
  },

  // --- Movies ---
  {
    id: "m1",
    title: "Volt Reloaded: The Movie",
    artist: "Volt",
    category: "Movies",
    views: "3.5M",
    duration: "1:48:20",
    timeAgo: "2 weeks ago",
    thumbnail: thumb4,
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
  },
  {
    id: "m2",
    title: "Dark Matter: Cinematic Universe",
    artist: "KAGE",
    category: "Movies",
    views: "4.1M",
    duration: "2:05:00",
    timeAgo: "1 month ago",
    thumbnail: thumb6,
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
  },
  {
    id: "m3",
    title: "Nova Rising: Original Motion Picture",
    artist: "NOVA",
    category: "Movies",
    views: "2.9M",
    duration: "1:52:10",
    timeAgo: "3 weeks ago",
    thumbnail: thumb2,
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4",
  },
  {
    id: "m4",
    title: "Waveform: Acoustic Odyssey",
    artist: "Waveform",
    category: "Movies",
    views: "1.5M",
    duration: "1:35:45",
    timeAgo: "6 days ago",
    thumbnail: thumb5,
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackOnStreetAndDirt.mp4",
  },

  // --- Documentaries ---
  {
    id: "d1",
    title: "Making of Golden Hour",
    artist: "Solana",
    category: "Documentaries",
    views: "3.1M",
    duration: "24:02",
    timeAgo: "1 week ago",
    thumbnail: thumb3,
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
  },
  {
    id: "d2",
    title: "Zephyr: Studio Sessions Uncut",
    artist: "Zephyr",
    category: "Documentaries",
    views: "850K",
    duration: "18:40",
    timeAgo: "2 days ago",
    thumbnail: thumb1,
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4",
  },
  {
    id: "d3",
    title: "KAGE — The Journey Beyond Fame",
    artist: "KAGE",
    category: "Documentaries",
    views: "2.7M",
    duration: "55:20",
    timeAgo: "4 days ago",
    thumbnail: thumb6,
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
  },

  // --- Live ---
  {
    id: "l1",
    title: "Digital Pulse (Live Performance)",
    artist: "NOVA",
    category: "Live",
    views: "1.8M",
    duration: "LIVE",
    timeAgo: "Streaming now",
    thumbnail: thumb2,
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    isLive: true,
  },
  {
    id: "l2",
    title: "Golden Hour Acoustic Session (Live)",
    artist: "Solana",
    category: "Live",
    views: "890K",
    duration: "LIVE",
    timeAgo: "Streaming now",
    thumbnail: thumb3,
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
    isLive: true,
  },

  // --- Music ---
  {
    id: "mu1",
    title: "Frequency ft. Zephyr (Remix)",
    artist: "Waveform",
    category: "Music",
    views: "1.2M",
    duration: "3:21",
    timeAgo: "2 weeks ago",
    thumbnail: thumb5,
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
  },
  {
    id: "mu2",
    title: "Neon Dreams - Official Music Video",
    artist: "Zephyr",
    category: "Music",
    views: "2.4M",
    duration: "4:12",
    timeAgo: "3 days ago",
    thumbnail: thumb1,
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
  },
];

const LOCAL_STORAGE_KEY = "playtime_videos_data";

const initializeLocalStore = (): Video[] => {
  const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch (e) {
      console.error("Failed to parse stored videos, resetting to default", e);
    }
  }
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(defaultVideos));
  return defaultVideos;
};

// Seed storage initially
let localVideos: Video[] = initializeLocalStore();

const saveLocalStore = (videos: Video[]) => {
  localVideos = videos;
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(videos));
};

// Helper to convert File to Base64 dataURL for localStorage storage fallback
const fileToDataURL = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
};

// --------------------------------------------------
// UNIFIED VIDEO SERVICE
// --------------------------------------------------

export const videoService = {
  /**
   * Get all music videos
   */
  async getVideos(): Promise<Video[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from("videos")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching videos from Supabase:", error);
        // Fallback to local if database query fails
        return localVideos;
      }

      // Map Supabase table snake_case fields to React camelCase fields
      return (data || []).map((row: any) => ({
        id: row.id,
        title: row.title,
        artist: row.artist,
        category: row.category,
        duration: row.duration,
        views: row.views,
        timeAgo: row.time_ago,
        thumbnail: row.thumbnail_url,
        videoUrl: row.video_url,
        isLive: row.is_live ?? (row.duration === "LIVE"),
        createdAt: row.created_at,
      }));
    } else {
      // Simulate network latency
      await new Promise((resolve) => setTimeout(resolve, 300));
      return [...localVideos].reverse(); // Show newest first
    }
  },

  /**
   * Get videos filtered by category name
   */
  async getVideosByCategory(category: string): Promise<Video[]> {
    const all = await this.getVideos();
    if (category.toLowerCase() === "all") return all;
    return all.filter(
      (v) => v.category.toLowerCase() === category.toLowerCase()
    );
  },

  /**
   * Create and upload a new video
   */
  async createVideo(
    videoData: Omit<Video, "id" | "views" | "timeAgo" | "thumbnail" | "videoUrl">,
    thumbnailFile?: File,
    videoFile?: File,
    thumbnailUrlPlaceholder?: string,
    videoUrlPlaceholder?: string
  ): Promise<Video> {
    const defaultThumbnail = thumbnailUrlPlaceholder || thumb1;
    const defaultVideo = videoUrlPlaceholder || "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4";

    if (supabase) {
      let finalThumbnailUrl = defaultThumbnail;
      let finalVideoUrl = defaultVideo;

      // 1. Upload Thumbnail to "thumbnails" Storage Bucket
      if (thumbnailFile) {
        const fileExt = thumbnailFile.name.split(".").pop();
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${fileExt}`;

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("thumbnails")
          .upload(fileName, thumbnailFile, {
            cacheControl: "3600",
            upsert: true,
            contentType: thumbnailFile.type || "image/jpeg",
          });

        if (uploadError) {
          console.error("Error uploading thumbnail to Supabase Storage:", uploadError);
          throw new Error(`Thumbnail upload failed: ${uploadError.message}`);
        } else if (uploadData) {
          const { data: publicUrlData } = supabase.storage
            .from("thumbnails")
            .getPublicUrl(uploadData.path);
          finalThumbnailUrl = publicUrlData.publicUrl;
        }
      }

      // 2. Upload Video file to "videos" Storage Bucket
      if (videoFile) {
        const fileExt = videoFile.name.split(".").pop();
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${fileExt}`;

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("videos")
          .upload(fileName, videoFile, {
            cacheControl: "3600",
            upsert: true,
            contentType: videoFile.type || "video/mp4",
          });

        if (uploadError) {
          console.error("Error uploading video file to Supabase Storage:", uploadError);
          throw new Error(`Video file upload failed: ${uploadError.message}`);
        } else if (uploadData) {
          const { data: publicUrlData } = supabase.storage
            .from("videos")
            .getPublicUrl(uploadData.path);
          finalVideoUrl = publicUrlData.publicUrl;
        }
      }

      // 3. Save DB row
      const isLive = videoData.category.toLowerCase() === "live" || videoData.duration.toLowerCase() === "live";
      const dbRow = {
        title: videoData.title,
        artist: videoData.artist,
        category: videoData.category,
        duration: isLive ? "LIVE" : videoData.duration,
        views: "0",
        time_ago: "Just now",
        thumbnail_url: finalThumbnailUrl,
        video_url: finalVideoUrl,
      };

      const { data, error } = await supabase
        .from("videos")
        .insert([dbRow])
        .select()
        .single();

      if (error) {
        throw new Error(`Failed to save video to Supabase: ${error.message}`);
      }

      return {
        id: data.id,
        title: data.title,
        artist: data.artist,
        category: data.category,
        duration: data.duration,
        views: data.views,
        timeAgo: data.time_ago,
        thumbnail: data.thumbnail_url,
        videoUrl: data.video_url,
        isLive: data.duration === "LIVE",
        createdAt: data.created_at,
      };
    } else {
      // Local fallback mode
      await new Promise((resolve) => setTimeout(resolve, 800)); // Simulate network latency

      let finalThumbnailUrl = defaultThumbnail;
      let finalVideoUrl = defaultVideo;

      // Convert files to DataURLs (Base64) to allow persistent previewing in localStorage
      if (thumbnailFile) {
        try {
          finalThumbnailUrl = await fileToDataURL(thumbnailFile);
        } catch (e) {
          console.error("Error reading thumbnail file", e);
        }
      }

      if (videoFile) {
        try {
          // Video files can be huge, base64 might overflow localStorage size limits (usually ~5MB).
          // We'll create a local ObjectURL instead, which works during the current browser session.
          finalVideoUrl = URL.createObjectURL(videoFile);
        } catch (e) {
          console.error("Error creating ObjectURL for video file", e);
        }
      }

      const newVideo: Video = {
        id: `local_${Math.random().toString(36).substring(2, 9)}`,
        title: videoData.title,
        artist: videoData.artist,
        category: videoData.category,
        duration: videoData.category.toLowerCase() === "live" ? "LIVE" : videoData.duration,
        views: "0",
        timeAgo: "Just now",
        thumbnail: finalThumbnailUrl,
        videoUrl: finalVideoUrl,
        isLive: videoData.category.toLowerCase() === "live" || videoData.duration.toLowerCase() === "live",
        createdAt: new Date().toISOString(),
      };

      const updated = [...localVideos, newVideo];
      saveLocalStore(updated);
      return newVideo;
    }
  },

  /**
   * Update the video_url of an existing video record.
   * Used by the HLS upload script after transcoding to point the record
   * at the new master.m3u8 playlist URL.
   *
   * @param id      - UUID of the video row in the `videos` table
   * @param newUrl  - Public URL of the HLS master playlist (master.m3u8)
   */
  async updateVideoUrl(id: string, newUrl: string): Promise<boolean> {
    if (supabase) {
      const { error } = await supabase
        .from("videos")
        .update({ video_url: newUrl })
        .eq("id", id);

      if (error) {
        console.error("Error updating video_url in Supabase:", error);
        return false;
      }
      return true;
    } else {
      // Local fallback mode — update in localStorage
      const updated = localVideos.map((v) =>
        v.id === id ? { ...v, videoUrl: newUrl } : v
      );
      saveLocalStore(updated);
      return true;
    }
  },

  /**
   * Delete a video by ID
   */
  async deleteVideo(id: string): Promise<boolean> {
    if (supabase) {
      // 1. Get video info to find storage filenames if applicable
      const { data: videoData, error: fetchError } = await supabase
        .from("videos")
        .select("*")
        .eq("id", id)
        .single();

      if (!fetchError && videoData) {
        // Delete files from storage if they contain bucket URLs
        const extractPath = (url: string, bucketName: string) => {
          const parts = url.split(`/${bucketName}/`);
          return parts.length > 1 ? parts[1] : null;
        };

        const thumbPath = extractPath(videoData.thumbnail_url, "thumbnails");
        if (thumbPath) {
          await supabase.storage.from("thumbnails").remove([thumbPath]);
        }

        const videoPath = extractPath(videoData.video_url, "videos");
        if (videoPath) {
          await supabase.storage.from("videos").remove([videoPath]);
        }
      }

      // 2. Delete database row
      const { error } = await supabase.from("videos").delete().eq("id", id);
      if (error) {
        console.error("Error deleting from Supabase database:", error);
        return false;
      }
      return true;
    } else {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const filtered = localVideos.filter((v) => v.id !== id);
      const deletedCount = localVideos.length - filtered.length;
      saveLocalStore(filtered);
      return deletedCount > 0;
    }
  },
};
