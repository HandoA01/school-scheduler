import { ext, extractFile, type Extracted, type Progress } from './calendarImport';
import { parseRows, type ParsedEvent } from './calendarParse';

// (calendarImport.ts와 따로 둔 이유: 이 파일이 worker를 띄우는데, worker가 calendarImport.ts를 쓰므로
//  한 파일에 두면 빌드할 때 worker가 자기 자신을 다시 담으려다 멈춘다)
// 파일을 읽고 일정까지 뽑는다. cancel()을 부르면 바로 멈추고 '취소'로 끝난다.
// 한글·엑셀은 따로 스레드(calendarImport.worker)에서 읽어 화면이 멈추지 않고, 취소하면 그 스레드를 끝낸다.
// ponytail: PDF·사진은 pdf.js·tesseract가 이미 따로 스레드에서 돌아 화면은 안 멈춘다. 취소하면 결과만 버린다(인식은 끝까지 돎)
export class ImportCancelled extends Error {}
export interface Imported extends Extracted { events: ParsedEvent[] }
const WORKER_TYPES = ['xlsx', 'xls', 'csv', 'hwp', 'hwpx'];

export function importFile(file: File, year: number, onProgress: Progress): { promise: Promise<Imported>; cancel: () => void } {
  let worker: Worker | null = null;
  let stop: (() => void) | null = null;
  const promise = new Promise<Imported>((resolve, reject) => {
    let done = false;
    const finish = (fn: () => void) => { if (!done) { done = true; worker?.terminate(); fn(); } };
    stop = () => finish(() => reject(new ImportCancelled('취소했어요.')));
    (async () => {
      const e = ext(file.name);
      if (WORKER_TYPES.includes(e)) {
        const buf = new Uint8Array(await file.arrayBuffer());
        if (done) return;
        worker = new Worker(new URL('./calendarImport.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = m => finish(() => (m.data.ok
          ? resolve({ rows: m.data.rows, sep: ' | ', previews: [], ocr: false, grid: true, events: m.data.events })
          : reject(new Error(m.data.error))));
        worker.onerror = () => finish(() => reject(new Error('파일을 읽지 못했어요.')));
        worker.postMessage({ ext: e, buf, year }, [buf.buffer]);
        return;
      }
      const ex = await extractFile(file, onProgress);
      finish(() => resolve({ ...ex, events: parseRows(ex.rows, year, ex.sep, ex.grid) }));
    })().catch(err => finish(() => reject(err)));
  });
  return { promise, cancel: () => stop?.() };
}
