// Preload: the SmartSpectra bridge plus three calls of our own. Bundled into dist/preload.cjs.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
require('@smartspectra/node-sdk/preload');
contextBridge.exposeInMainWorld('dragon', {
  key: () => ipcRenderer.invoke('dragon:key'),
  info: () => ipcRenderer.invoke('dragon:info'),
  save: (data) => ipcRenderer.invoke('dragon:save', data),
});
