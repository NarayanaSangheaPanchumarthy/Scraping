import fs from 'fs';

async function download() {
  const res = await fetch('https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp');
  const buffer = await res.arrayBuffer();
  fs.writeFileSync('yt-dlp', Buffer.from(buffer));
  fs.chmodSync('yt-dlp', '755');
  console.log('Downloaded yt-dlp, size:', buffer.byteLength);
}

download().catch(console.error);
