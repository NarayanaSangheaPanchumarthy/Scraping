import React, { useState, useEffect } from 'react';
import { Download, Search, Trash2, Video, AlertCircle, Loader2, Globe, Zap, Infinity as InfinityIcon, CheckCircle2, Github } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Card, CardContent } from '@/src/components/ui/card';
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

export default function App() {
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
    <div className="min-h-screen bg-zinc-950 text-zinc-50 font-sans selection:bg-purple-500/30 flex flex-col">
      
      {/* Navbar */}
      <nav className="border-b border-white/5 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-purple-600 p-1.5 rounded-lg">
              <Video className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight">Scrape<span className="text-purple-500">Vid</span></span>
          </div>
          <div className="flex items-center gap-4">
            <a href="https://github.com" target="_blank" rel="noreferrer" className="text-zinc-400 hover:text-white transition-colors">
              <Github className="w-5 h-5" />
            </a>
          </div>
        </div>
      </nav>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative pt-24 pb-16 px-4 md:pt-32 md:pb-24 overflow-hidden">
          {/* Background glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-purple-600/20 rounded-full blur-[120px] pointer-events-none" />
          
          <div className="max-w-4xl mx-auto text-center relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-sm font-medium mb-8">
              <Zap className="w-4 h-4" />
              <span>Lightning fast downloads</span>
            </div>
            
            <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6 leading-tight">
              Download Any Video. <br className="hidden md:block" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-600">
                Instantly.
              </span>
            </h1>
            
            <p className="text-lg md:text-xl text-zinc-400 max-w-2xl mx-auto mb-12">
              Paste a link from YouTube, Twitter, TikTok, or 1000+ other supported platforms. 
              Get your video in the highest quality available, completely free.
            </p>

            {/* Main Input Card */}
            <div className="max-w-3xl mx-auto text-left">
              <Card className="border-purple-900/50 shadow-2xl shadow-purple-900/20 bg-zinc-900/80 backdrop-blur-sm">
                <CardContent className="p-6">
                  <form onSubmit={handleGetInfo} className="flex flex-col md:flex-row gap-4">
                    <div className="flex-1 relative">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                      <Input
                        type="url"
                        placeholder="Paste video URL here..."
                        className="pl-12 h-14 text-lg bg-zinc-950/50 border-zinc-800 focus-visible:ring-purple-600 rounded-xl"
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        required
                      />
                    </div>
                    <Button 
                      type="submit" 
                      className="h-14 px-8 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-xl text-lg transition-all"
                      disabled={loadingInfo || !url}
                    >
                      {loadingInfo ? <Loader2 className="w-6 h-6 animate-spin" /> : 'Get Video'}
                    </Button>
                  </form>

                  {error && (
                    <div className="mt-4 p-4 bg-red-950/50 border border-red-900/50 rounded-xl flex items-start gap-3 text-red-200 animate-in fade-in slide-in-from-top-2">
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                      <p>{error}</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Video Info Card (Appears after fetching) */}
              {info && (
                <Card className="mt-6 overflow-hidden border-zinc-800 bg-zinc-900/80 backdrop-blur-sm animate-in fade-in slide-in-from-bottom-4 shadow-xl">
                  <div className="flex flex-col md:flex-row">
                    <div className="md:w-2/5 bg-zinc-950 relative">
                      <img 
                        src={info.thumbnail} 
                        alt={info.title} 
                        className="w-full h-full object-cover aspect-video md:aspect-auto"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute bottom-3 right-3 bg-black/80 px-2 py-1 rounded text-xs font-medium backdrop-blur-md">
                        {info.duration_string}
                      </div>
                    </div>
                    <div className="p-6 md:w-3/5 flex flex-col justify-between">
                      <div>
                        <h3 className="text-xl font-semibold line-clamp-2 mb-2 leading-snug">{info.title}</h3>
                        <p className="text-sm text-zinc-400 mb-4">Select format to download</p>
                        
                        <select 
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 mb-6"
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
                        className="w-full h-12 bg-purple-600 hover:bg-purple-700 rounded-lg font-medium"
                      >
                        {downloading ? (
                          <>
                            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                            Starting Download...
                          </>
                        ) : (
                          <>
                            <Download className="w-5 h-5 mr-2" />
                            Download Video
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </Card>
              )}
            </div>
          </div>
        </section>

        {/* Downloads Section */}
        {downloads.length > 0 && (
          <section className="py-12 px-4 border-t border-white/5 bg-zinc-950/50">
            <div className="max-w-4xl mx-auto space-y-6">
              <h2 className="text-2xl font-semibold flex items-center gap-2">
                <Download className="w-6 h-6 text-purple-500" />
                Recent Downloads
              </h2>
              <div className="grid gap-4">
                {downloads.map((download) => (
                  <Card key={download.id} className="border-zinc-800 bg-zinc-900/40 hover:bg-zinc-900/60 transition-colors">
                    <CardContent className="p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                      <div className="flex-1 min-w-0 w-full">
                        <p className="font-medium truncate mb-2 text-zinc-100">{download.title}</p>
                        <div className="flex items-center gap-3 text-xs text-zinc-400">
                          <span className={`capitalize px-2.5 py-1 rounded-full font-medium ${
                            download.status === 'completed' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                            download.status === 'failed' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                            'bg-zinc-800 text-zinc-300 border border-zinc-700'
                          }`}>
                            {download.status}
                          </span>
                          {download.size > 0 && <span>{formatBytes(download.size)}</span>}
                          <span>{new Date(download.created_at).toLocaleString()}</span>
                        </div>
                        
                        {download.status === 'downloading' && (
                          <div className="mt-4">
                            <Progress value={download.progress} className="h-1.5 bg-zinc-800" />
                          </div>
                        )}

                        {download.status === 'failed' && download.error_message && (
                          <div className="mt-3 text-sm text-red-400 bg-red-950/30 p-3 rounded-lg border border-red-900/30">
                            {download.error_message}
                          </div>
                        )}
                      </div>
                      
                      <div className="flex items-center gap-2 w-full sm:w-auto mt-4 sm:mt-0">
                        {download.status === 'completed' && (
                          <Button 
                            variant="outline" 
                            className="flex-1 sm:flex-none border-zinc-700 hover:bg-zinc-800 hover:text-white"
                            onClick={() => window.open(`/api/file/${download.filename}`, '_blank')}
                          >
                            <Download className="w-4 h-4 mr-2" />
                            Save File
                          </Button>
                        )}
                        <Button 
                          variant="ghost" 
                          size="icon"
                          className="text-zinc-500 hover:text-red-400 hover:bg-red-500/10"
                          onClick={() => handleDelete(download.id)}
                        >
                          <Trash2 className="w-5 h-5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Features Section */}
        <section className="py-24 px-4 bg-zinc-900/30 border-t border-white/5">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">Why use ScrapeVid?</h2>
              <p className="text-zinc-400 max-w-2xl mx-auto">The most powerful, reliable, and easiest way to save videos from the internet directly to your device.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="bg-zinc-900/50 border border-white/5 p-8 rounded-2xl">
                <div className="bg-purple-500/10 w-12 h-12 rounded-xl flex items-center justify-center mb-6">
                  <Globe className="w-6 h-6 text-purple-400" />
                </div>
                <h3 className="text-xl font-semibold mb-3">1000+ Sites Supported</h3>
                <p className="text-zinc-400 leading-relaxed">
                  Powered by yt-dlp, we support almost every video platform on the internet including YouTube, Twitter, TikTok, Reddit, and Vimeo.
                </p>
              </div>

              <div className="bg-zinc-900/50 border border-white/5 p-8 rounded-2xl">
                <div className="bg-pink-500/10 w-12 h-12 rounded-xl flex items-center justify-center mb-6">
                  <InfinityIcon className="w-6 h-6 text-pink-400" />
                </div>
                <h3 className="text-xl font-semibold mb-3">No Limits</h3>
                <p className="text-zinc-400 leading-relaxed">
                  Download as many videos as you want. No daily limits, no paywalls, and no watermarks added to your files.
                </p>
              </div>

              <div className="bg-zinc-900/50 border border-white/5 p-8 rounded-2xl">
                <div className="bg-emerald-500/10 w-12 h-12 rounded-xl flex items-center justify-center mb-6">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                </div>
                <h3 className="text-xl font-semibold mb-3">Highest Quality</h3>
                <p className="text-zinc-400 leading-relaxed">
                  Choose your preferred resolution and format. We fetch the highest quality streams available, up to 4K when supported.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-8 border-t border-white/5 bg-zinc-950 text-center text-zinc-500">
        <div className="max-w-6xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Video className="w-5 h-5 text-zinc-600" />
            <span className="font-semibold text-zinc-400">ScrapeVid</span>
          </div>
          <p className="text-sm">
            © {new Date().getFullYear()} ScrapeVid. For educational purposes only.
          </p>
        </div>
      </footer>
    </div>
  );
}
