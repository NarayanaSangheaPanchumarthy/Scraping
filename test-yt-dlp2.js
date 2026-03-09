import { execSync } from 'child_process';
try {
  const output = execSync('python3 ./yt-dlp --version').toString();
  console.log('yt-dlp Version:', output);
} catch (e) {
  console.error('Error:', e.message);
}
