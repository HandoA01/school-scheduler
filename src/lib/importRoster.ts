// 반편성 명단·학급 명부 읽기 (#740). 엑셀·한글·PDF를 calendarImport.extractFile로 "줄 + 칸 위치(x)"로 읽은 뒤,
// 머리글(학년·반·번호·성명·생년월일·성별, 있으면 이전학적)을 찾아 학생 줄을 뽑는다.
// 학급 명부는 표에 학년·반 열이 없고 위쪽 제목("2026학년도 ( 1 )학년 (1)반 명부")에 있어 제목에서 읽는다.
import type { Row } from './calendarParse';
import { sameNo } from './studentLink';

export interface RosterRow {
  grade: string; cls: string; num: string; name: string;
  birthDate: string;          // YYYY-MM-DD, 없으면 ''
  gender: '남' | '여' | '';
  prev?: { grade: string; cls: string; num: string }; // 이전학적 (반편성 명단에 있을 때만)
}
export interface RosterResult { rows: RosterRow[]; year: number | null; warnings: string[] }

type Field = 'grade' | 'cls' | 'num' | 'name' | 'birth' | 'gender';
const HEADER: Record<Field, RegExp> = {
  grade: /^학년$/, cls: /^(반|학급)$/, num: /^(번호|번)$/,
  name: /^(성명|이름|학생명|학생성명)$/, birth: /^(생년월일|생일|생년)$/, gender: /^(성별|성)$/,
};
const PREV_LABEL = /이전|전년|작년|구학적|전학년/;
const norm = (s: string) => s.replace(/[\s()（）[\]·.]/g, '');
const fieldOf = (t: string): Field | null => {
  const n = norm(t);
  return (Object.keys(HEADER) as Field[]).find(f => HEADER[f].test(n)) ?? null;
};
const digits = (s: string) => (s.match(/\d+/) ?? [''])[0];

/** "2012.05.19." "2012-5-19" "20120519" "190826"(YYMMDD) → "2012-05-19". 못 읽으면 '' */
export function normalizeBirth(raw: string, now = new Date()): string {
  const t = raw.trim();
  let y = 0, m = 0, d = 0;
  const sep = t.match(/(\d{2,4})\D+(\d{1,2})\D+(\d{1,2})/);
  const only = t.replace(/\D/g, '');
  if (sep) [y, m, d] = [Number(sep[1]), Number(sep[2]), Number(sep[3])];
  else if (only.length === 8) [y, m, d] = [Number(only.slice(0, 4)), Number(only.slice(4, 6)), Number(only.slice(6, 8))];
  else if (only.length === 6) [y, m, d] = [Number(only.slice(0, 2)), Number(only.slice(2, 4)), Number(only.slice(4, 6))];
  else return '';
  if (y < 100) y += y <= now.getFullYear() % 100 ? 2000 : 1900; // 두 자리 연도: 올해보다 뒤면 1900년대
  if (m < 1 || m > 12 || d < 1 || d > 31) return '';
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export const genderOf = (t: string): RosterRow['gender'] => {
  const s = t.trim().toUpperCase();
  return s.startsWith('남') || s === 'M' ? '남' : s.startsWith('여') || s === 'F' ? '여' : '';
};

interface Col { field: Field | null; x: number; prev: boolean } // field가 null이면 쓰지 않는 칸(기준성적·비고 등)

// 머리글 줄(i)과 바로 아래 줄(이전학적 밑의 학년·반·번호처럼 두 줄짜리 머리글)을 합쳐 열을 정한다.
// 같은 항목이 두 번 나오면 왼쪽 가까이에 '이전…' 묶음 제목이 있는 쪽을 이전학적으로 본다.
// 묶음 제목이 없는데 성명이 두 번이면 예전 반편성내역 양식(이전반 → 진급학적)이라 앞쪽이 이전이다.
function readHeader(rows: Row[], i: number): { cols: Col[]; next: number } | null {
  const main = rows[i].filter(c => c.text.trim());
  const fields = main.map(c => fieldOf(c.text));
  if (!fields.includes('name') || !(fields.includes('num') || fields.includes('birth'))) return null;
  let cells = main.map((c, k) => ({ x: c.x, text: c.text, field: fields[k] }));
  let next = i + 1;
  const sub = (rows[i + 1] ?? []).filter(c => c.text.trim());
  if (sub.length && sub.every(c => fieldOf(c.text) || PREV_LABEL.test(c.text))) {
    cells = [...cells, ...sub.map(c => ({ x: c.x, text: c.text, field: fieldOf(c.text) }))];
    next = i + 2;
  }
  const labels = [...cells, ...(rows[i - 1] ?? []).map(c => ({ x: c.x, text: c.text, field: null }))]
    .filter(c => !c.field && c.text.trim()).sort((a, b) => a.x - b.x);
  const isPrevByLabel = (x: number) => {
    const left = labels.filter(l => l.x <= x).pop();
    return !!left && PREV_LABEL.test(left.text);
  };
  // 쓰는 칸을 앞에 둬서, 같은 x에 묶음 제목('이전학적')이 겹치면 쓰는 칸이 이긴다
  const cols: Col[] = [...cells.filter(c => c.field), ...cells.filter(c => !c.field)]
    .map(c => ({ field: c.field, x: c.x, prev: isPrevByLabel(c.x) }));
  const names = cols.filter(c => c.field === 'name');
  if (names.length >= 2 && !cols.some(c => c.prev)) {
    const cut = names[0].x; // 첫 번째 성명까지가 이전반
    cols.forEach(c => { c.prev = c.x <= cut; });
  }
  return { cols, next };
}

/** 줄 목록에서 학생 줄을 뽑는다. 머리글이 여러 번 나오면(시트·쪽마다) 그때마다 다시 읽는다 */
export function parseRoster(rows: Row[]): RosterResult {
  const warnings: string[] = [];
  const out: RosterRow[] = [];
  let year: number | null = null;
  let ctxGrade = '', ctxCls = '';
  let cols: Col[] | null = null;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row.length) { cols = null; continue; } // 시트가 바뀌는 자리
    const line = row.map(c => c.text).join(' ');
    const head = readHeader(rows, i);
    if (head) { cols = head.cols; i = head.next - 1; continue; }

    if (cols) {
      // 칸마다 x가 가장 가까운 열에 넣는다 (엑셀·한글은 같은 x, PDF는 가까운 x)
      const val: Partial<Record<string, string>> = {};
      for (const c of row) {
        const t = c.text.trim();
        if (!t) continue;
        const col = cols.reduce((a, b) => (Math.abs(b.x - c.x) < Math.abs(a.x - c.x) ? b : a));
        if (!col.field) continue;
        const key = (col.prev ? 'p_' : '') + col.field;
        val[key] = val[key] ? `${val[key]} ${t}` : t;
      }
      const name = (val.name ?? '').trim();
      const num = digits(val.num ?? '');
      if (name && !fieldOf(name) && (num || val.birth)) {
        const r: RosterRow = {
          grade: digits(val.grade ?? '') || ctxGrade, cls: digits(val.cls ?? '') || ctxCls,
          num: num ? num.padStart(2, '0') : '', name,
          birthDate: val.birth ? normalizeBirth(val.birth) : '', gender: genderOf(val.gender ?? ''),
        };
        if (val.p_grade || val.p_cls || val.p_num) {
          r.prev = { grade: digits(val.p_grade ?? ''), cls: digits(val.p_cls ?? ''), num: digits(val.p_num ?? '').padStart(2, '0') };
        }
        out.push(r);
        continue;
      }
    }
    // 표 밖 제목: 학년도, "( 1 )학년 (1)반", "2학년"
    const y = line.match(/(20\d{2})\s*학년도/);
    if (y) year = Number(y[1]);
    const gc = line.match(/\(?\s*(\d{1,2})\s*\)?\s*학년\s*\(?\s*(\d{1,2})\s*\)?\s*반/);
    if (gc) { ctxGrade = gc[1]; ctxCls = gc[2]; }
    else {
      const g = line.replace(/20\d{2}\s*학년도/, '').match(/(\d)\s*학년/);
      if (g) { ctxGrade = g[1]; ctxCls = ''; }
    }
  }

  if (!out.length) warnings.push('학생 줄을 찾지 못했어요. 표 맨 위에 번호·성명 칸이 있는 명단인지 확인해 주세요.');
  const noGrade = out.filter(r => !r.grade || !r.cls).length;
  if (noGrade) warnings.push(`${noGrade}명은 학년이나 반을 찾지 못했어요. 미리보기에서 확인해 주세요.`);
  return { rows: out, year, warnings };
}

// ─── 같은 학생 맞추기 ───────────────────────────────────────

export interface ExistingStudent {
  id: string; name: string; grade: string; cls: string; num: string;
  birthDate?: string; enrolled?: boolean; enrollStatus?: string;
}
/** auto: 확실히 같은 학생 / ask: 사용자가 골라야 함(options 중 하나 또는 새 학생) / new: 처음 보는 학생 */
export type RosterMatch =
  | { kind: 'auto'; id: string; by: 'birth' | 'prev' }
  | { kind: 'ask'; options: string[]; reason: string }
  | { kind: 'new' };

const sameName = (a: string, b: string) => a.replace(/\s/g, '') === b.replace(/\s/g, '');

// 생년월일이 같으면 같은 학생. 생년월일이 같은 사람이 여럿이거나, 한쪽에 생년월일이 없으면 사용자에게 묻는다.
// 생년월일이 없는 명단은 이전학적(작년 학년·반·번호)이 같으면 같은 학생으로 본다.
export function matchRoster(r: RosterRow, existing: ExistingStudent[]): RosterMatch {
  const cands = existing.filter(s => sameName(s.name, r.name));
  if (!cands.length) return { kind: 'new' };
  if (r.birthDate) {
    const same = cands.filter(s => s.birthDate === r.birthDate);
    if (same.length === 1) return { kind: 'auto', id: same[0].id, by: 'birth' };
    if (same.length > 1) return { kind: 'ask', options: same.map(s => s.id), reason: '이름·생년월일이 같은 학생이 여럿이에요' };
    const unknown = cands.filter(s => !s.birthDate);
    if (unknown.length) return { kind: 'ask', options: unknown.map(s => s.id), reason: '이름이 같은데 생년월일이 없는 학생이 있어요' };
    return { kind: 'new' }; // 이름만 같고 생년월일이 다르면 다른 학생
  }
  if (r.prev) {
    const byPrev = cands.filter(s => sameNo(s.grade, r.prev!.grade) && sameNo(s.cls, r.prev!.cls) && sameNo(s.num, r.prev!.num));
    if (byPrev.length === 1) return { kind: 'auto', id: byPrev[0].id, by: 'prev' };
  }
  return { kind: 'ask', options: cands.map(s => s.id), reason: '명단에 생년월일이 없어 같은 학생인지 알 수 없어요' };
}

/** ask일 때 미리 골라 둘 값: 후보가 하나면 그 학생, 여럿이면 학년이 맞는(같거나 1년 아래) 학생이 하나일 때만 */
export function defaultChoice(r: RosterRow, m: RosterMatch, existing: ExistingStudent[]): string {
  if (m.kind === 'auto') return m.id;
  if (m.kind === 'new') return 'new';
  if (m.options.length === 1) return m.options[0];
  const g = Number(r.grade);
  const near = m.options.filter(id => {
    const s = existing.find(e => e.id === id);
    return s && (Number(s.grade) === g || Number(s.grade) === g - 1);
  });
  return near.length === 1 ? near[0] : '';
}

/** 명단의 학년도 (없으면 날짜로 짐작: 9월부터는 다음 학년도 명단으로 본다). 졸업생은 이보다 1년 앞 학년도 졸업 */
export const rosterYearOf = (year: number | null, now = new Date()) =>
  year ?? (now.getMonth() >= 8 ? now.getFullYear() + 1 : now.getFullYear());
