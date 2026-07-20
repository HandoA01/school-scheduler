declare global {
  interface Window {
    electron: {
      readData:       (filename: string) => Promise<any[]>;
      writeData:      (filename: string, data: any[]) => Promise<boolean>;
      savePDF:        () => Promise<{ success: boolean; filePath?: string; canceled?: boolean; error?: string }>;
      saveAttachment: (sourcePath: string) => Promise<{ name: string; storedPath: string } | null>;
      openAttachment: (storedPath: string) => Promise<void>;
      readAttachmentBytes: (storedPath: string) => Promise<Uint8Array | null>;
      zoomSet:        (factor: number) => Promise<number | null>;
      zoomGet:        () => Promise<number>;
      getAutoLaunch:  () => Promise<boolean>;
      setAutoLaunch:  (enabled: boolean) => Promise<boolean>;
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