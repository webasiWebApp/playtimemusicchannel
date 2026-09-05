import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { videoService, Video } from "@/lib/supabase";
import TopNav from "@/components/TopNav";
import Footer from "@/components/Footer";
import VideoCard from "@/components/VideoCard";
import { Search, SlidersHorizontal, ArrowLeft, Play, X, Info, Sparkles, TrendingUp } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import VideoPlayer from "@/components/VideoPlayer";

const CategoryPage = () => {
  const { category = "Series" } = useParams<{ category: string }>();
  const [videos, setVideos] = useState<Video[]>([]);
  const [filteredVideos, setFilteredVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "views">("newest");
  const [selectedVideo, setSelectedVideo] = useState<Video | null>(null);

  // Capitalize first letter for display
  const displayCategory = category.charAt(0).toUpperCase() + category.slice(1).toLowerCase();

  useEffect(() => {
    const fetchVideos = async () => {
      setLoading(true);
      try {
        const fetched = await videoService.getVideosByCategory(category);
        setVideos(fetched);
        setFilteredVideos(fetched);
      } catch (error) {
        console.error("Failed to load category videos:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchVideos();
  }, [category]);

  // Apply filters and search
  useEffect(() => {
    let result = [...videos];

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.artist.toLowerCase().includes(q)
      );
    }

    // Sorting
    if (sortBy === "newest") {
      result.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });
    } else if (sortBy === "views") {
      // Parse view strings e.g. "2.4M", "980K"
      const parseViews = (viewStr: string) => {
        const lower = viewStr.toLowerCase();
        if (lower.includes("m")) return parseFloat(lower) * 1_000_000;
        if (lower.includes("k")) return parseFloat(lower) * 1_000;
        return parseFloat(lower) || 0;
      };
      result.sort((a, b) => parseViews(b.views) - parseViews(a.views));
    }

    setFilteredVideos(result);
  }, [searchQuery, sortBy, videos]);

  // Featured video for this category (takes the first video as featured)
  const featuredVideo = videos[0] || null;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <TopNav />

      {/* Main Content Area */}
      <main className="flex-grow pt-16">
        
        {/* Category Header */}
        <div className="relative border-b border-border bg-gradient-to-b from-secondary/40 to-transparent py-8 px-6 lg:px-10">
          <div className="max-w-7xl mx-auto">
            <Link 
              to="/" 
              className="inline-flex items-center gap-2 text-sm font-body font-semibold text-muted-foreground hover:text-foreground transition-colors mb-4 group"
            >
              <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-1" />
              BACK TO HOME
            </Link>
            
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <span className="text-xs font-display font-bold tracking-widest text-primary uppercase">
                  CATEGORY EXPLORER
                </span>
                <h1 className="text-4xl sm:text-5xl font-display font-extrabold tracking-tight mt-1">
                  {displayCategory}
                </h1>
              </div>

              {/* Quick statistics */}
              <div className="flex gap-6 border-l border-border pl-6">
                <div>
                  <div className="text-2xl font-display font-bold">{videos.length}</div>
                  <div className="text-xs font-body text-muted-foreground uppercase tracking-wider">Videos</div>
                </div>
                <div>
                  <div className="text-2xl font-display font-bold">
                    {videos.filter(v => v.isLive).length}
                  </div>
                  <div className="text-xs font-body text-muted-foreground uppercase tracking-wider">Live Now</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Featured Showcase (if videos exist) */}
        {!loading && featuredVideo && (
          <div className="max-w-7xl mx-auto px-6 lg:px-10 mt-8 mb-12">
            <div 
              onClick={() => setSelectedVideo(featuredVideo)}
              className="relative aspect-[21/9] min-h-[250px] w-full rounded-2xl overflow-hidden cursor-pointer group shadow-2xl border border-border"
            >
              <img 
                src={featuredVideo.thumbnail} 
                alt={featuredVideo.title}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-background via-background/60 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-transparent to-transparent" />
              
              <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8 max-w-xl">
                <span className="bg-primary/20 text-primary border border-primary/30 text-xs px-2.5 py-1 rounded-full font-body font-bold tracking-wider uppercase inline-flex items-center gap-1.5 mb-3">
                  <Sparkles size={12} />
                  Featured in {displayCategory}
                </span>
                <h2 className="text-2xl sm:text-3xl font-display font-extrabold line-clamp-2 leading-tight">
                  {featuredVideo.title}
                </h2>
                <p className="text-sm font-body text-muted-foreground mt-2">
                  Artist: <span className="text-foreground font-semibold">{featuredVideo.artist}</span> · {featuredVideo.views} views
                </p>
                <div className="mt-4 flex items-center gap-3">
                  <button className="bg-primary hover:bg-accent text-primary-foreground font-body font-bold text-xs px-5 py-2.5 transition-colors inline-flex items-center gap-2">
                    <Play size={14} fill="currentColor" />
                    PLAY NOW
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Search, Filter Controls & Video Grid */}
        <div className="max-w-7xl mx-auto px-6 lg:px-10 mb-20">
          
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-stretch sm:items-center border-b border-border pb-6 mb-8">
            {/* Search Input */}
            <div className="relative flex-grow max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
              <input
                type="text"
                placeholder="Search by title, artist..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-secondary/30 border border-border focus:border-primary/50 focus:ring-1 focus:ring-primary/50 outline-none transition-colors text-sm rounded-lg"
              />
            </div>

            {/* Sorting controls */}
            <div className="flex items-center gap-3">
              <SlidersHorizontal size={16} className="text-muted-foreground" />
              <span className="text-xs font-body text-muted-foreground uppercase tracking-wider">Sort:</span>
              <button
                onClick={() => setSortBy("newest")}
                className={`text-xs font-body font-semibold px-3 py-1.5 rounded transition-colors ${
                  sortBy === "newest"
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary/40 text-foreground hover:bg-secondary"
                }`}
              >
                Newest
              </button>
              <button
                onClick={() => setSortBy("views")}
                className={`text-xs font-body font-semibold px-3 py-1.5 rounded transition-colors ${
                  sortBy === "views"
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary/40 text-foreground hover:bg-secondary"
                }`}
              >
                Popular
              </button>
            </div>
          </div>

          {/* Videos Grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8 py-10">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="animate-pulse space-y-3">
                  <div className="aspect-video bg-muted rounded-xl" />
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : filteredVideos.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8">
              {filteredVideos.map((video) => (
                <div 
                  key={video.id} 
                  onClick={() => setSelectedVideo(video)}
                  className="transition-transform hover:-translate-y-1 duration-200"
                >
                  <VideoCard
                    thumbnail={video.thumbnail}
                    title={video.title}
                    artist={video.artist}
                    views={video.views}
                    duration={video.duration}
                    isLive={video.isLive}
                    timeAgo={video.timeAgo}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-20 border border-dashed border-border rounded-2xl">
              <Info size={40} className="mx-auto text-muted-foreground mb-4" />
              <h3 className="font-display text-lg font-bold">No videos found</h3>
              <p className="text-sm font-body text-muted-foreground mt-1 max-w-xs mx-auto">
                We couldn't find any videos matching your search or filters. Try adjusting your search query.
              </p>
            </div>
          )}
        </div>
      </main>

      <Footer />

      {/* Custom Reusable Video Player Dialog */}
      <Dialog open={!!selectedVideo} onOpenChange={(open) => !open && setSelectedVideo(null)}>
        <DialogContent className="max-w-4xl bg-black border-border p-0 overflow-hidden shadow-2xl rounded-2xl">
          <DialogHeader className="sr-only">
            <DialogTitle>{selectedVideo?.title || "Video Player"}</DialogTitle>
            <DialogDescription>
              {selectedVideo ? `${selectedVideo.title} by ${selectedVideo.artist} - ${selectedVideo.category}` : "Video playback dialog"}
            </DialogDescription>
          </DialogHeader>
          {selectedVideo && (
            <div className="relative">
              {/* Close Button overlay */}
              <button 
                onClick={() => setSelectedVideo(null)}
                className="absolute top-4 right-4 z-50 bg-black/60 hover:bg-black/90 p-2 rounded-full text-foreground/80 hover:text-foreground transition-colors"
              >
                <X size={20} />
              </button>

              {/* Video Player Frame */}
              <div className="aspect-video w-full bg-black relative">
                <VideoPlayer
                  src={selectedVideo.videoUrl}
                  poster={selectedVideo.thumbnail}
                  title={selectedVideo.title}
                  autoPlay
                />
              </div>

              {/* Video Details */}
              <div className="p-6 bg-card border-t border-border">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <span className="text-xs font-body font-bold text-primary tracking-wider uppercase bg-primary/10 border border-primary/20 px-2 py-0.5 rounded">
                      {selectedVideo.category}
                    </span>
                    <h2 className="text-xl sm:text-2xl font-display font-extrabold text-foreground mt-2">
                      {selectedVideo.title}
                    </h2>
                    <p className="text-sm font-body text-muted-foreground mt-1.5">
                      Uploaded by <span className="text-foreground font-semibold">{selectedVideo.artist}</span> · {selectedVideo.views} views · {selectedVideo.timeAgo}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CategoryPage;
