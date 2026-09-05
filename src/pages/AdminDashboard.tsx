import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { videoService, Video } from "@/lib/supabase";
import TopNav from "@/components/TopNav";
import Footer from "@/components/Footer";
import { toast } from "sonner";
import { 
  Plus, Search, Film, Tv, Radio, Music, Trash2, 
  Upload, Check, ArrowLeft, BarChart3, Database, HardDrive, Play, ArrowRight, Loader2
} from "lucide-react";
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger, DialogClose 
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue 
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

const CATEGORIES = ["Series", "Movies", "Documentaries", "Live", "Music"];

const AdminDashboard = () => {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  // Upload Form State
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [category, setCategory] = useState("Series");
  const [duration, setDuration] = useState("3:30");
  
  // Tab: upload file vs URL placeholders
  const [uploadMode, setUploadMode] = useState<"file" | "url">("url");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");

  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // File Input Refs
  const thumbnailInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const fetchVideos = async () => {
    setLoading(true);
    try {
      const data = await videoService.getVideos();
      setVideos(data);
    } catch (e) {
      console.error(e);
      toast.error("Failed to load videos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVideos();
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !artist) {
      toast.error("Please fill in the required fields (Title and Artist).");
      return;
    }

    setIsUploading(true);
    setUploadProgress(10);

    try {
      // Simulate progress bar updates
      const interval = setInterval(() => {
        setUploadProgress((prev) => {
          if (prev >= 90) {
            clearInterval(interval);
            return 90;
          }
          return prev + 15;
        });
      }, 200);

      await videoService.createVideo(
        { title, artist, category, duration },
        thumbnailFile || undefined,
        videoFile || undefined,
        thumbnailUrl || undefined,
        videoUrl || undefined
      );

      setUploadProgress(100);
      clearInterval(interval);
      
      setTimeout(() => {
        toast.success("Music video uploaded successfully!");
        setIsOpen(false);
        setIsUploading(false);
        setUploadProgress(0);
        resetForm();
        fetchVideos();
      }, 500);

    } catch (error: any) {
      console.error(error);
      toast.error(`Upload failed: ${error.message || "An error occurred"}`);
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const success = await videoService.deleteVideo(id);
      if (success) {
        toast.success("Video deleted successfully.");
        fetchVideos();
      } else {
        toast.error("Failed to delete video.");
      }
    } catch (error) {
      console.error(error);
      toast.error("Error deleting video.");
    } finally {
      setDeletingId(null);
    }
  };

  const resetForm = () => {
    setTitle("");
    setArtist("");
    setCategory("Series");
    setDuration("3:30");
    setThumbnailUrl("");
    setVideoUrl("");
    setThumbnailFile(null);
    setVideoFile(null);
    if (thumbnailInputRef.current) thumbnailInputRef.current.value = "";
    if (videoInputRef.current) videoInputRef.current.value = "";
  };

  // Filter videos based on search & category filters
  const filteredVideos = videos.filter((v) => {
    const matchesSearch =
      v.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.artist.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory =
      selectedCategory === "all" ||
      v.category.toLowerCase() === selectedCategory.toLowerCase();
    return matchesSearch && matchesCategory;
  });

  // Calculate quick stats
  const stats = {
    total: videos.length,
    series: videos.filter((v) => v.category === "Series").length,
    movies: videos.filter((v) => v.category === "Movies").length,
    docs: videos.filter((v) => v.category === "Documentaries").length,
    live: videos.filter((v) => v.isLive).length,
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <TopNav />

      {/* Page Content */}
      <main className="flex-grow pt-24 pb-16 px-6 lg:px-10 max-w-7xl mx-auto w-full">
        {/* Breadcrumb Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <Link 
              to="/" 
              className="inline-flex items-center gap-2 text-xs font-body font-bold text-muted-foreground hover:text-foreground transition-colors mb-3 tracking-widest"
            >
              <ArrowLeft size={14} />
              BACK TO HOME
            </Link>
            <h1 className="text-3xl font-display font-extrabold tracking-tight">
              Admin Dashboard
            </h1>
            <p className="text-sm font-body text-muted-foreground mt-1">
              Upload files or specify URLs to publish music videos to the PLAYTIME+ catalog.
            </p>
          </div>

          {/* Upload Modal Dialog */}
          <Dialog open={isOpen} onOpenChange={(val) => { setIsOpen(val); if(!val) resetForm(); }}>
            <DialogTrigger asChild>
              <button className="bg-primary hover:bg-accent text-primary-foreground font-body font-bold text-sm px-5 py-3 tracking-wide transition-colors inline-flex items-center gap-2">
                <Plus size={16} />
                UPLOAD MUSIC VIDEO
              </button>
            </DialogTrigger>
            <DialogContent className="max-w-xl bg-card border-border shadow-2xl rounded-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="text-xl font-display font-bold">Upload Music Video</DialogTitle>
                <DialogDescription className="font-body text-xs text-muted-foreground">
                  Provide details to catalog the video. Upload assets to Supabase Storage or link them directly.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleUpload} className="space-y-5 mt-3 font-body">
                {/* Text Metadata fields */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="title" className="text-xs font-bold uppercase tracking-wider">Video Title *</Label>
                    <Input
                      id="title"
                      placeholder="e.g. Neon Dreams"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                      disabled={isUploading}
                      className="bg-secondary/40 border-border focus:border-primary/50 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="artist" className="text-xs font-bold uppercase tracking-wider">Artist *</Label>
                    <Input
                      id="artist"
                      placeholder="e.g. Zephyr"
                      value={artist}
                      onChange={(e) => setArtist(e.target.value)}
                      required
                      disabled={isUploading}
                      className="bg-secondary/40 border-border focus:border-primary/50 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="category" className="text-xs font-bold uppercase tracking-wider">Category</Label>
                    <Select
                      value={category}
                      onValueChange={(val) => {
                        setCategory(val);
                        if (val.toLowerCase() === "live") setDuration("LIVE");
                        else if (duration === "LIVE") setDuration("3:30");
                      }}
                      disabled={isUploading}
                    >
                      <SelectTrigger className="bg-secondary/40 border-border text-sm">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent className="bg-card border-border">
                        {CATEGORIES.map((cat) => (
                          <SelectItem key={cat} value={cat} className="text-sm">
                            {cat}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="duration" className="text-xs font-bold uppercase tracking-wider">Duration</Label>
                    <Input
                      id="duration"
                      placeholder="e.g. 4:12 or LIVE"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      disabled={isUploading || category.toLowerCase() === "live"}
                      className="bg-secondary/40 border-border focus:border-primary/50 text-sm"
                    />
                  </div>
                </div>

                {/* File Upload / Direct Link Tabs */}
                <div className="border-t border-border pt-4">
                  <div className="flex gap-2 mb-4 bg-secondary/30 p-1 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setUploadMode("url")}
                      className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                        uploadMode === "url" 
                          ? "bg-primary text-primary-foreground shadow-sm" 
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Use URLs (Simplest / Placeholder)
                    </button>
                    <button
                      type="button"
                      onClick={() => setUploadMode("file")}
                      className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                        uploadMode === "file" 
                          ? "bg-primary text-primary-foreground shadow-sm" 
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Upload Files (Storage)
                    </button>
                  </div>

                  {uploadMode === "url" ? (
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="thumbUrl" className="text-xs font-bold text-muted-foreground uppercase">Thumbnail URL (Optional)</Label>
                        <Input
                          id="thumbUrl"
                          placeholder="Leave blank for random placeholder or paste URL"
                          value={thumbnailUrl}
                          onChange={(e) => setThumbnailUrl(e.target.value)}
                          disabled={isUploading}
                          className="bg-secondary/40 border-border text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="videoUrl" className="text-xs font-bold text-muted-foreground uppercase">Video URL or Mux Playback ID (Optional)</Label>
                        <Input
                          id="videoUrl"
                          placeholder="Mux Playback ID, HLS .m3u8, or MP4 URL"
                          value={videoUrl}
                          onChange={(e) => setVideoUrl(e.target.value)}
                          disabled={isUploading}
                          className="bg-secondary/40 border-border text-sm"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Thumbnail File */}
                      <div className="space-y-1.5">
                        <Label className="text-xs font-bold text-muted-foreground uppercase">Thumbnail Image File</Label>
                        <div 
                          onClick={() => thumbnailInputRef.current?.click()}
                          className="border-2 border-dashed border-border hover:border-primary/50 transition-colors p-4 rounded-xl cursor-pointer text-center group bg-secondary/10"
                        >
                          <input
                            type="file"
                            ref={thumbnailInputRef}
                            accept="image/*"
                            onChange={(e) => setThumbnailFile(e.target.files?.[0] || null)}
                            disabled={isUploading}
                            className="hidden"
                          />
                          <Upload className="mx-auto text-muted-foreground group-hover:text-foreground transition-colors mb-2" size={24} />
                          <span className="text-xs font-medium block">
                            {thumbnailFile ? thumbnailFile.name : "Select Image (JPG/PNG)"}
                          </span>
                        </div>
                      </div>

                      {/* Video File */}
                      <div className="space-y-1.5">
                        <Label className="text-xs font-bold text-muted-foreground uppercase">Video File (.mp4)</Label>
                        <div 
                          onClick={() => videoInputRef.current?.click()}
                          className="border-2 border-dashed border-border hover:border-primary/50 transition-colors p-4 rounded-xl cursor-pointer text-center group bg-secondary/10"
                        >
                          <input
                            type="file"
                            ref={videoInputRef}
                            accept="video/mp4,video/x-m4v,video/*"
                            onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                            disabled={isUploading}
                            className="hidden"
                          />
                          <Upload className="mx-auto text-muted-foreground group-hover:text-foreground transition-colors mb-2" size={24} />
                          <span className="text-xs font-medium block">
                            {videoFile ? videoFile.name : "Select MP4 Video File"}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Progress bar */}
                {isUploading && (
                  <div className="space-y-2 border-t border-border pt-4">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="inline-flex items-center gap-1.5">
                        <Loader2 size={12} className="animate-spin text-primary" />
                        Uploading to Supabase Storage & DB...
                      </span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <Progress value={uploadProgress} className="h-1.5" />
                  </div>
                )}

                {/* Submit buttons */}
                <div className="flex justify-end gap-3 border-t border-border pt-4">
                  <DialogClose asChild>
                    <button
                      type="button"
                      disabled={isUploading}
                      className="px-4 py-2 border border-border hover:bg-secondary/40 text-sm font-semibold transition-colors disabled:opacity-50"
                    >
                      CANCEL
                    </button>
                  </DialogClose>
                  <button
                    type="submit"
                    disabled={isUploading}
                    className="bg-primary hover:bg-accent text-primary-foreground font-semibold text-sm px-6 py-2 transition-colors disabled:opacity-50 inline-flex items-center gap-2"
                  >
                    {isUploading ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        UPLOADING...
                      </>
                    ) : (
                      "PUBLISH VIDEO"
                    )}
                  </button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Dashboard Quick Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-10">
          <div className="bg-card border border-border p-5 rounded-2xl relative overflow-hidden group">
            <div className="absolute right-4 bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
              <Database size={56} />
            </div>
            <span className="text-xs font-body text-muted-foreground uppercase font-bold tracking-wider">TOTAL CATALOG</span>
            <h3 className="text-3xl font-display font-extrabold mt-1">{loading ? "—" : stats.total}</h3>
            <p className="text-[10px] text-muted-foreground font-body mt-2">Music videos & series</p>
          </div>

          <div className="bg-card border border-border p-5 rounded-2xl relative overflow-hidden group">
            <div className="absolute right-4 bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
              <Tv size={56} />
            </div>
            <span className="text-xs font-body text-muted-foreground uppercase font-bold tracking-wider">SERIES</span>
            <h3 className="text-3xl font-display font-extrabold mt-1">{loading ? "—" : stats.series}</h3>
            <p className="text-[10px] text-muted-foreground font-body mt-2">Original episodes</p>
          </div>

          <div className="bg-card border border-border p-5 rounded-2xl relative overflow-hidden group">
            <div className="absolute right-4 bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
              <Film size={56} />
            </div>
            <span className="text-xs font-body text-muted-foreground uppercase font-bold tracking-wider">MOVIES</span>
            <h3 className="text-3xl font-display font-extrabold mt-1">{loading ? "—" : stats.movies}</h3>
            <p className="text-[10px] text-muted-foreground font-body mt-2">Full length films</p>
          </div>

          <div className="bg-card border border-border p-5 rounded-2xl relative overflow-hidden group">
            <div className="absolute right-4 bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
              <Radio size={56} />
            </div>
            <span className="text-xs font-body text-muted-foreground uppercase font-bold tracking-wider">LIVE STREAM</span>
            <h3 className="text-3xl font-display font-extrabold mt-1 text-primary animate-pulse">{loading ? "—" : stats.live}</h3>
            <p className="text-[10px] text-muted-foreground font-body mt-2">Broadcasts currently live</p>
          </div>

          <div className="bg-card border border-border p-5 rounded-2xl relative overflow-hidden col-span-2 md:col-span-1 group">
            <div className="absolute right-4 bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
              <Music size={56} />
            </div>
            <span className="text-xs font-body text-muted-foreground uppercase font-bold tracking-wider">MUSIC VIDEOS</span>
            <h3 className="text-3xl font-display font-extrabold mt-1">{loading ? "—" : stats.total - stats.series - stats.movies - stats.docs - stats.live}</h3>
            <p className="text-[10px] text-muted-foreground font-body mt-2">Single track releases</p>
          </div>
        </div>

        {/* Catalog Table Card */}
        <div className="bg-card border border-border rounded-2xl shadow-xl overflow-hidden mb-10">
          <div className="p-6 border-b border-border bg-secondary/10 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4">
            <h2 className="font-display text-lg font-bold">Catalog Catalog</h2>
            
            {/* Search + Category Filter */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                <input
                  type="text"
                  placeholder="Search catalog..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-background border border-border rounded-lg pl-9 pr-4 py-2 text-xs font-body focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 w-full sm:w-48"
                />
              </div>

              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="bg-background border border-border rounded-lg px-3 py-2 text-xs font-body focus:outline-none focus:border-primary/50 text-foreground cursor-pointer"
              >
                <option value="all">All Categories</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-20 text-center flex flex-col items-center justify-center">
                <Loader2 size={32} className="animate-spin text-primary mb-4" />
                <p className="text-sm text-muted-foreground font-body">Loading music catalog...</p>
              </div>
            ) : filteredVideos.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="w-[120px] text-xs font-body font-bold uppercase text-muted-foreground">Thumbnail</TableHead>
                    <TableHead className="text-xs font-body font-bold uppercase text-muted-foreground">Title</TableHead>
                    <TableHead className="text-xs font-body font-bold uppercase text-muted-foreground">Artist</TableHead>
                    <TableHead className="text-xs font-body font-bold uppercase text-muted-foreground">Category</TableHead>
                    <TableHead className="text-xs font-body font-bold uppercase text-muted-foreground">Duration</TableHead>
                    <TableHead className="text-xs font-body font-bold uppercase text-muted-foreground">Views</TableHead>
                    <TableHead className="text-right text-xs font-body font-bold uppercase text-muted-foreground">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredVideos.map((video) => (
                    <TableRow key={video.id} className="border-border hover:bg-secondary/20">
                      <TableCell>
                        <div className="relative aspect-video w-20 rounded-md overflow-hidden bg-muted border border-border">
                          <img
                            src={video.thumbnail}
                            alt={video.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </TableCell>
                      <TableCell className="font-semibold text-sm max-w-xs truncate">{video.title}</TableCell>
                      <TableCell className="text-sm font-medium">{video.artist}</TableCell>
                      <TableCell>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${
                          video.category.toLowerCase() === "live"
                            ? "bg-primary/10 border-primary/20 text-primary animate-pulse"
                            : "bg-secondary border-border text-foreground"
                        }`}>
                          {video.category}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm font-mono">{video.duration}</TableCell>
                      <TableCell className="text-sm font-mono text-muted-foreground">{video.views}</TableCell>
                      <TableCell className="text-right">
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <button
                              disabled={deletingId === video.id}
                              className="text-muted-foreground hover:text-destructive transition-colors p-2 rounded-lg hover:bg-destructive/10 inline-flex items-center justify-center disabled:opacity-50"
                            >
                              {deletingId === video.id ? (
                                <Loader2 size={16} className="animate-spin" />
                              ) : (
                                <Trash2 size={16} />
                              )}
                            </button>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="bg-card border-border rounded-2xl shadow-2xl font-body">
                            <AlertDialogHeader>
                              <AlertDialogTitle className="font-display font-bold">Are you absolutely sure?</AlertDialogTitle>
                              <AlertDialogDescription className="text-muted-foreground text-sm">
                                This will permanently delete <strong>{video.title}</strong> by {video.artist} from the Playtime+ music catalog. This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter className="border-t border-border pt-4 mt-2">
                              <AlertDialogCancel className="border border-border bg-transparent hover:bg-secondary/40 font-semibold rounded-none">
                                CANCEL
                              </AlertDialogCancel>
                              <AlertDialogAction 
                                onClick={() => handleDelete(video.id)}
                                className="bg-primary hover:bg-accent font-semibold text-primary-foreground rounded-none"
                              >
                                DELETE VIDEO
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="p-20 text-center border-t border-border">
                <p className="text-sm text-muted-foreground font-body">No videos match the search query or filter.</p>
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default AdminDashboard;
