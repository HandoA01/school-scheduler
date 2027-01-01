// 교육청 엑셀 실적보고서: 선생님 프로그램(app.py build_xlsx)과 같게 공식 양식(assets/office-report-template.xlsx)의 셀 값만 바꾼다.
// 서식·수식·안내문은 양식 그대로. SheetJS는 서식을 잃어서 zip 안 XML을 직접 고친다.
import JSZip from 'jszip';
import templateUrl from '../assets/office-report-template.xlsx?url';
import { summarize, resolvePeriod, supportCount, SUPPORT_ROWS, type OfficeActivity, type OfficeSettings, type OfficeType } from './officeReport';

// 유형별 (참여학교 셀, 참여기관 셀, 횟수·건수 셀) — 공식 양식 섹션 1·2의 6개 유형만. 운영지원 4개는 섹션 3(지원체계 테이블)에서 별도 처리
const CELLS: Partial<Record<OfficeType, [string, string | null, string]>> = {
  consult: ['E9', null, 'F9'], training: ['G9', null, 'H9'], case: ['I9', 'J9', 'K9'],
  joint: ['A16', 'B16', 'C16'], meeting: ['E16', 'F16', 'G16'], workshop: ['I16', 'J16', 'K16'],
};
const SUPPORT_COLS = 'DEFGHIJK'; // 운영횟수 + 구성원 7칸
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const num = (v: string) => Number(v) || 0;
// 연말 실적표 입력칸처럼 쉼표나 줄바꿈으로 나눈다
const lines = (v: string) => v.split(/[,\n]/).map(l => l.trim().replace(/^[-·○ ]+/, '')).filter(Boolean);

export function setCell(xml: string, ref: string, value: string | number | '', style?: string) {
  const m = new RegExp(`<c r="${ref}"(?: [^>]*?)?(?:/>|>[\\s\\S]*?</c>)`).exec(xml);
  if (!m) throw new Error(`양식에서 ${ref} 칸을 찾을 수 없어요.`);
  const old = m[0];
  const s = style ?? /\ss="(\d+)"/.exec(old)![1];
  const f = /<f>[\s\S]*?<\/f>/.exec(old);
  const next = f ? `<c r="${ref}" s="${s}">${f[0]}<v>${value}</v></c>`
    : value === '' ? `<c r="${ref}" s="${s}"/>`
    : typeof value === 'number' ? `<c r="${ref}" s="${s}"><v>${value}</v></c>`
    : `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(value)}</t></is></c>`;
  return xml.slice(0, m.index) + next + xml.slice(m.index + old.length);
}

// 그 칸 서식을 복제해 줄바꿈 허용 서식을 하나 더 만든다
function wrapStyle(styles: string, xml: string, ref: string): [string, string] {
  const sid = Number(new RegExp(`<c r="${ref}" s="(\\d+)"`).exec(xml)![1]);
  const block = /<cellXfs count="\d+">([\s\S]*?)<\/cellXfs>/.exec(styles)!;
  const xfs = block[1].match(/<xf [^>]*?\/>|<xf [^>]*?>[\s\S]*?<\/xf>/g)!;
  let xf = xfs[sid];
  if (xf.includes('<alignment ')) xf = xf.replace(/ wrapText="\w+"/, '').replace('<alignment ', '<alignment wrapText="1" ');
  else {
    xf = xf.replace(/ applyAlignment="\w+"/, '');
    xf = xf.endsWith('/>') ? `${xf.slice(0, -2)} applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`
      : xf.replace(/^(<xf [^>]*?)>/, '$1 applyAlignment="1">').replace('</xf>', '<alignment vertical="center" wrapText="1"/></xf>');
  }
  const n = xfs.length;
  return [styles.slice(0, block.index) + `<cellXfs count="${n + 1}">${block[1]}${xf}</cellXfs>` + styles.slice(block.index + block[0].length), String(n)];
}

const textLines = (text: string, per: number) => text.split('\n').reduce((s, l) => s + Math.max(1, Math.ceil(l.length / per)), 0);
const setHeight = (xml: string, row: number, n: number) =>
  xml.replace(new RegExp(`(<row r="${row}"[^>]*? ht=")[^"]+`), `$1${Math.max(30, n * 18 + 8)}`);
const kdate = (d: string) => { const [y, m, day] = d.split('.').map(Number); return `${y}. ${m}. ${day}.`; };

// 양식에 넣을 셀 값 (점검용으로 따로 뺌)
export function excelCells(list: OfficeActivity[], s: OfficeSettings, period: { start: string; end: string }) {
  const t = summarize(list, period.start, period.end).byType;
  const cells: Record<string, number> = {};
  (Object.keys(CELLS) as OfficeType[]).forEach(k => {
    const cell = CELLS[k]; if (!cell) return;
    const [sc, oc, cc] = cell;
    cells[sc] = t[k].schools.length;
    if (oc) cells[oc] = t[k].orgs.length;
    cells[cc] = t[k].count;
  });
  cells.A9 = num(s.schoolsBiz); cells.B9 = num(s.schoolsLinked); cells.C9 = num(s.schoolsHope);
  cells.D9 = cells.A9 + cells.B9 + cells.C9;
  cells.L9 = cells.F9 + cells.H9 + cells.K9;
  return cells;
}

// label: 파일 이름 앞부분(예: '2026년 12월', 연말은 '2026년')
// asOf: 화면에서 고른 달(연말은 그 해)의 마지막 날. 보고 기간의 연도를 오늘이 아니라 이 날짜로 정해, 해가 바뀐 뒤 지난해를 받아도 지난해 기간이 된다
export async function buildOfficeExcel(list: OfficeActivity[], s: OfficeSettings, label: string, asOf: Date): Promise<{ blob: Blob; fileName: string }> {
  const period = resolvePeriod(s.start, s.end, asOf);
  const zip = await JSZip.loadAsync(await (await fetch(templateUrl)).arrayBuffer());
  const read = (p: string) => zip.file(p)!.async('string');
  let xml = await read('xl/worksheets/sheet1.xml');
  let styles = await read('xl/styles.xml');
  let shared = await read('xl/sharedStrings.xml');
  let wb = await read('xl/workbook.xml');

  for (const [ref, v] of Object.entries(excelCells(list, s, period))) xml = setCell(xml, ref, v);
  xml = setCell(xml, 'I3', s.orgName);
  // 공식 양식(24·25·26행)에 맞춤: SUPPORT_ROWS index → 양식 행 번호. 사업전담팀(index 1)은 양식에 없어 건너뜀
  const SUPPORT_EXCEL_ROW: Array<number | null> = [24, null, 25, 26];
  const autoCounts = supportCount(list, period.start, period.end);
  SUPPORT_ROWS.forEach((_, i) => {
    const r = SUPPORT_EXCEL_ROW[i]; if (r === null) return;
    const row = s.support[i];
    xml = setCell(xml, `C${r}`, row.formed);
    // D열(운영횟수)은 자동 집계, E~K열(구성원 7칸)은 수동 입력 값
    xml = setCell(xml, `D${r}`, autoCounts[i]);
    for (let j = 1; j < SUPPORT_COLS.length; j++) {
      xml = setCell(xml, `${SUPPORT_COLS[j]}${r}`, row.counts[j] === '' ? '' : num(row.counts[j]));
    }
    xml = setCell(xml, `L${r}`, row.note);
  });
  // 지역 네트워크 비고: 칸이 좁아 한 줄 약 7자로 높이 계산
  const remarks: [string, string][] = [['D16', s.notes.joint], ['H16', s.notes.meeting], ['L16', s.notes.workshop]];
  for (const [ref, v] of remarks) if (v) { const [st, sid] = wrapStyle(styles, xml, ref); styles = st; xml = setCell(xml, ref, v, sid); }
  xml = setHeight(xml, 16, Math.max(...remarks.map(([, v]) => textLines(v, 7))));
  // 안내문의 작성대상기간과 제목 연도
  // 양식 그대로인 2026. 1. 1.~12. 1.이면 손대지 않는다 (선생님 프로그램과 같음)
  if (`${period.start}~${period.end}` !== '2026.01.01~2026.12.01') {
    shared = shared.replace('2026. 1. 1.~12. 1.', `${kdate(period.start)}~${kdate(period.end)}`)
      .replace('2026년 교육복지우선지원사업 실적보고', `${period.start.slice(0, 4)}년 교육복지우선지원사업 실적보고`);
  }
  const good = lines(s.achievements), ask = lines(s.suggestions);
  if (good.length) {
    const text = ['○ 교육복지우선지원사업 운영 및 학교 지원을 통한 주요 성과', ...good.map(l => '  - ' + l)].join('\n');
    const [st, sid] = wrapStyle(styles, xml, 'A31'); styles = st;
    xml = setHeight(setCell(xml, 'A31', text, sid), 31, textLines(text, 80));
  }
  if (ask.length) {
    const text = ask.map(l => '○ ' + l).join('\n');
    const [st, sid] = wrapStyle(styles, xml, 'A33'); styles = st;
    xml = setHeight(setCell(xml, 'A33', text, sid), 33, textLines(text, 80));
  }
  if (!wb.includes('fullCalcOnLoad')) wb = wb.replace('<calcPr ', '<calcPr fullCalcOnLoad="1" ');

  zip.file('xl/worksheets/sheet1.xml', xml).file('xl/styles.xml', styles).file('xl/sharedStrings.xml', shared).file('xl/workbook.xml', wb);
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const fileName = `${label} 교육복지우선지원사업 실적보고서(${(s.orgName || '교육지원청').replace(/[\\/:*?"<>|]/g, '_')}).xlsx`;
  return { blob, fileName };
}
