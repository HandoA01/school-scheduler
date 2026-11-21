// 학사일정 파일에서 뽑은 "줄(셀 목록)"을 날짜별 일정으로 바꾼다. 파일 형식과 무관한 순수 함수.
// 학교마다 양식이 달라 완벽할 수 없으므로, 결과는 확인 화면에서 선생님이 고친 뒤 저장한다.
//
// 처리하는 양식
// - 목록형: "3. 2.(월) 입학식", "2026.03.02 입학식", "3월 2일 개학", 범위 "7.20.~8.16. 여름방학"
// - 표형: | 3월 | 2 | 월 | 입학식 |  (월 칸이 병합돼 첫 줄에만 있어도 아래 줄로 이어 씀)
// - 월별 블록이 가로로 여러 개인 양식: 한 줄에 "3월 4월 5월 6월" 머리가 있으면 그 위치로 칸을 나눠 따로 읽음
// - 달력형 표: 날짜 숫자 줄 바로 아래 줄에 행사 이름이 같은 칸에 있는 경우

export interface Cell { text: string; x: number }
export type Row = Cell[];
export interface ParsedEvent { date: string; title: string; holiday: boolean }

const WD = '[월화수목금토일]';
const HOLIDAY = /방학|휴업|공휴|대체|휴일|설날|설연휴|추석|성탄|기독탄신|개천|한글날|광복|현충|어린이날|신정|1월\s*1일|3[·.]?1절|삼일절|석가|부처|노동절|근로자|(?:지방|대통령|국회의원|총)선거/;
// 셀 하나가 월 머리인지: "3월", "3월 (21일)", "2027년 1월 (0일)"
const MONTH_HEAD = /^(?:(20\d{2})\s*년\s*)?(\d{1,2})\s*월(?:\s*\(.*\))?$/;
// 연·월·일이 다 있거나 월·일이 있는 날짜: 2026.3.2. / 2026-03-02 / 3.2.(월) / 3월 2일(월)
const DATE = new RegExp(String.raw`(?:(20\d{2})\s*(?:년|[.\-/])\s*)?(\d{1,2})\s*(?:월\s*|[./]\s*(?=\d))(\d{1,2})\s*(?:일|\.)?(?:\s*\(\s*${WD}\s*\))?`, 'y');
// 일만 있는 날짜 (월은 앞에서 정해진 것): 2 / 2일 / 2(월)
const DAY = new RegExp(String.raw`(\d{1,2})(?:\s*일)?(?:\s*\(\s*${WD}\s*\))?(?=[\s|,~∼～\-–]|$)`, 'y');
const RANGE_SEP = /\s*[~∼～\-–]\s*/y;

const pad = (n: number) => String(n).padStart(2, '0');
const isDigitsOnly = (s: string) => /^[\d\s.,|()~\-]*$/.test(s);
// 행사 이름이라면 한글이 두 글자 이상 있다 (달력 숫자 줄, 표 테두리를 잘못 읽은 글자 등을 거른다). 예외: "3·1절"
const looksLikeTitle = (s: string) => (s.match(/[가-힣]/g) ?? []).length >= 2 || /^[\d·.\s]+절$/.test(s);
const clean = (s: string) => s
  .replace(new RegExp(String.raw`^\s*\(\s*${WD}\s*\)`), '')   // 앞에 남은 요일
  .replace(/\s*\|\s*/g, ', ')
  .replace(/^[\s,·:\-–~]+|[\s,·:\-–~]+$/g, '')
  .replace(/\s{2,}/g, ' ')
  .trim();

interface Ctx { month: number | null; year: number | null }

interface Token { start: number; end: number; from: [number | null, number, number]; to?: [number | null, number, number] }

export function parseRows(rows: Row[], schoolYear: number, sep = ' | '): ParsedEvent[] {
  const out: ParsedEvent[] = [];
  const yearOf = (explicit: number | null, month: number) => explicit ?? (month >= 3 ? schoolYear : schoolYear + 1);

  const push = (y: number, m: number, d: number, title: string) => {
    const dt = new Date(y, m - 1, d);
    if (dt.getMonth() !== m - 1 || dt.getDate() !== d) return; // 없는 날짜
    out.push({ date: `${y}-${pad(m)}-${pad(d)}`, title, holiday: HOLIDAY.test(title) });
  };

  // 날짜 토큰 하나를 pos 위치에서 읽는다. dayOk면 "일만 있는" 날짜도 허용
  const readDate = (text: string, pos: number, ctx: Ctx, dayOk: boolean): { end: number; v: [number | null, number, number] } | null => {
    DATE.lastIndex = pos;
    const m = DATE.exec(text);
    if (m && +m[2] >= 1 && +m[2] <= 12) return { end: DATE.lastIndex, v: [m[1] ? +m[1] : null, +m[2], +m[3]] };
    if (!dayOk || !ctx.month) return null;
    DAY.lastIndex = pos;
    const d = DAY.exec(text);
    if (!d || +d[1] < 1 || +d[1] > 31) return null;
    // "5,6,7교시", "1학년" 같은 숫자는 날짜가 아니다
    if (/^\s*(교시|학년|차|시|반|명|개|회|주|번|,\s*\d)/.test(text.slice(DAY.lastIndex))) return null;
    return { end: DAY.lastIndex, v: [ctx.year, ctx.month, +d[1]] };
  };

  // 한 덩어리 글(한 줄 또는 한 칸 묶음)에서 날짜와 행사 이름을 뽑는다
  // carry: 마지막으로 나온 달을 기억할지. 월 머리로 칸을 나눈 양식에서는 칸의 머리가 기준이라 끈다
  const parseText = (raw: string, ctx: Ctx, carry: boolean) => {
    // 표에서 요일이 따로 칸에 있으면 "(월)"로 붙인다: "2 | 월 | 입학식" → "2(월) | 입학식"
    const text = raw.replace(new RegExp(String.raw`\s*\|\s*(${WD})\s*(?=\||$)`, 'g'), '($1)');
    const tokens: Token[] = [];
    for (let i = 0; i < text.length; i++) {
      // 일만 있는 날짜는 덩어리 맨 앞이나 칸(|) 바로 뒤에서만 인정 (제목 속 숫자 오인 방지)
      const atCellStart = /^\s*$/.test(text.slice(0, i)) || /\|\s*$/.test(text.slice(0, i));
      if (i > 0 && /[\d]/.test(text[i - 1])) continue;
      const a = readDate(text, i, ctx, atCellStart);
      if (!a) continue;
      const tok: Token = { start: i, end: a.end, from: a.v };
      RANGE_SEP.lastIndex = a.end;
      if (RANGE_SEP.exec(text)) {
        const b = readDate(text, RANGE_SEP.lastIndex, { ...ctx, month: a.v[1] }, true);
        if (b) { tok.to = b.v; tok.end = b.end; }
      }
      tokens.push(tok);
      // 마지막으로 나온 달을 기억해 다음 줄의 "27(금)"처럼 일만 있는 날짜에 쓴다
      if (carry) { ctx.month = a.v[1]; if (a.v[0]) ctx.year = a.v[0]; }
      i = tok.end - 1;
    }

    tokens.forEach((t, k) => {
      let title = clean(text.slice(t.end, tokens[k + 1]?.start ?? text.length));
      if (!title && tokens.length === 1) title = clean(text.slice(0, t.start)); // "입학식 | 3.2"
      if (!title || !looksLikeTitle(title)) return;
      const [fy, fm, fd] = t.from;
      const sy = yearOf(fy, fm);
      if (!t.to) { push(sy, fm, fd, title); return; }
      let [ty, tm, td] = t.to;
      if (tm === fm && td < fd) tm = fm === 12 ? 1 : fm + 1; // "29-1" → 다음 달 1일
      const ey = ty ?? (tm < fm ? sy + 1 : yearOf(null, tm) < sy ? sy : yearOf(null, tm));
      const start = new Date(sy, fm - 1, fd), end = new Date(ey, tm - 1, td);
      // ponytail: 범위는 날마다 펼친다. 100일 넘는 범위는 잘못 읽은 것으로 보고 첫날만 넣음
      const days = Math.round((end.getTime() - start.getTime()) / 86400000);
      if (days < 0 || days > 100) { push(sy, fm, fd, title); return; }
      for (let n = 0; n <= days; n++) {
        const d = new Date(sy, fm - 1, fd + n);
        push(d.getFullYear(), d.getMonth() + 1, d.getDate(), title);
      }
    });
  };

  let columns: { left: number; ctx: Ctx }[] | null = null; // 월별 블록이 가로로 나뉜 양식
  const single: Ctx = { month: null, year: null };
  let dayRow: Map<number, number> | null = null;           // 달력형 표의 날짜 숫자 줄 (x → 일)

  for (const rawRow of rows) {
    const row = rawRow.map(c => ({ ...c, text: c.text.replace(/\s+/g, ' ').trim() })).filter(c => c.text);
    if (!row.length) continue;

    const heads = row.map(c => ({ c, m: c.text.match(MONTH_HEAD) })).filter(h => h.m && +h.m[2] >= 1 && +h.m[2] <= 12);
    if (heads.length >= 2) {
      // 머리 사이 중간을 칸 경계로 쓴다 (머리는 보통 칸 가운데에 있다)
      const hs = heads.sort((a, b) => a.c.x - b.c.x)
        .map(h => ({ x: h.c.x, month: +h.m![2], year: h.m![1] ? +h.m![1] : null as number | null }));
      // OCR이 머리 하나를 못 읽으면 그 달 내용이 옆 달로 들어간다. 머리 간격이 두 배면 사이에 한 달을 끼워 넣는다
      const step = Math.min(...hs.slice(1).map((h, i) => h.x - hs[i].x));
      for (let i = 1; i < hs.length; i++) {
        const gap = Math.round((hs[i].x - hs[i - 1].x) / step);
        const missing = (hs[i].month - hs[i - 1].month + 12) % 12;
        if (gap === 2 && missing === 2) {
          const m = hs[i - 1].month % 12 + 1;
          hs.splice(i, 0, { x: hs[i - 1].x + step, month: m, year: m === 1 && hs[i - 1].year ? hs[i - 1].year! + 1 : hs[i - 1].year });
        }
      }
      columns = hs.map((h, i) => ({
        left: i === 0 ? -Infinity : (hs[i - 1].x + h.x) / 2,
        ctx: { month: h.month, year: h.year },
      }));
      dayRow = null;
      continue;
    }

    if (columns) {
      const groups = columns.map(() => [] as Cell[]);
      for (const c of row) {
        let idx = 0;
        columns.forEach((col, i) => { if (c.x >= col.left) idx = i; });
        groups[idx].push(c);
      }
      groups.forEach((g, i) => {
        if (!g.length) return;
        const text = g.map(c => c.text).join(sep);
        const head = text.match(MONTH_HEAD);
        if (head) { columns![i].ctx = { month: +head[2], year: head[1] ? +head[1] : null }; return; }
        parseText(text, columns![i].ctx, false);
      });
      continue;
    }

    // 한 칸짜리 월 머리, 또는 표 맨 앞의 "3월" 칸
    const rest = row.filter(c => {
      const m = c.text.match(MONTH_HEAD);
      if (!m || +m[2] < 1 || +m[2] > 12) return true;
      single.month = +m[2]; single.year = m[1] ? +m[1] : null;
      dayRow = null;
      return false;
    });
    if (!rest.length) continue;

    // 달력형: 숫자만 있는 칸이 줄의 대부분인 줄은 날짜 줄로 기억하고, 다음 줄의 같은 칸 글을 그 날짜의 행사로 본다
    // (첫 주처럼 날짜가 2~3개뿐인 줄은 숫자 칸만 있을 때만)
    const dayCells = rest.filter(c => /^\d{1,2}$/.test(c.text) && +c.text <= 31);
    if ((dayCells.length >= 4 && dayCells.length >= rest.length * 0.6) || (dayCells.length >= 2 && dayCells.length === rest.length)) {
      dayRow = new Map(dayCells.map(c => [c.x, +c.text]));
      continue;
    }
    if (dayRow && single.month) {
      const below = rest.filter(c => dayRow!.has(c.x) && !isDigitsOnly(c.text));
      if (below.length) {
        below.filter(c => looksLikeTitle(c.text)).forEach(c => push(yearOf(single.year, single.month!), single.month!, dayRow!.get(c.x)!, clean(c.text)));
        continue;
      }
    }

    parseText(rest.map(c => c.text).join(sep), single, true);
  }

  // 같은 날 같은 행사는 하나만
  const seen = new Set<string>();
  return out.filter(e => {
    const k = `${e.date}|${e.title}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).sort((a, b) => a.date.localeCompare(b.date));
}
