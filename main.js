const { app, BrowserWindow, ipcMain, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { createAuthCallbackHandler } = require('./auth-callback-server');

let mainWindow = null;
let authCallbackServer = null;

function secureStorePath() {
  return path.join(app.getPath('userData'), 'secure-store.json');
}

function readSecureStore() {
  try { return JSON.parse(fs.readFileSync(secureStorePath(), 'utf8')); }
  catch (_) { return {}; }
}

function registerSecureStore() {
  ipcMain.handle('secure-store:get', (_event, key) => {
    const encrypted = readSecureStore()[key];
    if (!encrypted || !safeStorage.isEncryptionAvailable()) return null;
    try { return safeStorage.decryptString(Buffer.from(encrypted, 'base64')); }
    catch (_) { return null; }
  });
  ipcMain.handle('secure-store:set', (_event, key, value) => {
    if (!safeStorage.isEncryptionAvailable()) return false;
    const store = readSecureStore();
    store[key] = safeStorage.encryptString(String(value)).toString('base64');
    fs.writeFileSync(secureStorePath(), JSON.stringify(store), { mode: 0o600 });
    return true;
  });
  ipcMain.handle('secure-store:remove', (_event, key) => {
    const store = readSecureStore();
    delete store[key];
    fs.writeFileSync(secureStorePath(), JSON.stringify(store), { mode: 0o600 });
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
      win.setSize(560, 150, true);
    } else {
      win.setAlwaysOnTop(false);
      win.setResizable(true);
      win.setMinimumSize(900, 600);
      const bounds = normalBounds.get(win.id);
      if (bounds) win.setBounds(bounds, true);
      else win.setSize(1280, 800, true);
    }
    return true;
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
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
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
