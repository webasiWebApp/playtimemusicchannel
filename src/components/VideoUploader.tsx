import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { UploadCloud, CheckCircle, Loader2, AlertCircle } from 'lucide-react';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

interface VideoUploaderProps {
  onVideoReady?: (videoId: string, playlistUrl: string) => void;
}

export const VideoUploader: React.FC<VideoUploaderProps> = ({ onVideoReady }) => {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading_ffmpeg' | 'ready_to_upload' | 'transcoding' | 'uploading' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [ffmpegLog, setFfmpegLog] = useState<string>('');
  
  const ffmpegRef = useRef<FFmpeg>(new FFmpeg());
  const [videoId, setVideoId] = useState<string | null>(null);

  useEffect(() => {
    loadFFmpeg();
  }, []);

  const loadFFmpeg = async () => {
    try {
      setStatus('loading_ffmpeg');
      const ffmpeg = ffmpegRef.current;
      
      ffmpeg.on('log', ({ message }) => {
        setFfmpegLog(message);
        console.log(message);
      });

      ffmpeg.on('progress', ({ progress, time }) => {
        setProgress(Math.round(progress * 100));
      });

      const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
      await ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
      });
      
      setStatus('ready_to_upload');
    } catch (err: any) {
      console.error('Error loading FFmpeg:', err);
      setStatus('error');
      setErrorMsg('Failed to load video transcoder. Please ensure your browser supports WebAssembly and SharedArrayBuffer.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
    }
  };

  const processVideo = async () => {
    if (!file) return;
    
    setStatus('transcoding');
    setProgress(0);
    setErrorMsg('');

    try {
      const ffmpeg = ffmpegRef.current;
      const inputName = 'input.mp4';
      
      // 1. Write the file to FFmpeg's virtual filesystem
      await ffmpeg.writeFile(inputName, await fetchFile(file));

      // 2. Create the output directory inside FFmpeg's filesystem
      await ffmpeg.createDir('output');

      // 3. Run the FFmpeg command
      // For performance in browser, we'll just do a single 720p stream instead of 3 streams, 
      // otherwise it might crash the tab on weaker devices. You can add more streams later.
      await ffmpeg.exec([
        '-i', inputName,
        '-preset', 'ultrafast',
        '-g', '48',
        '-sc_threshold', '0',
        '-hls_time', '6',
        '-hls_playlist_type', 'vod',
        '-b:v', '2800k',
        '-s', '1280x720',
        '-c:v', 'libx264',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-hls_segment_filename', 'output/segment_%03d.ts',
        'output/master.m3u8'
      ]);

      setStatus('uploading');
      
      // 4. Create the Database Record first
      const vTitle = title || file.name;
      const { data: dbData, error: dbError } = await supabase
        .from('videos')
        .insert({
          title: vTitle,
          original_filename: file.name,
          status: 'processing'
        })
        .select()
        .single();

      if (dbError || !dbData) throw new Error('Database insert failed: ' + dbError?.message);
      
      const newVideoId = dbData.id;
      setVideoId(newVideoId);

      // 5. Read all generated files and upload them to Supabase Storage
      const outputFiles = await ffmpeg.listDir('output');
      
      for (const f of outputFiles) {
        if (!f.isDir) {
          const fileData = await ffmpeg.readFile(`output/${f.name}`);
          // readFile returns a Uint8Array, we convert to Blob for uploading
          const blob = new Blob([fileData as any], { type: f.name.endsWith('.m3u8') ? 'application/x-mpegURL' : 'video/MP2T' });
          
          const { error: uploadError } = await supabase.storage
            .from('videos')
            .upload(`processed/${newVideoId}/${f.name}`, blob, {
              upsert: true
            });
            
          if (uploadError) throw new Error(`Failed to upload ${f.name}: ` + uploadError.message);
        }
      }

      // 6. Get Public URL for master.m3u8
      const { data: publicUrlData } = supabase.storage
        .from('videos')
        .getPublicUrl(`processed/${newVideoId}/master.m3u8`);
        
      const playlistUrl = publicUrlData.publicUrl;

      // 7. Update Database status to ready
      await supabase
        .from('videos')
        .update({
          status: 'ready',
          playlist_url: playlistUrl
        })
        .eq('id', newVideoId);

      // Clean up virtual filesystem
      await ffmpeg.deleteFile(inputName);
      // To properly delete directory in ffmpeg wasm we have to delete files first
      for (const f of outputFiles) {
        if (!f.isDir) await ffmpeg.deleteFile(`output/${f.name}`);
      }
      await ffmpeg.deleteDir('output');

      setStatus('done');
      if (onVideoReady) {
        onVideoReady(newVideoId, playlistUrl);
      }

    } catch (err: any) {
      console.error('Transcoding/Upload error:', err);
      setStatus('error');
      setErrorMsg(err.message || 'An error occurred during processing.');
    }
  };

  return (
    <div className="w-full max-w-md mx-auto p-6 bg-white dark:bg-zinc-900 rounded-xl shadow-md border border-gray-200 dark:border-zinc-800 transition-all duration-300">
      <h2 className="text-2xl font-bold mb-6 text-gray-800 dark:text-gray-100">Upload 4K Video</h2>
      
      {status === 'loading_ffmpeg' && (
         <div className="flex flex-col items-center justify-center py-10 space-y-4">
           <Loader2 className="w-12 h-12 text-blue-500 animate-spin" />
           <h3 className="text-lg font-medium text-gray-800 dark:text-gray-200">Initializing Transcoder...</h3>
           <p className="text-sm text-gray-500 text-center">Loading WebAssembly modules</p>
         </div>
      )}

      {(status === 'ready_to_upload' || status === 'error') && (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title</label>
            <input 
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter video title"
              className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-zinc-700 bg-transparent text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          
          <div className="flex items-center justify-center w-full">
            <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 dark:hover:bg-zinc-800 dark:bg-zinc-900 hover:bg-gray-100 dark:border-zinc-700 transition-colors">
              <div className="flex flex-col items-center justify-center pt-5 pb-6">
                <UploadCloud className="w-10 h-10 mb-3 text-gray-400" />
                <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
                  <span className="font-semibold">Click to upload</span> or drag and drop
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">MP4 up to 4K resolution</p>
              </div>
              <input type="file" className="hidden" accept="video/mp4,video/x-m4v,video/*" onChange={handleFileChange} />
            </label>
          </div>

          {file && (
            <div className="text-sm text-gray-600 dark:text-gray-300">
              Selected: <span className="font-medium">{file.name}</span> ({(file.size / (1024 * 1024)).toFixed(2)} MB)
            </div>
          )}

          {status === 'error' && (
            <div className="flex flex-col gap-2 text-red-600 bg-red-50 dark:bg-red-900/20 p-3 rounded-lg">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5" />
                <p className="text-sm font-semibold">Error occurred</p>
              </div>
              <p className="text-xs">{errorMsg}</p>
            </div>
          )}

          <button
            onClick={processVideo}
            disabled={!file}
            className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Transcode and Upload
          </button>
        </div>
      )}

      {status === 'transcoding' && (
        <div className="flex flex-col items-center justify-center py-10 space-y-4">
          <div className="relative">
            <Loader2 className="w-12 h-12 text-purple-500 animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-purple-700 dark:text-purple-300">
              {progress}%
            </div>
          </div>
          <h3 className="text-lg font-medium text-gray-800 dark:text-gray-200">Transcoding...</h3>
          <p className="text-sm text-gray-500 text-center">Using your browser's CPU to encode HLS</p>
          <div className="w-full h-24 overflow-y-auto bg-gray-100 dark:bg-zinc-800 rounded p-2 text-xs font-mono text-gray-500 flex flex-col-reverse">
            {ffmpegLog}
          </div>
        </div>
      )}

      {status === 'uploading' && (
        <div className="flex flex-col items-center justify-center py-10 space-y-4">
          <Loader2 className="w-12 h-12 text-blue-500 animate-spin" />
          <h3 className="text-lg font-medium text-gray-800 dark:text-gray-200">Uploading Streams...</h3>
          <p className="text-sm text-gray-500 text-center">Sending generated segments to Supabase Storage</p>
        </div>
      )}

      {status === 'done' && (
        <div className="flex flex-col items-center justify-center py-10 space-y-4">
          <CheckCircle className="w-16 h-16 text-green-500" />
          <h3 className="text-xl font-bold text-gray-800 dark:text-gray-200">All Done!</h3>
          <p className="text-sm text-gray-500 text-center mb-4">Your video has been successfully transcoded and uploaded.</p>
          <button
            onClick={() => {
              setStatus('ready_to_upload');
              setFile(null);
              setTitle('');
              setVideoId(null);
              setProgress(0);
            }}
            className="text-blue-500 hover:text-blue-600 font-medium"
          >
            Upload another video
          </button>
        </div>
      )}
    </div>
  );
};
