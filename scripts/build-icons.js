const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const source = path.join(root, 'assets', 'blendbase-mark.svg');
const pngOutput = path.join(root, 'assets', 'blendbase-icon.png');
const icnsOutput = path.join(root, 'build', 'icon.icns');
const iconFiles = [
  [16, 'icon_16x16.png'],
  [32, 'icon_16x16@2x.png'],
  [32, 'icon_32x32.png'],
  [64, 'icon_32x32@2x.png'],
  [128, 'icon_128x128.png'],
  [256, 'icon_128x128@2x.png'],
  [256, 'icon_256x256.png'],
  [512, 'icon_256x256@2x.png'],
  [512, 'icon_512x512.png'],
  [1024, 'icon_512x512@2x.png']
];

app.whenReady().then(async () => {
  const window = new BrowserWindow({
    width: 1024,
    height: 1024,
    show: false,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    webPreferences: { offscreen: true }
  });

  await window.loadFile(source);
  const captured = await window.webContents.capturePage();
  const base = captured.resize({ width: 1024, height: 1024, quality: 'best' });
  fs.writeFileSync(pngOutput, base.toPNG());

  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'blendbase-icons-'));
  const iconset = path.join(temporaryDirectory, 'icon.iconset');
  fs.mkdirSync(iconset);
  for (const [size, filename] of iconFiles) {
    const image = base.resize({ width: size, height: size, quality: 'best' });
    fs.writeFileSync(path.join(iconset, filename), image.toPNG());
  }

  const result = spawnSync('/usr/bin/iconutil', ['-c', 'icns', iconset, '-o', icnsOutput], { encoding: 'utf8' });
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  window.destroy();

  if (result.status !== 0) {
    throw new Error(result.stderr || 'iconutil failed');
  }
  console.log(`Generated ${path.relative(root, pngOutput)} and ${path.relative(root, icnsOutput)}`);
  app.quit();
}).catch(error => {
  console.error(error);
  app.exit(1);
});
