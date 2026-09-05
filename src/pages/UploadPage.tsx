import React, { useState } from 'react';
import { VideoUploader } from '../components/VideoUploader';
import VideoPlayer from '../components/VideoPlayer';

const UploadPage = () => {
  const [readyVideo, setReadyVideo] = useState<{ id: string; url: string } | null>(null);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-zinc-950 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">Video Upload Studio</h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Upload your 4K MP4 videos to be transcoded to HLS streams.
          </p>
        </div>

        {!readyVideo ? (
          <VideoUploader
            onVideoReady={(id, url) => setReadyVideo({ id, url })}
          />
        ) : (
          <div className="space-y-6">
            <div className="bg-white dark:bg-zinc-900 shadow rounded-lg p-6">
              <h2 className="text-xl font-bold mb-4 dark:text-white">Preview</h2>
              <div className="aspect-video w-full rounded-xl overflow-hidden bg-black">
                <VideoPlayer src={readyVideo.url} autoPlay={true} isHls={true} />
              </div>
            </div>
            <div className="text-center">
              <button
                onClick={() => setReadyVideo(null)}
                className="text-blue-500 hover:text-blue-600 font-medium"
              >
                Upload another video
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UploadPage;
