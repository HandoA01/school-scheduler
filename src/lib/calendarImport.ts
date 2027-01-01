// 학사일정 파일을 "줄(셀 목록)"로 읽는다. 형식별로 읽는 방법만 다르고, 일정 뽑기는 calendarParse가 한다.
// 모두 PC 안에서 처리한다(무료). 사진·스캔 PDF는 tesseract.js로 글자를 읽는데, 처음 한 번 인식 자료를 내려받는다.
// xlsx는 앱의 다른 곳(학생 엑셀 가져오기)에서도 쓰는 거라 바로 불러온다. 나중에 불러오기(import())로 두면
// 화면과 worker가 같은 조각을 나눠 갖게 돼 빌드가 깨진다(vite 4)
import * as XLSX from 'xlsx';
import type { Cell, Row } from './calendarParse';

export interface Extracted {
  rows: Row[];
  sep: string;          // 셀을 이을 때 쓸 구분자 (OCR은 단어 단위라 ' ')
  previews: string[];   // 원본 미리보기 이미지 (사진, PDF 페이지)
  ocr: boolean;
  grid: boolean;        // true면 셀의 x가 표의 열 번호(×100)라 원본을 표로 다시 그릴 수 있다 (한글, 엑셀, 워드)
}

export type Progress = (msg: string) => void;

export const ext = (name: string) => name.toLowerCase().split('.').pop() ?? '';
const IMAGE = ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'];
export const ACCEPT = '.xlsx,.xls,.csv,.hwp,.hwpx,.docx,.pdf,' + IMAGE.map(e => '.' + e).join(',');

export async function extractFile(file: File, onProgress: Progress): Promise<Extracted> {
  const e = ext(file.name);
  const buf = new Uint8Array(await file.arrayBuffer());
  const plain = (rows: Row[]): Extracted => ({ rows, sep: ' | ', previews: [], ocr: false, grid: true });

  if (['xlsx', 'xls', 'csv'].includes(e)) return plain(await excelRows(buf));
  if (e === 'hwp') return plain(await hwpRows(buf));
  if (e === 'hwpx') return plain(await hwpxRows(buf));
  if (e === 'docx') {
    const mammoth = await import('mammoth');
    const { value } = await mammoth.convertToHtml({ arrayBuffer: buf.buffer });
    return plain(markupRows(value, HTML_TAGS));
  }
  if (e === 'pdf') return pdfRows(buf, onProgress);
  if (IMAGE.includes(e)) {
    const url = URL.createObjectURL(file);
    return { rows: await ocrImage(url, onProgress), sep: ' ', previews: [url], ocr: true, grid: false };
  }
  if (e === 'doc' || e === 'hwt') throw new Error('이 형식은 읽을 수 없어요. 한글이나 워드에서 PDF로 저장해서 올려 주세요.');
  throw new Error('엑셀, 한글, 워드, PDF, 사진 파일만 올릴 수 있어요.');
}

// ─── 엑셀 ─────────────────────────────────────────────────
export async function excelRows(buf: Uint8Array): Promise<Row[]> {
  const wb = XLSX.read(buf, { type: 'array', cellDates: true });
  const rows: Row[] = [];
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    const spans = new Map<string, number>(); // 병합된 칸 너비 (행,열 → 칸 수)
    for (const m of ws['!merges'] ?? []) spans.set(`${m.s.r},${m.s.c}`, m.e.c - m.s.c + 1);
    // 행·열 전체에 서식을 준 파일은 범위가 엑셀 최대(XFD1048576)로 저장돼 있어, 그대로 읽으면 빈 칸 수십억 개를 만들다 멈춘다.
    // 실제로 값이 있는 마지막 칸까지만 읽는다
    const cells = Object.keys(ws).filter(k => k[0] !== '!').map(k => XLSX.utils.decode_cell(k));
    if (!cells.length) continue;
    const r0 = XLSX.utils.decode_range(ws['!ref'] ?? 'A1').s;
    const e = cells.reduce((a, c) => ({ r: Math.max(a.r, c.r), c: Math.max(a.c, c.c) }), { r: 0, c: 0 });
    const range = { s: r0, e };
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '', blankrows: true, range });
    rows.push([]); // 시트마다 따로 읽는다
    aoa.forEach((r, ri) => {
      rows.push(r.map((v, i) => ({
        text: v instanceof Date ? `${v.getFullYear()}.${v.getMonth() + 1}.${v.getDate()}` : String(v ?? ''),
        x: i * 100,
        span: spans.get(`${ri + r0.r},${i + r0.c}`) ?? 1,
      })));
    });
  }
  return rows;
}

// ─── zip/OLE 안의 파일 꺼내기 (SheetJS의 CFB 사용: hwpx는 zip, hwp는 OLE) ──
async function openContainer(buf: Uint8Array) {
  const CFB = (XLSX as any).CFB;
  const cfb = CFB.read(buf, { type: 'array' });
  const entries = (re: RegExp): { path: string; data: Uint8Array }[] => cfb.FullPaths
    .map((p: string, i: number) => ({ path: p, data: cfb.FileIndex[i].content }))
    .filter((f: { path: string; data: unknown }) => re.test(f.path) && f.data)
    .map((f: { path: string; data: ArrayLike<number> }) => ({ path: f.path, data: Uint8Array.from(f.data) }))
    .sort((a: { path: string }, b: { path: string }) => a.path.localeCompare(b.path, undefined, { numeric: true }));
  return { entries, inflate: (d: Uint8Array): Uint8Array => Uint8Array.from(CFB.utils._inflateRaw(d)) };
}

// ─── 한글 hwpx (zip 안의 Contents/section*.xml) ─────────────
export async function hwpxRows(buf: Uint8Array): Promise<Row[]> {
  const { entries } = await openContainer(buf);
  const sections = entries(/Contents\/section\d+\.xml$/);
  if (!sections.length) throw new Error('한글 파일 내용을 찾지 못했어요.');
  return sections.flatMap(s => markupRows(new TextDecoder().decode(s.data), HWPX_TAGS));
}

interface Tags { tbl: string; tr: string; tc: string; p: string; t: string | null }
const HWPX_TAGS: Tags = { tbl: 'hp:tbl', tr: 'hp:tr', tc: 'hp:tc', p: 'hp:p', t: 'hp:t' };
const HTML_TAGS: Tags = { tbl: 'table', tr: 'tr', tc: 't[dh]', p: 'p|h\\d|li', t: null };

const decodeEntities = (s: string) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');

// 표는 행마다 한 줄(칸마다 셀), 표 밖 문단은 한 줄로. 표 안의 표는 바깥 칸 글에 붙인다
export function markupRows(xml: string, tags: Tags): Row[] {
  const re = new RegExp(`<(/?)(${tags.tbl}|${tags.tr}|${tags.tc}|${tags.p}${tags.t ? '|' + tags.t : ''})\\b[^>]*?(/?)>|<[^>]*>|([^<]+)`, 'g');
  const is = (name: string, pattern: string) => new RegExp(`^(?:${pattern})$`).test(name);
  const rows: Row[] = [];
  let depth = 0, inT = 0, para = '', row: Cell[] = [], cell = '';
  let col = 0, span = 1, nextCol = 0;  // 칸의 실제 열 번호와 병합 너비 (hwpx: cellAddr/cellSpan, html: colspan)
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const [whole, close, name, selfClose, text] = m;
    if (text !== undefined) {
      if (tags.t && !inT) continue;
      const t = decodeEntities(text);
      if (depth > 0) cell += t; else para += t;
      continue;
    }
    if (depth === 1 && !name) {
      const addr = whole.match(/cellAddr[^>]*colAddr="(\d+)"/);
      if (addr) col = +addr[1];
      const cs = whole.match(/cellSpan[^>]*colSpan="(\d+)"/);
      if (cs) span = +cs[1];
      continue;
    }
    if (!name || selfClose) continue;
    if (tags.t && is(name, tags.t)) { inT += close ? -1 : 1; continue; }
    if (is(name, tags.tbl)) {
      depth += close ? -1 : 1;
      if ((!close && depth === 1) || (close && depth === 0)) rows.push([]); // 표마다 따로 읽는다
      continue;
    }
    if (depth === 1 && is(name, tags.tr)) { if (close) { rows.push(row); row = []; } nextCol = 0; continue; }
    if (depth === 1 && is(name, tags.tc)) {
      if (!close) { col = nextCol; span = +(whole.match(/colspan="(\d+)"/i)?.[1] ?? 1); continue; }
      row.push({ text: cell.trim(), x: col * 100, span });
      nextCol = col + span; cell = '';
      continue;
    }
    if (is(name, tags.p) && close) {
      if (depth > 0) cell += ' ';
      else { if (para.trim()) rows.push([{ text: para.trim(), x: 0 }]); para = ''; }
    }
  }
  if (para.trim()) rows.push([{ text: para.trim(), x: 0 }]);
  return rows;
}

// ─── 한글 hwp (5.0 바이너리) ───────────────────────────────
// BodyText/Section* 스트림의 레코드에서 문단 글(PARA_TEXT)과 표(TABLE, 셀=LIST_HEADER)만 읽는다.
// 레코드 구조: 한글 문서 파일 형식 5.0 공개 문서, hahnlee/hwp-rs 참고
const TAG_PARA_HEADER = 66, TAG_PARA_TEXT = 67, TAG_LIST_HEADER = 72, TAG_TABLE = 77;

export async function hwpRows(buf: Uint8Array): Promise<Row[]> {
  const { entries, inflate } = await openContainer(buf);
  const header = entries(/FileHeader$/)[0]?.data;
  if (!header) throw new Error('한글 파일이 아니거나 손상된 파일이에요.');
  const flags = header[36];
  if (flags & 2) throw new Error('암호가 걸린 한글 파일은 읽을 수 없어요. 암호를 풀고 다시 올려 주세요.');
  if (flags & 4) throw new Error('배포용 한글 문서는 읽을 수 없어요. 한글에서 PDF로 저장해서 올려 주세요.');
  const sections = entries(/BodyText\/Section\d+$/);
  return sections.flatMap(s => hwpSectionRows(flags & 1 ? inflate(s.data) : s.data));
}

function hwpText(d: Uint8Array): string {
  let s = '';
  for (let i = 0; i + 1 < d.length;) {
    const c = d[i] | (d[i + 1] << 8);
    if (c >= 32) { s += String.fromCharCode(c); i += 2; continue; }
    // 글자 컨트롤(1칸): 0, 줄바꿈 10, 문단끝 13, 24~31. 나머지는 확장/인라인 컨트롤(8칸=16바이트)
    if (c === 0 || c === 10 || c === 13 || c >= 24) { s += c === 10 || c === 13 || c >= 30 ? ' ' : ''; i += 2; }
    else { if (c === 9) s += ' '; i += 16; }
  }
  return s.trim();
}

function hwpSectionRows(d: Uint8Array): Row[] {
  const dv = new DataView(d.buffer, d.byteOffset, d.byteLength);
  const rows: Row[] = [];
  let table: { level: number; sizes: number[]; cells: { row: number; col: number; span: number; text: string }[] } | null = null;

  const flush = () => {
    if (!table) return;
    const byRow = new Map<number, Cell[]>();
    for (const c of table.cells) {
      if (!byRow.has(c.row)) byRow.set(c.row, []);
      byRow.get(c.row)!.push({ text: c.text, x: c.col * 100, span: c.span });
    }
    rows.push([]); // 표마다 따로 읽는다
    [...byRow.keys()].sort((a, b) => a - b).forEach(k => rows.push(byRow.get(k)!.sort((a, b) => a.x - b.x)));
    rows.push([]);
    table = null;
  };

  for (let pos = 0; pos + 4 <= d.length;) {
    const h = dv.getUint32(pos, true);
    const tag = h & 0x3ff, level = (h >>> 10) & 0x3ff;
    let size = h >>> 20;
    pos += 4;
    if (size === 0xfff) { size = dv.getUint32(pos, true); pos += 4; }
    const rec = d.subarray(pos, pos + size);
    pos += size;

    if (tag === TAG_PARA_HEADER && table && level < table.level) flush();
    else if (tag === TAG_TABLE && !table && rec.length >= 18) {
      const rv = new DataView(rec.buffer, rec.byteOffset, rec.byteLength);
      const n = rv.getUint16(4, true);
      const sizes = Array.from({ length: n }, (_, i) => (18 + i * 2 + 2 <= rec.length ? rv.getUint16(18 + i * 2, true) : 0));
      table = { level, sizes, cells: [] };
    } else if (tag === TAG_LIST_HEADER && table && level === table.level) {
      // 셀 레코드: 문단 수(4) 속성(4) 다음에 열 주소, 행 주소, 열 병합 수 (hwp-rs Cell 참고).
      // 짧으면 행마다 셀 수(sizes)로 몇 번째 행·칸인지 센다
      if (rec.length >= 14) {
        const rv = new DataView(rec.buffer, rec.byteOffset, rec.byteLength);
        table.cells.push({ col: rv.getUint16(8, true), row: rv.getUint16(10, true), span: rv.getUint16(12, true) || 1, text: '' });
      } else {
        let idx = table.cells.length, r = 0;
        while (r < table.sizes.length && idx >= table.sizes[r]) idx -= table.sizes[r++];
        table.cells.push({ row: r, col: idx, span: 1, text: '' });
      }
    } else if (tag === TAG_PARA_TEXT) {
      const text = hwpText(rec);
      if (!text) continue;
      const cell = table && level > table.level ? table.cells[table.cells.length - 1] : undefined;
      if (cell) cell.text = cell.text ? `${cell.text} ${text}` : text;
      else if (!table) rows.push([{ text, x: 0 }]);
    }
  }
  flush();
  return rows;
}

// ─── PDF ──────────────────────────────────────────────────
async function pdfRows(buf: Uint8Array, onProgress: Progress): Promise<Extracted> {
  onProgress('PDF 여는 중…');
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.js?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: buf, isEvalSupported: false }) /* 글꼴로 코드를 실행시키는 PDF 막기 (CVE-2024-4367) */.promise;

  const rows: Row[] = [];
  const previews: string[] = [];
  const canvases: HTMLCanvasElement[] = [];
  let chars = 0;
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const items = (content.items as any[]).filter(i => i.str?.trim())
      .map(i => ({ text: i.str, x0: i.transform[4], x1: i.transform[4] + i.width, y: i.transform[5], h: Math.abs(i.transform[3]) || 10 }));
    chars += items.reduce((n, i) => n + i.text.trim().length, 0);
    // 같은 높이(y)의 글 조각을 한 줄로 묶는다
    items.sort((a, b) => b.y - a.y || a.x0 - b.x0);
    const lines: (typeof items)[] = [];
    for (const it of items) {
      const last = lines[lines.length - 1];
      if (last && Math.abs(last[0].y - it.y) < it.h * 0.5) last.push(it); else lines.push([it]);
    }
    lines.forEach(l => rows.push(mergeWords(l.sort((a, b) => a.x0 - b.x0))));

    // 미리보기와 (글자가 없는 스캔본이면) OCR용 이미지
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width; canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext('2d')!, viewport }).promise;
    canvases.push(canvas);
    previews.push(canvas.toDataURL('image/jpeg', 0.8));
  }

  // 스캔본: 글자가 거의 없으면 페이지 그림을 OCR
  if (chars < 30 * doc.numPages) {
    const ocrRows: Row[] = [];
    for (let i = 0; i < canvases.length; i++) {
      ocrRows.push(...await ocrCanvas(canvases[i], m => onProgress(`${i + 1}/${canvases.length}쪽 ${m}`)));
    }
    return { rows: ocrRows, sep: ' ', previews, ocr: true, grid: false };
  }
  return { rows, sep: ' | ', previews, ocr: false, grid: false };
}

// 가까운 글 조각을 한 칸으로 합친다. 한글 OCR은 글자마다 따로 나오는 경우가 많고,
// 표 세로선은 | [ ] ㅣ 같은 글자로 읽혀서 칸 경계로 쓴다
interface Word { text: string; x0: number; x1: number; h: number }
function mergeWords(words: Word[]): Row {
  const cells: (Cell & { x1: number })[] = [];
  let brk = false;
  for (const w of words) {
    if (/^[|[\]ㅣ」「ｌ!]+$/.test(w.text.trim())) { brk = true; continue; }
    const last = cells[cells.length - 1];
    const gap = last ? w.x0 - last.x1 : Infinity;
    if (last && !brk && gap < w.h * 0.9) { last.text += (gap < w.h * 0.25 ? '' : ' ') + w.text; last.x1 = w.x1; }
    else cells.push({ text: w.text, x: w.x0, x1: w.x1 });
    brk = false;
  }
  return cells.map(({ text, x }) => ({ text: text.trim(), x }));
}

// ─── 사진 OCR (tesseract.js, 한국어+영어) ─────────────────
async function ocrImage(url: string, onProgress: Progress): Promise<Row[]> {
  const img = new Image();
  img.src = url;
  await img.decode();
  // 작은 글씨는 키워야 잘 읽힌다
  const scale = Math.min(3, Math.max(1, 2400 / img.naturalWidth));
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth * scale; canvas.height = img.naturalHeight * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.filter = 'grayscale(1)';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return ocrCanvas(canvas, onProgress);
}

async function ocrCanvas(canvas: HTMLCanvasElement, onProgress: Progress): Promise<Row[]> {
  const { createWorker } = await import('tesseract.js');
  onProgress('글자 인식 준비 중… (처음 한 번은 인식 자료를 내려받아 조금 걸려요)');
  const worker = await createWorker('kor+eng', 1, {
    logger: m => { if (m.status === 'recognizing text') onProgress(`글자 읽는 중 ${Math.round(m.progress * 100)}%`); },
  });
  try {
    const { data } = await worker.recognize(canvas);
    return data.lines.map(l => mergeWords(l.words.map(w => ({ text: w.text, x0: w.bbox.x0, x1: w.bbox.x1, h: w.bbox.y1 - w.bbox.y0 || 10 }))));
  } finally {
    await worker.terminate();
  }
}
