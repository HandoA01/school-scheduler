// 한글·엑셀 학사일정 읽기를 화면과 다른 스레드에서 한다.
// 큰 파일을 읽는 동안에도 화면이 멈추지 않고, '취소'를 누르면 이 작업을 바로 끝낼 수 있다 (worker.terminate)
import { excelRows, hwpRows, hwpxRows } from './calendarImport';
import { parseRows } from './calendarParse';

self.onmessage = async (e: MessageEvent<{ ext: string; buf: Uint8Array; year: number }>) => {
  const { ext, buf, year } = e.data;
  try {
    const rows = ext === 'hwp' ? await hwpRows(buf) : ext === 'hwpx' ? await hwpxRows(buf) : await excelRows(buf);
    self.postMessage({ ok: true, rows, events: parseRows(rows, year, ' | ', true) });
  } catch (err) {
    self.postMessage({ ok: false, error: err instanceof Error ? err.message : '파일을 읽지 못했어요.' });
  }
};
