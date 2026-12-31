const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs   = require('fs');
const os   = require('os');
const { restoreDir, copyDir } = require('./restore');

const isDev = !app.isPackaged;

// macOS dev 모드는 Documents 쓰기 권한이 없어 userData 경로를 사용
const dataDir = (isDev && process.platform === 'darwin')
  ? path.join(app.getPath('userData'), 'boksil-data')
  : path.join(os.homedir(), 'Documents', 'boksil-data');
const oldDataDir = path.join(os.homedir(), 'Desktop', 'boksil-data');
// 바탕화면(oldDataDir)에 있던 기존 사용자 데이터를 문서 폴더로 한 번만 이동
if (!(isDev && process.platform === 'darwin') && !fs.existsSync(dataDir) && fs.existsSync(oldDataDir)) fs.renameSync(oldDataDir, dataDir);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
// PC 시작 시 실행은 기본으로 켠다: 표시 파일이 없으면(새로 설치·이번 업데이트 전부터 쓰던 PC) 한 번만 켜고 표시를 남긴다. 그 뒤로 끈 건 그대로 둔다
const autoLaunchMark = path.join(dataDir, '.auto-launch-default');

const attachmentsDir = path.join(dataDir, 'attachments');
if (!fs.existsSync(attachmentsDir)) fs.mkdirSync(attachmentsDir, { recursive: true });

// 필요한 파일 없으면 빈 배열로 자동 생성
['students.json', 'counseling.json', 'schedules.json', 'caseconference.json', 'processlog.json', 'monitoring.json'].forEach(filename => {
  const filePath = path.join(dataDir, filename);
  if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, '[]', 'utf-8');
});

// 화면에서 오는 파일 이름·경로는 자료 폴더 안만 허용한다 (../ 로 다른 파일을 읽고 쓰거나 프로그램을 실행하지 못하게, OWASP A01)
function getFilePath(filename) {
  if (!/^[A-Za-z0-9_-]+\.json$/.test(String(filename))) throw new Error(`잘못된 파일 이름: ${filename}`);
  return path.join(dataDir, filename);
}
function attachmentPath(storedPath) {
  const p = path.resolve(dataDir, String(storedPath));
  return p.startsWith(attachmentsDir + path.sep) ? p : null;
}

const fsp = fs.promises;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 지난번 실행이 쓰기 도중 종료돼 남은 임시파일 청소
try {
  for (const f of fs.readdirSync(dataDir)) {
    if (f.includes('.tmp-')) { try { fs.unlinkSync(path.join(dataDir, f)); } catch {} }
  }
} catch {}

// 읽기: 파일이 다른 프로세스(OneDrive 동기화·백신)에 잠겼거나 쓰기 도중이라
// JSON 파싱이 실패하면 잠깐 뒤 다시 시도한다. 여기서 조용히 []를 돌려주면
// 화면이 "학생 없음" 상태가 되고, 그 상태로 저장하면 실제 데이터가 날아갈 수 있어
// 끝까지 실패하면 에러를 던진다.
async function readJSON(filename) {
  const filePath = getFilePath(filename);
  if (!fs.existsSync(filePath)) return [];
  let lastErr;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      return JSON.parse(await fsp.readFile(filePath, 'utf-8'));
    } catch (err) {
      lastErr = err;
      await sleep(50 * (attempt + 1));
    }
  }
  throw lastErr;
}

// 쓰기: 임시파일에 먼저 쓰고 rename 으로 교체한다(원자적). 읽는 쪽이 반쯤 쓰인
// 파일을 보는 일이 없어진다. 파일이 잠겨 있으면(EBUSY/EPERM/EACCES) 잠깐 뒤 재시도.
async function writeJSONAtomic(filename, data) {
  const filePath = getFilePath(filename);
  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const json = JSON.stringify(data, null, 2);
  let lastErr;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      await fsp.writeFile(tmpPath, json, 'utf-8');
      await fsp.rename(tmpPath, filePath);
      return true;
    } catch (err) {
      lastErr = err;
      try { await fsp.unlink(tmpPath); } catch {}
      await sleep(80 * (attempt + 1));
    }
  }
  throw lastErr;
}

// 같은 파일에 대한 쓰기를 직렬화한다. 여러 화면이 동시에 저장을 눌러도
// 쓰기가 겹쳐서 파일이 깨지거나 한쪽 저장이 사라지지 않게 한다.
const writeChains = new Map();
let restored = false; // 복원한 뒤 다시 시작하기 전까지는 저장을 막는다 (restore-data 참고)
function writeJSON(filename, data) {
  if (restored) return Promise.reject(new Error('복원한 뒤에는 복실이를 다시 시작해야 저장할 수 있어요.'));
  const prev = writeChains.get(filename) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(() => writeJSONAtomic(filename, data));
  writeChains.set(filename, next.catch(() => {}));
  return next;
}

function registerIPC() {
  ipcMain.handle('read-data', (_, filename) => readJSON(filename));
  ipcMain.handle('write-data', (_, filename, data) => writeJSON(filename, data));

  // 첨부파일 저장 (원본 파일을 attachments 폴더로 복사)
  ipcMain.handle('save-attachment', async (_, sourcePath) => {
    if (restored || !sourcePath || !fs.existsSync(sourcePath)) return null;
    const originalName = path.basename(sourcePath);
    const storedName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${originalName}`;
    fs.copyFileSync(sourcePath, path.join(attachmentsDir, storedName));
    return { name: originalName, storedPath: path.join('attachments', storedName) };
  });

  // 첨부파일 열기
  ipcMain.handle('open-attachment', (_, storedPath) => {
    const p = storedPath && attachmentPath(storedPath);
    if (p) shell.openPath(p);
  });

  // 첨부파일 내용 읽기 (미리보기용)
  ipcMain.handle('read-attachment-bytes', (_, storedPath) => {
    const filePath = storedPath && attachmentPath(storedPath);
    if (!filePath || !fs.existsSync(filePath)) return null;
    return fs.readFileSync(filePath);
  });

  // 화면 확대/축소 (Chromium 네이티브 줌 — 레이아웃까지 다시 계산되어 화면을 꽉 채움)
  ipcMain.handle('zoom-set', (event, factor) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return null;
    const clamped = Math.min(2, Math.max(0.7, factor));
    win.webContents.setZoomFactor(clamped);
    return clamped;
  });
  ipcMain.handle('zoom-get', event => {
    const win = BrowserWindow.fromWebContents(event.sender);
    return win ? win.webContents.getZoomFactor() : 1;
  });

  // PC 부팅 시 자동 실행 설정
  ipcMain.handle('get-auto-launch', () => {
    return app.getLoginItemSettings().openAtLogin;
  });
  ipcMain.handle('set-auto-launch', (_, enabled) => {
    app.setLoginItemSettings({ openAtLogin: enabled });
    return app.getLoginItemSettings().openAtLogin;
  });

  // 백업/복원용 폴더 선택
  // 자료 바로가기에 둘 파일 고르기. <input type=file>로 고르면 경로를 못 받는 경우가 있어 창에서 바로 경로를 받는다
  ipcMain.handle('select-file', async (event, title) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const { filePaths, canceled } = await dialog.showOpenDialog(win, { title: title || '파일 선택', properties: ['openFile'] });
    if (canceled || filePaths.length === 0) return null;
    return filePaths[0];
  });

  ipcMain.handle('select-folder', async (event, title) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const { filePaths, canceled } = await dialog.showOpenDialog(win, {
      title: title || '폴더 선택',
      properties: ['openDirectory'],
    });
    if (canceled || filePaths.length === 0) return null;
    return filePaths[0];
  });

  // 데이터 폴더 전체를 선택한 위치로 백업
  ipcMain.handle('backup-data', async (_, destDir) => {
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      const target = path.join(destDir, `boksil-data-백업-${stamp}`);
      copyDir(dataDir, target);
      return { success: true, path: target };
    } catch (err) {
      return { success: false, error: String(err) };
    }
  });

  // 백업 폴더의 데이터로 지금 데이터 폴더를 바꾼다.
  // 1) 쓰는 중인 저장을 기다리고 2) 지금 데이터를 문서 폴더에 따로 복사해 두고(잘못 골라도 되돌릴 수 있게)
  // 3) 백업에 없는 파일은 지워 백업 상태 그대로 만든다(합치면 예전·지금 기록이 섞인다)
  // 4) 다시 시작할 때까지 저장을 막는다(화면에 남은 예전 내용이 복원한 파일을 덮어쓰지 않게)
  ipcMain.handle('restore-data', async (_, sourceDir) => {
    let safety = '';
    try {
      if (!fs.existsSync(sourceDir)) return { success: false, error: '선택한 폴더를 찾을 수 없습니다.' };
      const src = path.resolve(sourceDir);
      if (src === dataDir || src.startsWith(dataDir + path.sep)) return { success: false, error: '지금 쓰고 있는 데이터 폴더는 고를 수 없어요. 백업해 둔 폴더를 골라 주세요.' };
      const looksValid = ['students.json', 'counseling.json', 'schedules.json', 'officeActivities.json', 'officeSettings.json'].some(f => fs.existsSync(path.join(src, f)));
      if (!looksValid) return { success: false, error: '올바른 백업 폴더가 아닙니다. (students.json 등의 파일을 찾을 수 없어요)' };
      restored = true; // 기다리는 동안 새 저장이 끼어들지 않게 지금부터 막는다
      await Promise.all(writeChains.values());
      restoreDir(src, dataDir, p => { safety = p; });
      return { success: true, safetyPath: safety };
    } catch (err) {
      // 바꾸는 도중 실패하면(파일 잠김 등) 반쯤 바뀐 상태일 수 있다. 미리 복사해 둔 곳을 알려 그 폴더로 다시 복원하게 한다
      if (safety && fs.existsSync(safety)) {
        return { success: false, safetyPath: safety, error: `${String(err)}\n복원 전 데이터는 ${safety} 에 그대로 있어요. 복실이를 다시 켠 뒤 그 폴더로 복원하면 돌아가요.` };
      }
      restored = false; // 복사해 두기 전에 실패했으면 아무것도 안 바뀌었으니 계속 쓸 수 있다
      return { success: false, error: String(err) };
    }
  });
  ipcMain.handle('relaunch', () => { app.relaunch(); app.exit(0); });

  // 학교 홈페이지/가정통신문 RSS 읽기 (렌더러에서 직접 받으면 CORS에 막혀 메인 프로세스에서 받는다)
  ipcMain.handle('fetch-text', async (_, url) => {
    if (!/^https?:\/\//i.test(String(url))) throw new Error('http(s) 주소만 열 수 있습니다.');
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { url: res.url, text: await res.text() };
  });

  // 가정통신문 글을 기본 브라우저로 열기
  ipcMain.handle('open-external', (_, url) => {
    if (/^https?:\/\//i.test(String(url))) shell.openExternal(url);
  });

  // 자료 바로가기: 내가 넣어 둔 파일·폴더 열기. 실행 파일은 막는다(눌러서 프로그램이 실행되지 않게)
  ipcMain.handle('open-path', (_, p) => {
    const s = String(p || '');
    if (/\.(exe|bat|cmd|com|msi|ps1|vbs|vbe|js|jse|wsf|wsh|scr|lnk|hta|cpl|reg|jar|pif|appref-ms)$/i.test(s)) return '실행 파일은 바로가기로 열 수 없어요.';
    if (!fs.existsSync(s)) return '파일이나 폴더를 찾을 수 없어요. 옮겨졌거나 이름이 바뀌었는지 확인해 주세요.';
    return shell.openPath(s);
  });

  // 탐색기에서 폴더 열기
  // 폴더만 연다 (파일 경로를 주면 그 프로그램이 실행되므로)
  ipcMain.handle('open-folder', (_, folderPath) => {
    try { if (fs.statSync(String(folderPath)).isDirectory()) return shell.openPath(String(folderPath)); } catch {}
    return '폴더를 찾을 수 없어요.';
  });

  // 보고서 화면을 PDF로 만든다 (저장과 미리보기가 같은 결과가 나오도록 한 곳에서)
  const makePdf = win => win.webContents.printToPDF({
    landscape: true,
    preferCSSPageSize: true, // 월 실적표처럼 @page로 용지(A4 세로)를 정한 화면은 그 크기를 따른다
    printBackground: true,
    pageSize: 'A4',
    margins: { marginType: 'custom', top: 0.5, bottom: 0.5, left: 0.5, right: 0.5 },
  });

  // PDF 미리보기: 임시 파일로 만들어 새 창(내장 PDF 뷰어)에 띄운다. 뷰어의 다운로드/인쇄 버튼도 쓸 수 있다
  ipcMain.handle('preview-pdf', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return { success: false, error: 'window not found' };
    try {
      const file = path.join(os.tmpdir(), `boksil-preview-${Date.now()}.pdf`);
      fs.writeFileSync(file, await makePdf(win));
      const preview = new BrowserWindow({ parent: win, width: 900, height: 1000, title: 'PDF 미리보기', webPreferences: { plugins: true } });
      preview.setMenuBarVisibility(false);
      preview.on('closed', () => fs.rm(file, { force: true }, () => {}));
      await preview.loadFile(file);
      return { success: true };
    } catch (err) {
      return { success: false, error: String(err) };
    }
  });

  // PDF 저장
  ipcMain.handle('save-pdf', async (event, fileName) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return { success: false, error: 'window not found' };

    const { filePath, canceled } = await dialog.showSaveDialog(win, {
      title: 'PDF로 저장',
      defaultPath: path.join(app.getPath('documents'), `${path.basename(String(fileName || '실적보고서'))}.pdf`),
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    });

    if (canceled || !filePath) return { success: false, canceled: true };

    try {
      fs.writeFileSync(filePath, await makePdf(win));
      return { success: true, filePath };
    } catch (err) {
      return { success: false, error: String(err) };
    }
  });
}

function createWindow() {
  const win = new BrowserWindow({
    title: 'boksil v4',
    width: 1920, height: 1080,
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
    win.loadURL('http://localhost:5174'); // vite.config.ts의 server.port와 같아야 함
    win.webContents.openDevTools();
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // 배율은 설정 화면에서만 바꾸도록 Ctrl(+Cmd) + '+'/'-'/'0' 확대/축소 단축키와 핀치 줌 차단
  win.webContents.on('before-input-event', (event, input) => {
    if ((input.control || input.meta) && ['+', '=', '-', '_', '0'].includes(input.key)) event.preventDefault();
  });
  win.webContents.setVisualZoomLevelLimits(1, 1);

  // 앱 창은 복실이 화면만 띄운다. 링크를 눌러도 다른 사이트로 넘어가지 않고(넘어간 사이트가 자료 파일 통로를 쓰지 못하게) 새 창도 열지 않는다.
  // http(s) 링크는 기본 브라우저로 연다 (OWASP A05)
  // 배포판은 dist/index.html 하나만 (file:// 전체를 허용하면 창에 끌어다 놓은 파일로 넘어간다)
  const appUrl = isDev ? 'http://localhost:5174/' : require('url').pathToFileURL(path.join(__dirname, '../dist/index.html')).href;
  win.webContents.on('will-navigate', (event, url) => {
    if (url.split('#')[0] !== appUrl) event.preventDefault();
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.once('ready-to-show', () => win.show());
}

// 켤 때 GitHub Releases에서 새 버전을 확인해 뒤에서 내려받는다. 다 받으면 지금 다시 시작할지 묻고,
// '나중에'를 고르면 앱을 끌 때 설치된다(autoInstallOnAppQuit 기본값). 인터넷이 없거나 실패해도 앱은 그대로 쓴다.
function checkForUpdates() {
  const { autoUpdater } = require('electron-updater');
  autoUpdater.on('update-downloaded', async (info) => {
    const win = BrowserWindow.getAllWindows()[0];
    const { response } = await dialog.showMessageBox(win, {
      type: 'info', buttons: ['지금 다시 시작', '나중에'], defaultId: 0, cancelId: 1,
      title: '복실이 업데이트', message: `새 버전(${info.version})이 준비됐어요.`,
      detail: '지금 다시 시작하면 바로 새 버전으로 바뀌어요. 나중에를 누르면 복실이를 끌 때 바뀌어요.',
    });
    if (response === 0) autoUpdater.quitAndInstall(true, true);
  });
  autoUpdater.on('error', (err) => console.error('[update]', err?.message ?? err));
  autoUpdater.checkForUpdates().catch(() => { /* 오프라인 등: 다음 실행 때 다시 확인 */ });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
  app.whenReady().then(() => { if (!isDev && !fs.existsSync(autoLaunchMark)) { app.setLoginItemSettings({ openAtLogin: true }); try { fs.writeFileSync(autoLaunchMark, ''); } catch { /* 다음 실행에 다시 켬 */ } } registerIPC(); createWindow(); if (!isDev) checkForUpdates(); });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
}