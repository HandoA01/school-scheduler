// 학사일정 파일에서 뽑은 "줄(셀 목록)"을 날짜별 일정으로 바꾼다. 파일 형식과 무관한 순수 함수.
// 학교마다 양식이 달라 완벽할 수 없으므로, 결과는 확인 화면에서 선생님이 고친 뒤 저장한다.
//
// 처리하는 양식
// - 목록형: "3. 2.(월) 입학식", "2026.03.02 입학식", "3월 2일 개학", 범위 "7.20.~8.16. 여름방학"
// - 표형: | 3월 | 2 | 월 | 입학식 |  (월 칸이 병합돼 첫 줄에만 있어도 아래 줄로 이어 씀)
// - 월별 블록이 가로로 여러 개인 양식: 한 줄에 "3월 4월 5월 6월" 머리가 있으면 그 위치로 칸을 나눠 따로 읽음
// - 달력형 표: 날짜 숫자 줄 바로 아래 줄에 행사 이름이 같은 칸에 있는 경우

export interface Cell { text: string; x: number; span?: number }
export type Row = Cell[];   // 빈 줄([])은 표·시트가 바뀌는 자리: 앞의 월 정보를 잊는다
export interface ParsedEvent { date: string; title: string; holiday: boolean; grades: number[] }

const WD = '[월화수목금토일]';
const HOLIDAY = /방학(?!식)|제헌절|휴업|공휴|대체|휴일|설날|설연휴|추석|성탄|기독탄신|개천|한글날|광복|현충|어린이날|신정|1월\s*1일|3\s*[·.‧・]?\s*1절|삼일절|석가|부처|노동절|근로자|(?:지방|대통령|국회의원|총)선거/;
// 셀 하나가 월 머리인지: "3월", "3월 (21일)", "2027년 1월 (0일)"
const MONTH_HEAD = /^(?:(20\d{2})\s*년\s*)?(\d{1,2})\s*월(?:\s*\(.*\))?$/;
// 연·월·일이 다 있거나 월·일이 있는 날짜: 2026.3.2. / 2026-03-02 / 3.2.(월) / 3월 2일(월)
const DATE = new RegExp(String.raw`(?:(20\d{2})\s*(?:년|[.\-/])\s*)?(\d{1,2})(?:\s*월\s*|[./]\s*(?=\d))(\d{1,2})\s*(?:일|\.)?(?:\s*\(\s*${WD}\s*\))?`, 'y');
// 일만 있는 날짜 (월은 앞에서 정해진 것): 2 / 2일 / 2(월)
const DAY = new RegExp(String.raw`(\d{1,2})(?:\s*일)?(?:\s*\(\s*${WD}\s*\))?(?=[\s|,~∼～\-–]|$)`, 'y');
const RANGE_SEP = /\s*[~∼～\-–]\s*/y;

const pad = (n: number) => String(n).padStart(2, '0');
const isDigitsOnly = (s: string) => /^[\d\s.,|()~\-]*$/.test(s);
// 행사 이름이라면 한글이 두 글자 이상 있다 (달력 숫자 줄, 표 테두리를 잘못 읽은 글자 등을 거른다). 예외: "3·1절"
const looksLikeTitle = (s: string) => (s.match(/[가-힣]/g) ?? []).length >= 2 || /^[\d·.‧・\s]+절$/.test(s);
const clean = (s: string) => s
  .replace(new RegExp(String.raw`^\s*\(\s*${WD}\s*\)`), '')   // 앞에 남은 요일
  .replace(/\s*\|\s*/g, ', ')
  .replace(/^[\s,·:\-–~]+|[\s,·:\-–~]+$/g, '')
  .replace(/\s{2,}/g, ' ')
  .trim()
  // 세로로 쓰려고 한 글자씩 띄운 글("학 부 모", "숙 박 형 체 험 학 습 (2)")은 붙인다
  .replace(/(?:^|(?<=\s))[가-힣](?:\s[가-힣](?=\s|$|\())+/g, m => m.replace(/\s/g, ''));

// 행사 이름 앞에 붙은 날짜 목록 (뒤가 교시·학년이면 날짜가 아니다: "5,6교시", "2,3학년")
const DAY_LIST = /^(\d{1,2}(?:\s*[,.]\s*\d{1,2}){1,})\s*(?!교시|학년|차|시|반)([가-힣].*)$/;

// "2,3학년1차 지필평가" → 학년 [2,3], 이름 "1차 지필평가". 학년 언급이 여러 곳이면 이름은 그대로 두고 학년만 모은다
const GRADE = /((?:\d\s*[,·.~]\s*)*\d)\s*학년/g;
export function splitGrades(title: string): { title: string; grades: number[] } {
  const found = [...title.matchAll(GRADE)];
  const set = new Set<number>();
  for (const m of found) {
    const nums = m[1].split(/[,·.~]/).map(s => +s.trim());
    if (m[1].includes('~') && nums.length === 2) for (let g = nums[0]; g <= nums[1]; g++) set.add(g);
    else nums.forEach(n => set.add(n));
  }
  const grades = [...set].filter(g => g >= 1 && g <= 6).sort();
  if (found.length === 1 && found[0].index === 0) {
    const rest = title.slice(found[0][0].length).trim();
    if (rest.match(/[가-힣]/)) return { title: rest, grades };
  }
  return { title, grades };
}

// 합계·머리 줄은 일정이 아니다 ("수업일수 20일", "누계 30일")
const NOT_EVENT = /^(수업\s*일\s*수|누\s*계|합\s*계|소\s*계|주\s*계|월\s*계|비\s*고|요\s*일|주요\s*행\s*사|행\s*사|교\s*육\s*활\s*동)$/;
// 표 맨 앞 '월' 칸에 들어 있는 달: "9", "2027 1", "2027년 1"
const MONTH_CELL = /^(?:(20\d{2})\s*년?\s*)?(\d{1,2})\s*월?$/;

// 칸 머리 이름으로 읽는 목록형 표: "월 | 일 | 요일 | 교시 | 학년 | 운영 내용" (띄어쓰기 무시)
const HEAD_DAY = /^(일|날짜|일자|날)$/;
const HEAD_TITLE = /^((주요)?행사(명|내용)?|(운영|활동|교육)?내용|활동|교육활동|주요일정|일정)$/;
const HEAD_GRADE = /^(학년|대상|대상학년)$/;
interface NamedTable { month?: number; day: number; title: number; grade?: number; ctx: Ctx; lastDay: string }

interface Ctx { month: number | null; year: number | null }

interface Token { start: number; end: number; from: [number | null, number, number]; to?: [number | null, number, number] }

// grid: 셀 x가 표의 열 번호(×100)인 한글·엑셀·워드. 사진·PDF는 x가 화면 위치라 false
export function parseRows(rows: Row[], fallbackYear: number, sep = ' | ', grid = false): ParsedEvent[] {
  const out: ParsedEvent[] = [];
  // 파일에 "2026학년도"가 있으면 그 학년도를 쓴다. 학년도(3월~다음 해 2월) 밖의 날짜는 버린다 (예: 제목의 "2025.10.14. 수정")
  const yearText = rows.flat().map(c => c.text).join(' ').match(/(20\d{2})\s*학년도/);
  const schoolYear = yearText ? +yearText[1] : fallbackYear;
  const from = `${schoolYear}-03-01`, to = `${schoolYear + 1}-02-31`;
  const yearOf = (explicit: number | null, month: number) => explicit ?? (month >= 3 ? schoolYear : schoolYear + 1);

  const push = (y: number, m: number, d: number, rawTitle: string) => {
    const dt = new Date(y, m - 1, d);
    if (dt.getMonth() !== m - 1 || dt.getDate() !== d) return; // 없는 날짜
    const { title, grades } = splitGrades(rawTitle);
    if (NOT_EVENT.test(title)) return;
    out.push({ date: `${y}-${pad(m)}-${pad(d)}`, title, holiday: HOLIDAY.test(title), grades });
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
    if (/^\s*(교시|학년|차|시|반|명|개|회|주|번|,\s*\d|[~∼～\-]\s*\d+\s*(교시|학년|차|시))/.test(text.slice(DAY.lastIndex))) return null;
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
      if (/\d\s*[,.]\s*$/.test(text.slice(Math.max(0, i - 4), i))) continue; // "3,10.17.24" 같은 숫자 목록의 중간
      // 괄호 안 날짜는 행사 이름의 일부: "체육주간(4.24~4.30)"
      const before = text.slice(0, i);
      if ((before.match(/[(（]/g)?.length ?? 0) > (before.match(/[)）]/g)?.length ?? 0)) continue;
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
      // "5 | 3,10,17,24,31 스포츠": 앞 숫자는 횟수, 행사 이름 앞의 날짜 목록이 실제 날짜
      const list = title.match(DAY_LIST);
      if (list && !t.to) {
        list[1].split(/[,.]/).map(Number).forEach(d => push(sy, fm, d, list[2]));
        return;
      }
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
  let named: NamedTable | null = null;                     // 머리 이름으로 읽는 목록형 표
  let monthColX: number | null = null;                     // 맨 앞 칸 머리가 '월'인 표: 그 칸의 숫자가 달 (주 단위 표, 가로 달력)
  const nearMonthCol = (x: number) => monthColX !== null && Math.abs(x - monthColX) < 20;

  for (const rawRow of rows) {
    if (!rawRow.length) { columns = null; single.month = null; single.year = null; dayRow = null; monthColX = null; named = null; continue; }
    let row = rawRow.map(c => ({ ...c, text: c.text.replace(/\s+/g, ' ').trim() })).filter(c => c.text);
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
      // 사진·PDF는 머리가 칸 가운데에 있어 머리 사이 중간을 경계로, 한글·엑셀은 병합된 머리 칸의 시작이 곧 경계
      columns = hs.map((h, i) => ({
        left: i === 0 ? -Infinity : grid ? h.x : (hs[i - 1].x + h.x) / 2,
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

    // 머리 이름으로 읽는 목록형 표: '일'과 '행사/내용' 머리가 있는 줄을 만나면 그 칸 위치로 아래 줄을 읽는다
    const key = (c: Cell) => c.text.replace(/\s/g, '');
    const dayHead = row.find(c => HEAD_DAY.test(key(c))), titleHead = row.find(c => HEAD_TITLE.test(key(c)));
    if (dayHead && titleHead && !row.some(c => /\d/.test(c.text))) {
      named = {
        month: row.find(c => key(c) === '월')?.x, day: dayHead.x, title: titleHead.x,
        grade: row.find(c => HEAD_GRADE.test(key(c)))?.x, ctx: { month: single.month, year: single.year }, lastDay: '',
      };
      monthColX = null; dayRow = null;
      continue;
    }
    if (named) {
      const t = named;
      const cellAt = (x?: number) => (x === undefined ? undefined : row.find(c => Math.abs(c.x - x) < 20)?.text);
      const m = cellAt(t.month)?.match(MONTH_CELL) ?? cellAt(t.month)?.match(MONTH_HEAD);
      if (m && +m[2] >= 1 && +m[2] <= 12) { t.ctx.month = +m[2]; t.ctx.year = m[1] ? +m[1] : t.ctx.year; t.lastDay = ''; }
      const title = cellAt(t.title);
      // 일 칸이 위 줄과 병합돼 비어 있으면 위 줄의 날짜를 쓴다 (한 날에 학년별로 줄이 나뉜 경우)
      const day = cellAt(t.day) ?? t.lastDay;
      if (cellAt(t.day)) t.lastDay = day;
      if (title && day && t.ctx.month) {
        const grade = cellAt(t.grade);
        const g = grade && /^[\d\s,·~]+$/.test(grade) ? `${grade}학년 ` : '';
        parseText(`${day} | ${g}${title}`, t.ctx, false);
      }
      continue;
    }

    // 맨 앞 칸이 '월'인 머리 줄을 기억하고, 아래 줄에서는 그 칸의 숫자를 달로 쓴다 (병합돼 비어 있으면 위 줄의 달 그대로)
    const first = row.reduce((a, b) => (b.x < a.x ? b : a));
    const monthHeader = first.text === '월';
    if (monthHeader) { monthColX = first.x; row = row.filter(c => c !== first); }
    else if (nearMonthCol(first.x)) {
      const mc = first.text.match(MONTH_CELL);
      if (mc && +mc[2] >= 1 && +mc[2] <= 12) {
        single.month = +mc[2]; single.year = mc[1] ? +mc[1] : null;
        row = row.filter(c => c !== first);
      }
    }
    if (!row.length) continue;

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
    // (행사 이름이 든 칸이 있으면 날짜 줄이 아니다: 주 단위 표의 "1 | 8/31 | 개학식 | 1 | 2 | 3" 같은 줄. '수업일수' 머리 하나는 봐준다)
    const dayCells = rest.filter(c => /^\d{1,2}$/.test(c.text) && +c.text <= 31);
    const titled = rest.filter(c => looksLikeTitle(c.text)).length;
    // '월' 칸이 있는 표에서는 그 머리 줄(가로 달력의 "월 | 1 | 2 | … | 31")만 날짜 줄이다
    if ((monthColX === null || monthHeader) && titled <= 1 && ((dayCells.length >= 4 && dayCells.length >= rest.length * 0.6) || (dayCells.length >= 2 && dayCells.length === rest.length))) {
      dayRow = new Map(dayCells.map(c => [c.x, +c.text]));
      continue;
    }
    if (dayRow && single.month) {
      const below = rest.filter(c => dayRow!.has(c.x) && !isDigitsOnly(c.text));
      if (below.length) {
        const y = yearOf(single.year, single.month), m = single.month;
        below.filter(c => looksLikeTitle(c.text)).forEach(c => {
          // 여러 날 칸에 걸쳐 병합된 글("학부모상담주간")은 그 기간 전체
          const startDay = dayRow!.get(c.x)!;
          const endDay = (c.span ?? 1) > 1 ? dayRow!.get(c.x + ((c.span ?? 1) - 1) * 100) ?? startDay : startDay;
          for (let d = startDay; d <= endDay; d++) push(y, m, d, clean(c.text));
        });
        continue;
      }
    }

    // 달을 '월' 칸이 정해 주는 표에서는 "8/31" 같은 날짜가 나와도 그 달로 바꾸지 않는다
    parseText(rest.map(c => c.text).join(sep), single, monthColX === null);
  }

  // 같은 날 같은 행사는 하나로. 학년별로 줄이 나뉜 경우("학년축제" 1학년/2학년/3학년)는 학년을 합친다 (어느 쪽이든 전체면 전체)
  const merged = new Map<string, ParsedEvent>();
  for (const e of out.filter(e => e.date >= from && e.date <= to)) {
    const k = `${e.date}|${e.title}`;
    const prev = merged.get(k);
    if (!prev) { merged.set(k, e); continue; }
    prev.grades = !prev.grades.length || !e.grades.length ? [] : [...new Set([...prev.grades, ...e.grades])].sort();
  }
  // 같은 날 한쪽 이름이 다른 쪽에 들어 있으면 같은 행사 ("7교시 자율(소방훈련)" ↔ 다른 표의 "소방훈련"). 긴 이름을 남긴다
  const compact = (t: string) => t.replace(/[\s()·,]/g, '');
  const kept: ParsedEvent[] = [];
  // 같은 날끼리만, 줄인 이름을 한 번만 만들어 비교한다 (큰 파일에서 모든 일정끼리 비교하면 몇 분 걸림)
  const keptByDate = new Map<string, { e: ParsedEvent; key: string }[]>();
  for (const e of [...merged.values()].sort((a, b) => b.title.length - a.title.length)) {
    const key = compact(e.title);
    let sameDay = keptByDate.get(e.date);
    if (!sameDay) keptByDate.set(e.date, (sameDay = []));
    const host = key.length >= 3 ? sameDay.find(k => k.key.includes(key))?.e : undefined;
    if (!host) { kept.push(e); sameDay.push({ e, key }); continue; }
    host.holiday ||= e.holiday;
    // 짧은 쪽에 학년이 없으면(예: 급식 안내의 "(2차지필)") 긴 쪽 학년을 그대로 둔다. 둘 다 있으면 합친다
    if (e.grades.length && host.grades.length) host.grades = [...new Set([...host.grades, ...e.grades])].sort();
  }
  return kept.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}
