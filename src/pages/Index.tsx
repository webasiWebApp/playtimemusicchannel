import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { videoService, Video } from "@/lib/supabase";
import TopNav from "@/components/TopNav";
import HeroSection from "@/components/HeroSection";
import ContentRow from "@/components/ContentRow";
import FeatureBanner from "@/components/FeatureBanner";
import Footer from "@/components/Footer";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { X } from "lucide-react";
import VideoPlayer from "@/components/VideoPlayer";

import thumb4 from "@/assets/thumb-4.jpg";
import thumb6 from "@/assets/thumb-6.jpg";

const Index = () => {
  const navigate = useNavigate();
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVideo, setSelectedVideo] = useState<Video | null>(null);

  useEffect(() => {
    const fetchVideos = async () => {
      setLoading(true);
      try {
        const fetched = await videoService.getVideos();
        setVideos(fetched);
      } catch (error) {
        console.error("Failed to load catalog videos:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchVideos();
  }, []);

  // Filter videos by categories for ContentRows
  const series = videos.filter((v) => v.category.toLowerCase() === "series");
  const movies = videos.filter((v) => v.category.toLowerCase() === "movies");
  const documentaries = videos.filter((v) => v.category.toLowerCase() === "documentaries");

  const handleVideoClick = (item: any) => {
    // Map ContentItem back to Video structure if needed, they are compatible
    setSelectedVideo(item as Video);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col justify-between">
      <div>
        <TopNav />
        <HeroSection />

        <div className="relative z-10 -mt-16 pb-4">
          {/* Series Row */}
          <ContentRow 
            title="Series" 
            viewAllLabel="ALL SERIES" 
            items={loading ? [] : series} 
            onItemClick={handleVideoClick}
            onViewAllClick={() => navigate("/category/series")}
          />

          <FeatureBanner
            image={thumb4}
            title="ELECTRIC FURY"
            subtitle="New Series Now Streaming"
            description="Volt's explosive journey from underground raves to the world's biggest stages."
            align="right"
          />

          {/* Movies Row */}
          <ContentRow 
            title="Movies" 
            viewAllLabel="ALL MOVIES" 
            items={loading ? [] : movies} 
            onItemClick={handleVideoClick}
            onViewAllClick={() => navigate("/category/movies")}
          />

          <FeatureBanner
            image={thumb6}
            title="SHADOWS"
            subtitle="Now Streaming"
            description="KAGE explores the darkness between fame and anonymity in this gripping documentary."
            align="right"
          />

          {/* Documentaries Row */}
          <ContentRow 
            title="Documentaries" 
            viewAllLabel="ALL DOCUMENTARIES" 
            items={loading ? [] : documentaries} 
            onItemClick={handleVideoClick}
            onViewAllClick={() => navigate("/category/documentaries")}
          />
        </div>
      </div>

      <Footer />

      {/* Reusable Video Player Dialog */}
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
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Index;
