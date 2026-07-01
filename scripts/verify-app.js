const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const required = [
  'index.html', 'callback.html', 'main.js', 'preload.js', 'empty-preload.js',
  'auth-callback-server.js',
  'data-backup.js',
  'secure-store.js',
  'navigation-policy.js',
  'oauth-redirect.js',
  'crossfade-policy.js',
  'playlist-manager.js', 'playlist-file.js', 'queue-manager.js', 'audio-analyzer.js',
  'aiff-playback.js',
  'track-analysis-store.js', 'analysis-queue.js',
  'smart-playlist.js', 'playback-stats.js',
  'harmonic-mix.js',
  'preload-coordinator.js',
  'playback-error-policy.js',
  'audio-analyzer-worker.js', 'local-library-store.js', 'settings-manager.js',
  'library-state.js', 'library-health.js', 'track-metadata.js', 'oauth-token-manager.js', 'network-utils.js', 'request-gate.js'
];

const failures = [];
for (const file of required) {
  if (!fs.existsSync(path.join(root, file))) failures.push(`Missing required file: ${file}`);
}

for (const file of ['index.html', 'callback.html']) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match => match[1]).filter(Boolean);
  scripts.forEach((source, index) => {
    try { new vm.Script(source, { filename: `${file}:inline-${index}` }); }
    catch (error) { failures.push(`${file} inline script ${index}: ${error.message}`); }
  });
  for (const match of html.matchAll(/<script\s+src="([^"]+)"/g)) {
    const src = match[1];
    if (!/^https?:/.test(src) && !fs.existsSync(path.join(root, src))) failures.push(`${file} references missing script: ${src}`);
  }
}

const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
if (!main.includes('contextIsolation: true')) failures.push('contextIsolation must remain enabled');
if (!main.includes('nodeIntegration: false')) failures.push('nodeIntegration must remain disabled');
if (!main.includes("server.listen(8888, '127.0.0.1')")) failures.push('OAuth callback server binding is missing');
if (!main.includes('setWindowOpenHandler')) failures.push('Popup navigation policy is missing');
if (!main.includes("ipcMain.handle('file:show-in-folder'")) failures.push('Finder reveal handler is missing');
if (!main.includes("preload: path.join(__dirname, 'empty-preload.js')")) failures.push('OAuth popups must use the empty preload');

const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
if (!indexHtml.includes('id="sync-local-btn"') || !indexHtml.includes('async function syncLocalLibrary()')) failures.push('Local library rescan control is missing');
for (const directive of ["default-src 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"]) {
  if (!indexHtml.includes(directive)) failures.push(`Main CSP is missing: ${directive}`);
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Verified ${required.length} app files and HTML entry points.`);
}
