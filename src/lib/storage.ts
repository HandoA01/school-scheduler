declare global {
  interface Window {
    electron: {
      readData:       (filename: string) => Promise<any[]>;
      writeData:      (filename: string, data: any[]) => Promise<boolean>;
      savePDF:        () => Promise<{ success: boolean; filePath?: string; canceled?: boolean; error?: string }>;
      previewPDF:     () => Promise<{ success: boolean; error?: string }>;
      saveAttachment: (sourcePath: string) => Promise<{ name: string; storedPath: string } | null>;
      openAttachment: (storedPath: string) => Promise<void>;
      readAttachmentBytes: (storedPath: string) => Promise<Uint8Array | null>;
      zoomSet:        (factor: number) => Promise<number | null>;
      zoomGet:        () => Promise<number>;
      getAutoLaunch:  () => Promise<boolean>;
      setAutoLaunch:  (enabled: boolean) => Promise<boolean>;
      selectFolder:   (title?: string) => Promise<string | null>;
      selectFile?:    (title?: string) => Promise<string | null>; // 이 기능이 없던 버전의 preload에서는 없음
      backupData:     (destDir: string) => Promise<{ success: boolean; path?: string; error?: string }>;
      restoreData:    (sourceDir: string) => Promise<{ success: boolean; safetyPath?: string; error?: string }>;
      relaunch:       () => Promise<void>;
      openFolder:     (folderPath: string) => Promise<void>;
      fetchText:      (url: string) => Promise<{ url: string; text: string }>;
      openExternal:   (url: string) => Promise<void>;
      openPath:       (p: string) => Promise<string>;
      pathOf?:        (file: File) => string;
    };
  }
}

export async function readData<T>(filename: string): Promise<T[]> {
  if (!window.electron) {
    console.warn('window.electron이 없습니다. preload.js를 확인하세요.');
    return [];
  }
  return window.electron.readData(filename);
}

export async function writeData<T>(filename: string, data: T[]): Promise<void> {
  if (!window.electron) {
    console.warn('window.electron이 없습니다. preload.js를 확인하세요.');
    return;
  }
  await window.electron.writeData(filename, data);
}

// 고른 파일의 컴퓨터 경로 (Electron 32부터 File.path가 없어져 preload의 webUtils로 얻는다)
export function filePathOf(file: File): string {
  return window.electron?.pathOf?.(file) ?? (file as File & { path?: string }).path ?? '';
}

export async function saveAttachment(sourcePath: string): Promise<{ name: string; storedPath: string } | null> {
  if (!window.electron) {
    console.warn('window.electron이 없습니다. preload.js를 확인하세요.');
    return null;
  }
  return window.electron.saveAttachment(sourcePath);
}

export async function openAttachment(storedPath: string): Promise<void> {
  if (!window.electron) {
    console.warn('window.electron이 없습니다. preload.js를 확인하세요.');
    return;
  }
  await window.electron.openAttachment(storedPath);
}

export async function readAttachmentBytes(storedPath: string): Promise<Uint8Array | null> {
  if (!window.electron) {
    console.warn('window.electron이 없습니다. preload.js를 확인하세요.');
    return null;
  }
  return window.electron.readAttachmentBytes(storedPath);
}

export async function zoomSet(factor: number): Promise<number | null> {
  if (!window.electron) return null;
  return window.electron.zoomSet(factor);
}

export async function zoomGet(): Promise<number> {
  if (!window.electron) return 1;
  return window.electron.zoomGet();
}

export async function getAutoLaunch(): Promise<boolean> {
  if (!window.electron) return false;
  return window.electron.getAutoLaunch();
}

export async function setAutoLaunch(enabled: boolean): Promise<boolean> {
  if (!window.electron) return false;
  return window.electron.setAutoLaunch(enabled);
}

export async function selectFile(title?: string): Promise<string | null> {
  return (await window.electron?.selectFile?.(title)) ?? null;
}

export async function selectFolder(title?: string): Promise<string | null> {
  if (!window.electron) return null;
  return window.electron.selectFolder(title);
}

export async function backupData(destDir: string): Promise<{ success: boolean; path?: string; error?: string }> {
  if (!window.electron) return { success: false, error: 'electron 환경이 아닙니다.' };
  return window.electron.backupData(destDir);
}

export async function restoreData(sourceDir: string): Promise<{ success: boolean; safetyPath?: string; error?: string }> {
  if (!window.electron) return { success: false, error: 'electron 환경이 아닙니다.' };
  return window.electron.restoreData(sourceDir);
}

export async function relaunchApp(): Promise<void> {
  await window.electron?.relaunch();
}

export async function openFolder(folderPath: string): Promise<void> {
  if (!window.electron) return;
  await window.electron.openFolder(folderPath);
}
export async function fetchText(url: string): Promise<{ url: string; text: string }> {
  if (!window.electron) throw new Error('electron 환경이 아닙니다.');
  return window.electron.fetchText(url);
}

// 파일·폴더 열기 (자료 바로가기). 못 열면 이유 글자, 열면 ''
export async function openPath(p: string): Promise<string> {
  if (!window.electron?.openPath) return '앱에서만 열 수 있어요.';
  return window.electron.openPath(p);
}
export async function openExternal(url: string): Promise<void> {
  if (!window.electron) { window.open(url, '_blank'); return; }
  await window.electron.openExternal(url);
}
