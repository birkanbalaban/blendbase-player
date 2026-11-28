const { app, BrowserWindow, ipcMain, safeStorage, shell, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { pathToFileURL } = require('url');
const { createAuthCallbackHandler } = require('./auth-callback-server');
const { createSecureStore } = require('./secure-store');
const { isAllowedAuthPopup, isAllowedAuthNavigation } = require('./navigation-policy');

let mainWindow = null;
let authCallbackServer = null;
const appIconPath = path.join(__dirname, 'assets', 'blendbase-icon.png');

app.setName('BlendBase');

function registerSecureStore() {
  const store = createSecureStore(path.join(app.getPath('userData'), 'secure-store.json'));
  ipcMain.handle('secure-store:get', (_event, key) => {
    const encrypted = store.get(key);
    if (!encrypted || !safeStorage.isEncryptionAvailable()) return null;
    try { return safeStorage.decryptString(Buffer.from(encrypted, 'base64')); }
    catch (_) { return null; }
  });
  ipcMain.handle('secure-store:set', (_event, key, value) => {
    if (!safeStorage.isEncryptionAvailable()) return false;
    try { return store.set(key, safeStorage.encryptString(String(value)).toString('base64')); }
    catch (error) { console.error('[secure-store] write failed:', error.message); return false; }
  });
  ipcMain.handle('secure-store:remove', (_event, key) => {
    try { return store.remove(key); }
    catch (error) { console.error('[secure-store] remove failed:', error.message); return false; }
  });
  ipcMain.handle('file:show-in-folder', (_event, filePath) => {
    if (typeof filePath !== 'string' || !path.isAbsolute(filePath) || !fs.existsSync(filePath)) return false;
    shell.showItemInFolder(path.normalize(filePath));
    return true;
  });
  const normalBounds = new Map();
  ipcMain.handle('window:set-mini', (event, enabled) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return false;
    if (enabled) {
      normalBounds.set(win.id, win.getBounds());
      win.setAlwaysOnTop(true, 'floating');
      win.setResizable(false);
      win.setMinimumSize(520, 140);
      
      const winWidth = 560;
      const winHeight = 150;
      
      try {
        const primaryDisplay = screen.getPrimaryDisplay();
        const { x, y, width, height } = primaryDisplay.workArea;
        const targetX = Math.round(x + (width - winWidth) / 2);
        const targetY = Math.round(y + height - winHeight - 20);
        win.setBounds({ x: targetX, y: targetY, width: winWidth, height: winHeight }, true);
      } catch (err) {
        win.setSize(winWidth, winHeight, true);
      }
      
      win.setOpacity(0.8);
    } else {
      win.setAlwaysOnTop(false);
      win.setResizable(true);
      win.setMinimumSize(900, 600);
      win.setOpacity(1.0);
      const bounds = normalBounds.get(win.id);
      if (bounds) win.setBounds(bounds, true);
      else win.setSize(1280, 800, true);
    }
    return true;
  });
  ipcMain.on('window:set-opacity', (event, opacity) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) win.setOpacity(Math.max(0.1, Math.min(1.0, Number(opacity))));
  });
}

function startAuthCallbackServer() {
  const callback = fs.readFileSync(path.join(__dirname, 'callback.html'));
  const server = http.createServer(createAuthCallbackHandler(callback));
  server.on('error', error => console.error('[auth] callback server:', error.message));
  server.listen(8888, '127.0.0.1');
  return server;
}

function createWindow () {
  const appEntryUrl = pathToFileURL(path.join(__dirname, 'index.html')).href;
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    icon: appIconPath,
    titleBarStyle: 'hiddenInset', // frameless but keeps traffic lights
    vibrancy: 'under-window', // macOS glass effect
    visualEffectState: 'active',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.webContents.on('console-message', (_event, level, message) => {
    if (level >= 2) console.error(`[renderer] ${message}`);
  });
  mainWindow.webContents.on('did-fail-load', (_event, code, description) => {
    console.error(`[renderer] load failed (${code}): ${description}`);
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url !== appEntryUrl) event.preventDefault();
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => isAllowedAuthPopup(url) ? {
    action: 'allow',
    overrideBrowserWindowOptions: {
      show: true,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        preload: path.join(__dirname, 'empty-preload.js')
      }
    }
  } : { action: 'deny' });
  mainWindow.webContents.on('did-create-window', childWindow => {
    childWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    const guardNavigation = (event, url) => {
      if (!isAllowedAuthNavigation(url)) event.preventDefault();
    };
    childWindow.webContents.on('will-navigate', guardNavigation);
    childWindow.webContents.on('will-redirect', guardNavigation);
  });
  mainWindow.on('closed', () => { mainWindow = null; });

  mainWindow.loadFile('index.html');
}

function focusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', focusMainWindow);

  app.whenReady().then(() => {
    if (process.platform === 'darwin' && !app.isPackaged) app.dock.setIcon(appIconPath);
    registerSecureStore();
    authCallbackServer = startAuthCallbackServer();
    createWindow();

    app.on('activate', function () {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
      else focusMainWindow();
    });
  });

  app.on('will-quit', () => {
    if (authCallbackServer?.listening) authCallbackServer.close();
    authCallbackServer = null;
  });
}

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});
