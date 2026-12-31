const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('electron', {
  readData:       (filename)       => ipcRenderer.invoke('read-data', filename),
  writeData:      (filename, data) => ipcRenderer.invoke('write-data', filename, data),
  savePDF:        (fileName)       => ipcRenderer.invoke('save-pdf', fileName),
  previewPDF:     ()               => ipcRenderer.invoke('preview-pdf'),
  saveAttachment: (sourcePath)     => ipcRenderer.invoke('save-attachment', sourcePath),
  openAttachment: (storedPath)     => ipcRenderer.invoke('open-attachment', storedPath),
  readAttachmentBytes: (storedPath) => ipcRenderer.invoke('read-attachment-bytes', storedPath),
  zoomSet:        (factor)         => ipcRenderer.invoke('zoom-set', factor),
  zoomGet:        ()               => ipcRenderer.invoke('zoom-get'),
  getAutoLaunch:  ()               => ipcRenderer.invoke('get-auto-launch'),
  setAutoLaunch:  (enabled)        => ipcRenderer.invoke('set-auto-launch', enabled),
  selectFolder:   (title)          => ipcRenderer.invoke('select-folder', title),
  selectFile:     (title)          => ipcRenderer.invoke('select-file', title),
  backupData:     (destDir)        => ipcRenderer.invoke('backup-data', destDir),
  restoreData:    (sourceDir)      => ipcRenderer.invoke('restore-data', sourceDir),
  relaunch:       ()               => ipcRenderer.invoke('relaunch'),
  openFolder:     (folderPath)     => ipcRenderer.invoke('open-folder', folderPath),
  fetchText:      (url)            => ipcRenderer.invoke('fetch-text', url),
  openExternal:   (url)            => ipcRenderer.invoke('open-external', url),
  openPath:       (p)              => ipcRenderer.invoke('open-path', p),
  // 고른 파일의 컴퓨터 경로 (Electron 32부터 File.path가 없어졌다)
  pathOf:         (file)           => webUtils.getPathForFile(file),
});