import React, { useState, useEffect } from 'react';
import { Download, Search, Trash2, Video, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Progress } from '@/src/components/ui/progress';

interface VideoInfo {
  id: string;
  title: string;
  thumbnail: string;
  duration_string: string;
  formats: {
    format_id: string;
    ext: string;
    resolution: string;
    filesize?: number;
    format_note?: string;
  }[];
}

interface DownloadItem {
  id: string;
  title: string;
  filename: string;
  url: string;
  format_id: string;
  status: 'downloading' | 'completed' | 'failed';
  progress: number;
  size: number;
  created_at: string;
  error_message?: string;
}

export default function VideoScraper() {
  const [url, setUrl] = useState('');
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [info, setInfo] = useState<VideoInfo | null>(null);
  const [error, setError] = useState('');
  const [selectedFormat, setSelectedFormat] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);

  const fetchDownloads = async () => {
    try {
      const res = await fetch('/api/downloads');
      if (res.ok) {
        const data = await res.json();
        setDownloads(data);
      }
    } catch (err) {
      console.error('Failed to fetch downloads', err);
    }
  };

  useEffect(() => {
    fetchDownloads();
    const interval = setInterval(fetchDownloads, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleGetInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;

    // Basic URL validation
    try {
      new URL(url);
    } catch (err) {
      setError('Invalid URL format. Please enter a valid web address.');
      return;
    }

    setLoadingInfo(true);
    setError('');
    setInfo(null);

    try {
      const res = await fetch('/api/info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch video info');
      }

      // Filter formats to only show video formats with video and audio, or video only if we want
      // For simplicity, let's just show formats that have a resolution
      const validFormats = (data.formats || []).filter((f: any) => f.resolution && f.resolution !== 'audio only');
      data.formats = validFormats;
      
      if (validFormats.length > 0) {
        setSelectedFormat(validFormats[validFormats.length - 1].format_id); // Default to best quality usually at the end
      }

      setInfo(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoadingInfo(false);
    }
  };

  const handleDownload = async () => {
    if (!info || !selectedFormat) return;

    setDownloading(true);
    try {
      const res = await fetch('/api/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          format_id: selectedFormat,
          title: info.title,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to start download');
      }

      setUrl('');
      setInfo(null);
      fetchDownloads();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setDownloading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/file/${id}`, { method: 'DELETE' });
      fetchDownloads();
    } catch (err) {
      console.error('Failed to delete', err);
    }
  };

  const formatBytes = (bytes: number) => {
    if (!bytes) return 'Unknown size';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-4 md:p-8 font-sans">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="text-center space-y-4 py-8">
          <div className="inline-flex items-center justify-center p-3 bg-purple-600/20 rounded-full mb-4">
            <Video className="w-8 h-8 text-purple-500" />
          </div>
          <h1 className="text-4xl font-bold tracking-tight">Video Scraper</h1>
          <p className="text-zinc-400 max-w-xl mx-auto">
            Download videos from over 1000+ supported websites. Fast, free, and no limits.
          </p>
        </div>

        {/* Main Input Card */}
        <Card className="border-purple-900/50 shadow-lg shadow-purple-900/20">
          <CardContent className="p-6">
            <form onSubmit={handleGetInfo} className="flex flex-col md:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                <Input
                  type="url"
                  placeholder="Paste video URL here (e.g., YouTube, Twitter, TikTok...)"
                  className="pl-10 h-12 text-base bg-zinc-900/80 border-zinc-800 focus-visible:ring-purple-600"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  required
                />
              </div>
              <Button 
                type="submit" 
                className="h-12 px-8 bg-purple-600 hover:bg-purple-700 text-white font-medium"
                disabled={loadingInfo || !url}
              >
                {loadingInfo ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Get Info'}
              </Button>
            </form>

            {error && (
              <div className="mt-4 p-4 bg-red-950/50 border border-red-900/50 rounded-lg flex items-start gap-3 text-red-200">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <p>{error}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Video Info Card */}
        {info && (
          <Card className="overflow-hidden border-zinc-800 animate-in fade-in slide-in-from-bottom-4">
            <div className="flex flex-col md:flex-row">
              <div className="md:w-1/3 bg-zinc-900 relative">
                <img 
                  src={info.thumbnail} 
                  alt={info.title} 
                  className="w-full h-full object-cover aspect-video md:aspect-auto"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute bottom-2 right-2 bg-black/80 px-2 py-1 rounded text-xs font-medium">
                  {info.duration_string}
                </div>
              </div>
              <div className="p-6 md:w-2/3 flex flex-col justify-between">
                <div>
                  <h3 className="text-xl font-semibold line-clamp-2 mb-2">{info.title}</h3>
                  <p className="text-sm text-zinc-400 mb-6">Select format to download</p>
                  
                  <select 
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-md p-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 mb-6"
                    value={selectedFormat}
                    onChange={(e) => setSelectedFormat(e.target.value)}
                  >
                    {info.formats.map((format) => (
                      <option key={format.format_id} value={format.format_id}>
                        {format.resolution} - {format.ext} {format.format_note ? `(${format.format_note})` : ''} {format.filesize ? `- ${formatBytes(format.filesize)}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                
                <Button 
                  onClick={handleDownload} 
                  disabled={downloading}
                  className="w-full bg-purple-600 hover:bg-purple-700"
                >
                  {downloading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Starting Download...
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4 mr-2" />
                      Download Video
                    </>
                  )}
                </Button>
              </div>
            </div>
          </Card>
        )}

        {/* Downloads List */}
        {downloads.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <Download className="w-5 h-5 text-purple-500" />
              Recent Downloads
            </h2>
            <div className="grid gap-4">
              {downloads.map((download) => (
                <Card key={download.id} className="border-zinc-800 bg-zinc-900/30">
                  <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <div className="flex-1 min-w-0 w-full">
                      <p className="font-medium truncate mb-1">{download.title}</p>
                      <div className="flex items-center gap-3 text-xs text-zinc-400">
                        <span className={`capitalize px-2 py-0.5 rounded-full ${
                          download.status === 'completed' ? 'bg-green-950/50 text-green-400' :
                          download.status === 'failed' ? 'bg-red-950/50 text-red-400' :
                          'bg-zinc-800'
                        }`}>
                          {download.status}
                        </span>
                        {download.size > 0 && <span>{formatBytes(download.size)}</span>}
                        <span>{new Date(download.created_at).toLocaleString()}</span>
                      </div>
                      
                      {download.status === 'downloading' && (
                        <div className="mt-3">
                          <Progress value={download.progress} className="h-1.5" />
                        </div>
                      )}

                      {download.status === 'failed' && download.error_message && (
                        <div className="mt-2 text-xs text-red-400 bg-red-950/30 p-2 rounded border border-red-900/30">
                          {download.error_message}
                        </div>
                      )}
                    </div>
                    
                    <div className="flex items-center gap-2 w-full sm:w-auto mt-2 sm:mt-0">
                      {download.status === 'completed' && (
                        <Button 
                          variant="outline" 
                          size="sm"
                          className="flex-1 sm:flex-none border-zinc-700 hover:bg-zinc-800"
                          onClick={() => window.open(`/api/file/${download.filename}`, '_blank')}
                        >
                          <Download className="w-4 h-4 mr-2" />
                          Save
                        </Button>
                      )}
                      <Button 
                        variant="ghost" 
                        size="icon"
                        className="text-zinc-400 hover:text-red-400 hover:bg-red-950/30"
                        onClick={() => handleDelete(download.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
