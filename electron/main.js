const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

// 데이터 저장 경로 - 앱 데이터 폴더로 변경 (테스트용)
const dataDir = path.join(app.getPath('desktop'), 'boksil-data');

/*
// 데이터 저장 경로
const userDataPath = app.getPath('userData');
const dataDir = path.join(userDataPath, 'appData');
*/

// 폴더 없으면 생성
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}


function getFilePath(filename) {
  return path.join(dataDir, filename);
}

function readJSON(filename) {
  const filePath = getFilePath(filename);
  if (!fs.existsSync(filePath)) return [];
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return [];
  }
}

function writeJSON(filename, data) {
  fs.writeFileSync(getFilePath(filename), JSON.stringify(data, null, 2), 'utf-8');
}

// IPC 핸들러 등록
function registerIPC() {
  // 읽기
  ipcMain.handle('read-data', (_, filename) => {
    return readJSON(filename);
  });

  // 쓰기
  ipcMain.handle('write-data', (_, filename, data) => {
    writeJSON(filename, data);
    return true;
  });
}

function createWindow() {
  const win = new BrowserWindow({
    title: 'boksil v4',
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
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

app.whenReady().then(() => {
  registerIPC();
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});