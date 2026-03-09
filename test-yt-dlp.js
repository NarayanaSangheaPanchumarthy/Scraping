import { execSync } from 'child_process';
try {
  const output = execSync('./yt-dlp --version').toString();
  console.log('Version:', output);
} catch (e) {
  console.error('Error:', e.message);
}
