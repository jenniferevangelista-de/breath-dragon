// Electron main process for Dragão do Fôlego.
//  - hosts the SmartSpectra SDK through the package's IPC binding (the game itself keeps no frames)
//  - hands the API key from the PRESAGE_API_KEY environment variable to our own page only, in memory
//  - grants the camera (video only, never the microphone) to our own page only
//  - no key: touch/keyboard play only, no camera, no SDK
'use strict';
const path = require('node:path');
const { app, BrowserWindow, ipcMain, session } = require('electron');

let REPLAY = process.argv.includes('--replay') || !process.env.PRESAGE_API_KEY;
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const RECORD = arg('--record');   // a video file to read through the SDK (CI)
const OUT = arg('--out') || 'sessions/recorded.json';
const PAGE = path.join(__dirname, 'renderer', 'index.html');
const ownPage = (url) => typeof url === 'string' && url.startsWith('file://') && decodeURIComponent(url).replace(/\\/g, '/').includes('/app/renderer/');

function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 900, minHeight: 600, backgroundColor: '#120f2e', title: 'Dragão do Fôlego',
    webPreferences: { preload: path.join(__dirname, '..', 'dist', 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  if (!REPLAY) {
    try { require('@smartspectra/node-sdk/main').bindSmartSpectraIpc(win); }
    catch (e) { REPLAY = true; console.error('The SDK could not load, so the game runs in touch mode:', e.message); }
  }
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.setMenuBarVisibility(false);
  win.loadFile(PAGE);
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => {
    const types = (details && details.mediaTypes) || [];
    callback(!REPLAY && permission === 'media' && types.length === 1 && types[0] === 'video' && ownPage(details && details.requestingUrl));
  });
  ipcMain.handle('dragon:key', (e) => (!REPLAY && ownPage(e.senderFrame && e.senderFrame.url) ? process.env.PRESAGE_API_KEY : null));
  ipcMain.handle('dragon:info', () => ({
    replay: REPLAY, hasKey: !REPLAY,
    record: RECORD && !REPLAY ? 'file://' + path.resolve(RECORD).replace(/\\/g, '/') : null,
  }));
  // Record mode only: write the numbers (never frames) to --out and quit.
  ipcMain.handle('dragon:save', (e, data) => {
    if (!RECORD || !ownPage(e.senderFrame && e.senderFrame.url)) return false;
    const fs = require('node:fs');
    fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
    fs.writeFileSync(path.resolve(OUT), JSON.stringify(data));
    console.log('saved', OUT, data.error || `${(data.frames || []).length} frames`);
    setTimeout(() => app.exit(data.error ? 1 : 0), 200);
    return true;
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => app.quit());
