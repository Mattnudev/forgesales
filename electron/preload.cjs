/**
 * Puente mínimo entre la ventana (sin Node) y el proceso principal.
 * Solo expone leer/escribir la bóveda cifrada y exportar/importar respaldos.
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('forgesale', {
  boveda: {
    leer: () => ipcRenderer.invoke('boveda:leer'),
    escribir: texto => ipcRenderer.invoke('boveda:escribir', texto),
  },
  respaldo: {
    exportar: (texto, nombreSugerido) => ipcRenderer.invoke('respaldo:exportar', texto, nombreSugerido),
    importar: () => ipcRenderer.invoke('respaldo:importar'),
  },
});
