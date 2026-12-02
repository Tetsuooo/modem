// Which Python the builder runs yt-dlp with (downloads, Health, "Update yt-dlp").
//
// Not simply "python": on the desktop that was 3.10 (first on the PATH), too old for new
// yt-dlp versions, while a Python 3.13 sat installed next to it (2026-12-02). So on Windows
// the newest Python 3.11+ that the "py" launcher knows is used (not embedded copies inside
// other apps, e.g. ComfyUI's), and only without one plain "python".
// MODEM_PYTHON=<path to python.exe> overrides it.
const { execFileSync } = require('child_process');

function pick() {
  if (process.env.MODEM_PYTHON) return process.env.MODEM_PYTHON;
  if (process.platform !== 'win32') return 'python3';
  try {
    const out = execFileSync('py', ['-0p'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 10000 });
    // lines like " -V:3.13 *        C:\...\Python313\python.exe" (3.13t = free-threaded: skipped)
    const found = out.split(/\r?\n/)
      .map((l) => l.match(/-V:(\d+)\.(\d+)(-[\w]+)?\s+\*?\s*(\S.*python\.exe)\s*$/i))
      .filter(Boolean)
      .map((m) => ({ major: Number(m[1]), minor: Number(m[2]), path: m[4].trim() }))
      .filter((x) => x.major === 3 && x.minor >= 11 && !/embed|comfyui|portable/i.test(x.path))
      .sort((a, b) => b.minor - a.minor);
    if (found.length) return found[0].path;
  } catch (e) { /* no py launcher */ }
  return 'python';
}

const PYTHON_CMD = pick();
module.exports = { PYTHON_CMD };
