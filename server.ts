import express from 'express';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// Ensure downloads directory exists
const DOWNLOAD_DIR = path.join(process.cwd(), 'downloads');
if (!fs.existsSync(DOWNLOAD_DIR)) {
  fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
}

// Mock yt-dlp for preview purposes since Python is not available in this container
const ytDlp = async (url: string, options: any) => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (options.dumpJson) {
        resolve({
          id: 'mock-video-id',
          title: 'Mock Video Title (Preview Mode)',
          thumbnail: 'https://picsum.photos/seed/video/640/360',
          duration_string: '10:00',
          formats: [
            { format_id: '136', ext: 'mp4', resolution: '720p', filesize: 15000000, format_note: 'HD' },
            { format_id: '137', ext: 'mp4', resolution: '1080p', filesize: 35000000, format_note: 'FHD' }
          ]
        });
      } else {
        // Mock download process
        setTimeout(() => {
          // Create a dummy file
          if (options.output) {
            fs.writeFileSync(options.output, 'Mock video content');
          }
          resolve(true);
        }, 3000);
      }
    }, 1000);
  });
};

// Initialize SQLite database (Alternative to MongoDB for local container)
const db = new Database('downloads.db');
db.exec(`
  CREATE TABLE IF NOT EXISTS downloads (
    id TEXT PRIMARY KEY,
    title TEXT,
    filename TEXT,
    url TEXT,
    format_id TEXT,
    status TEXT,
    progress REAL,
    size INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

try {
  db.exec('ALTER TABLE downloads ADD COLUMN error_message TEXT');
} catch (e) {
  // Column already exists
}

// Auto-cleanup task (every hour)
setInterval(() => {
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const oldDownloads = db.prepare('SELECT * FROM downloads WHERE created_at < ?').all(twentyFourHoursAgo) as any[];
  
  for (const download of oldDownloads) {
    const filePath = path.join(DOWNLOAD_DIR, download.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    db.prepare('DELETE FROM downloads WHERE id = ?').run(download.id);
  }
}, 60 * 60 * 1000);

// API Routes
app.post('/api/info', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'URL is required' });

    const info = await ytDlp(url, {
      dumpJson: true,
      noWarnings: true,
      noCallHome: true,
      noCheckCertificate: true,
      preferFreeFormats: true,
      youtubeSkipDashManifest: true,
    });

    res.json(info);
  } catch (error: any) {
    console.error('Error fetching info:', error);
    let errorMessage = 'Failed to fetch video info. Ensure the URL is valid.';
    
    if (error.message) {
      if (error.message.includes('Unsupported URL')) {
        errorMessage = 'Unsupported URL format. Please enter a valid video link.';
      } else if (error.message.includes('Video unavailable') || error.message.includes('Private video')) {
        errorMessage = 'This video is unavailable or private.';
      } else if (error.message.includes('HTTP Error 404')) {
        errorMessage = 'Video not found (404). Please check the URL.';
      } else {
        const match = error.message.match(/ERROR: (.*)/);
        if (match && match[1]) {
          errorMessage = match[1];
        }
      }
    }
    
    res.status(500).json({ error: errorMessage });
  }
});

app.post('/api/download', async (req, res) => {
  try {
    const { url, format_id, title } = req.body;
    if (!url) return res.status(400).json({ error: 'URL is required' });

    const id = Date.now().toString();
    const safeTitle = (title || 'video').replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const filename = `${safeTitle}_${id}.mp4`;
    const filePath = path.join(DOWNLOAD_DIR, filename);

    // Insert into DB
    db.prepare('INSERT INTO downloads (id, title, filename, url, format_id, status, progress, size) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, title || 'Unknown', filename, url, format_id || 'best', 'downloading', 0, 0);

    // Start download asynchronously
    const ytDlpProcess = ytDlp(url, {
      format: format_id || 'best',
      output: filePath,
      noWarnings: true,
      noCallHome: true,
      noCheckCertificate: true,
    });

    // We can't easily track progress with yt-dlp-exec without parsing stdout,
    // so we'll just mark it as completed when done.
    ytDlpProcess.then(() => {
      let size = 0;
      if (fs.existsSync(filePath)) {
        size = fs.statSync(filePath).size;
      }
      db.prepare('UPDATE downloads SET status = ?, progress = ?, size = ? WHERE id = ?')
        .run('completed', 100, size, id);
    }).catch((err: any) => {
      console.error('Download error:', err);
      let errorMsg = 'Download failed';
      if (err.message) {
        const match = err.message.match(/ERROR: (.*)/);
        if (match && match[1]) errorMsg = match[1];
      }
      db.prepare('UPDATE downloads SET status = ?, error_message = ? WHERE id = ?').run('failed', errorMsg, id);
    });

    res.json({ id, message: 'Download started' });
  } catch (error: any) {
    console.error('Error starting download:', error);
    res.status(500).json({ error: 'Failed to start download' });
  }
});

app.get('/api/downloads', (req, res) => {
  try {
    const downloads = db.prepare('SELECT * FROM downloads ORDER BY created_at DESC').all();
    res.json(downloads);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch downloads' });
  }
});

app.get('/api/file/:filename', (req, res) => {
  const { filename } = req.params;
  const filePath = path.join(DOWNLOAD_DIR, filename);
  
  if (fs.existsSync(filePath)) {
    res.download(filePath);
  } else {
    res.status(404).json({ error: 'File not found' });
  }
});

app.delete('/api/file/:id', (req, res) => {
  try {
    const { id } = req.params;
    const download = db.prepare('SELECT * FROM downloads WHERE id = ?').get(id) as any;
    
    if (download) {
      const filePath = path.join(DOWNLOAD_DIR, download.filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      db.prepare('DELETE FROM downloads WHERE id = ?').run(id);
      res.json({ message: 'Deleted successfully' });
    } else {
      res.status(404).json({ error: 'Download not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
