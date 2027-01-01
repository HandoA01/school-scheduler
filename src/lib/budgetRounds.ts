import type { ProgramRecord } from '../constants/program';

// 추경: 회차마다 바뀐 프로그램만 '바뀐 뒤 예산'을 적는다 (안 바뀐 프로그램은 비워 둠 = 앞 회차 그대로).
// 예: 사제동행 본예산 120 → 1차 150 → 2차 100. 추경은 돈을 프로그램끼리 옮기는 것이라 회차마다 증감 합이 0이어야 한다.
// budget(최종 예산)은 여기서만 다시 계산해 둔다 (실적표·총괄표·집행률은 지금처럼 budget만 읽으면 된다)
const num = (v?: string) => parseFloat(v || '') || 0;

export const baseOf = (p: ProgramRecord) => num(p.baseBudget ?? p.budget);
export const changesOf = (p: ProgramRecord) => p.budgetChanges ?? [];
export const hasChanges = (p: ProgramRecord) => changesOf(p).length > 0;
/** round 회차에 적은 예산 (안 적었으면 undefined) */
export const valueAt = (p: ProgramRecord, round: number) => changesOf(p).find(c => c.round === round)?.value;
/** round 회차까지 반영한 예산 (0 = 본예산) */
export const budgetAfter = (p: ProgramRecord, round: number) =>
  [...changesOf(p)].filter(c => c.round <= round).sort((a, b) => b.round - a.round)[0]?.value ?? baseOf(p);
/** round 회차에서 늘거나 준 금액 */
export const deltaAt = (p: ProgramRecord, round: number) => {
  const v = valueAt(p, round);
  return v === undefined ? 0 : v - budgetAfter(p, round - 1);
};
/** 이 프로그램들에 적힌 가장 늦은 추경 회차 (없으면 0) */
export const lastRound = (ps: ProgramRecord[]) => Math.max(0, ...ps.flatMap(p => changesOf(p).map(c => c.round)));
/** 예산이 바뀐 흐름 '120,000 → 150,000 → 100,000' */
export const historyOf = (p: ProgramRecord) =>
  [baseOf(p), ...[...changesOf(p)].sort((a, b) => a.round - b.round).map(c => c.value)].map(n => n.toLocaleString()).join(' → ');

const withRounds = (p: ProgramRecord, base: number, rows: { round: number; value: number }[]): ProgramRecord => {
  if (!rows.length) return { ...p, budget: base ? String(base) : '', baseBudget: undefined, budgetChanges: undefined };
  const next = { ...p, baseBudget: String(base), budgetChanges: [...rows].sort((a, b) => a.round - b.round) };
  return { ...next, budget: String(budgetAfter(next, Infinity)) };
};

export const setBase = (p: ProgramRecord, v: string) => withRounds(p, Number(v.replace(/[^0-9]/g, '')) || 0, changesOf(p));

/** round 회차 예산을 적는다. 칸을 비우면(null) 그 회차는 '안 바뀜' */
export const setRound = (p: ProgramRecord, round: number, value: number | null) =>
  withRounds(p, baseOf(p), [...changesOf(p).filter(c => c.round !== round), ...(value === null ? [] : [{ round, value }])]);

/** 빈 회차 칸을 지우면 뒤 회차 번호를 하나씩 당긴다 */
export const dropRound = (p: ProgramRecord, round: number) =>
  hasChanges(p) ? withRounds(p, baseOf(p), changesOf(p).filter(c => c.round !== round).map(c => c.round > round ? { ...c, round: c.round - 1 } : c)) : p;

/** 작년 같은 프로그램: 복사해 만든 원본, 없으면 작년의 같은 구분·같은 이름 */
export const lastYearOf = (p: ProgramRecord, all: ProgramRecord[]) => {
  const prev = String(Number(p.year) - 1);
  const key = (s: string) => (s || '').replace(/\s+/g, '');
  return (p.copiedFrom ? all.find(q => q.id === p.copiedFrom) : undefined)
    ?? all.find(q => q.year === prev && q.categoryId === p.categoryId && key(q.name) === key(p.name));
};
