import { execSync } from 'child_process';
try {
  const output = execSync('python3 --version').toString();
  console.log('Python Version:', output);
} catch (e) {
  console.error('Error:', e.message);
}
