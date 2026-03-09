import { create } from 'yt-dlp-exec';
import path from 'path';

const ytDlp = create(path.join(process.cwd(), 'yt-dlp'));

async function test() {
  try {
    const info = await ytDlp('https://www.youtube.com/watch?v=jNQXAC9IVRw', {
      dumpJson: true,
      noWarnings: true,
    });
    console.log('Title:', info.title);
  } catch (e) {
    console.error('Error:', e);
  }
}

test();
