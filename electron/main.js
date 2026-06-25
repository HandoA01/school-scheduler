const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs   = require('fs');

const isDev = !app.isPackaged;

const dataDir = path.join(app.getPath('desktop'), 'boksil-data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

// 필요한 파일 없으면 빈 배열로 자동 생성
['students.json', 'counseling.json', 'schedules.json'].forEach(filename => {
  const filePath = path.join(dataDir, filename);
  if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, '[]', 'utf-8');
});

function getFilePath(filename) { return path.join(dataDir, filename); }

function readJSON(filename) {
  const filePath = getFilePath(filename);
  if (!fs.existsSync(filePath)) return [];
  try { return JSON.parse(fs.readFileSync(filePath, 'utf-8')); }
  catch { return []; }
}

function writeJSON(filename, data) {
  fs.writeFileSync(getFilePath(filename), JSON.stringify(data, null, 2), 'utf-8');
}

function registerIPC() {
  ipcMain.handle('read-data', (_, filename) => readJSON(filename));
  ipcMain.handle('write-data', (_, filename, data) => { writeJSON(filename, data); return true; });

  // PDF 저장
  ipcMain.handle('save-pdf', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return { success: false, error: 'window not found' };

    const { filePath, canceled } = await dialog.showSaveDialog(win, {
      title: 'PDF로 저장',
      defaultPath: path.join(app.getPath('documents'), '실적보고서.pdf'),
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    });

    if (canceled || !filePath) return { success: false, canceled: true };

    try {
      const pdfData = await win.webContents.printToPDF({
        landscape: true,
        printBackground: true,
        pageSize: 'A4',
        margins: { marginType: 'custom', top: 0.5, bottom: 0.5, left: 0.5, right: 0.5 },
      });
      fs.writeFileSync(filePath, pdfData);
      return { success: true, filePath };
    } catch (err) {
      return { success: false, error: String(err) };
    }
  });
}

function createWindow() {
  const win = new BrowserWindow({
    title: 'boksil v4',
    width: 1280, height: 800,
    minWidth: 900, minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    titleBarStyle: 'hiddenInset',
    frame: true,
    show: false,
  });

  if (isDev) {
    win.loadURL('http://localhost:5173');
    win.webContents.openDevTools();
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  win.once('ready-to-show', () => win.show());
}

app.whenReady().then(() => { registerIPC(); createWindow(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });