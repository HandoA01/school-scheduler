declare global {
  interface Window {
    electron: {
      readData:  (filename: string) => Promise<any[]>;
      writeData: (filename: string, data: any[]) => Promise<boolean>;
      savePDF:   () => Promise<{ success: boolean; filePath?: string; canceled?: boolean; error?: string }>;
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