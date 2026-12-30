import type { ProgramRecord, ExpenseRow, BudgetItem } from '../constants/program';

export const UNCATEGORIZED_LABEL = '미분류';
export const MIGRATED_MEMO = '이전 입력(월 합계)';
export const MONTH_MEMO = '월 합계에서 입력';

// 지출은 '일' 없이 달까지만 적는다 (그 달에 얼마 썼는지만 보면 돼서). 날짜는 'YYYY-MM', 예전에 적은 'YYYY-MM-DD'도 달로만 읽는다.
// 학년도 year의 3~12월은 그해, 1·2월은 다음 해
export const ymOf = (year: string, month: string | number) => {
  const m = Number(month);
  return `${(parseInt(year) || new Date().getFullYear()) + (m <= 2 ? 1 : 0)}-${String(m).padStart(2, '0')}`;
};
export const monthOf = (date: string) => String(Number(date.slice(5, 7)));
const newRowId = () => `exp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

// 월 합계를 바로 고친다: 항목을 정한 지출은 그대로 두고, 차이만 그 달 미분류 지출로 맞춘다
// (12월에 교재 8만 원이 있는데 10만 원으로 고치면 미분류 2만 원이 생긴다). 항목을 정한 지출 합보다 적게는 못 줄인다
export const setMonthTotal = (p: ProgramRecord, month: string, total: number): ProgramRecord => {
  const rows = p.expenses ?? [];
  const inMonth = (r: ExpenseRow) => monthOf(r.date) === month;
  const fixed = rows.filter(r => inMonth(r) && r.itemId).reduce((s, r) => s + (r.amount || 0), 0);
  const loose = rows.filter(r => inMonth(r) && !r.itemId);
  let diff = Math.max(0, total - fixed) - loose.reduce((s, r) => s + (r.amount || 0), 0);
  let next = rows;
  if (diff > 0) {
    const last = loose[loose.length - 1];
    next = last ? rows.map(r => r === last ? { ...r, amount: r.amount + diff } : r)
      : [...rows, { id: newRowId(), date: ymOf(p.year, month), itemId: '', memo: MONTH_MEMO, amount: diff }];
  } else if (diff < 0) {
    // 줄일 때는 나중에 적은 미분류부터 줄이고, 0원이 된 줄은 뺀다
    const cut = new Map<ExpenseRow, number>();
    for (const r of [...loose].reverse()) { if (!diff) break; const take = Math.min(r.amount || 0, -diff); cut.set(r, (r.amount || 0) - take); diff += take; }
    next = rows.flatMap(r => cut.has(r) ? (cut.get(r)! ? [{ ...r, amount: cut.get(r)! }] : []) : [r]);
  }
  return { ...p, expenses: next, monthlyExpenses: monthlyFromExpenses(next) };
};

// 네트워크는 예전처럼 월 합계를 직접 적는다 (건별 내역 없음)
export const usesExpenseRows = (p: Pick<ProgramRecord, 'categoryId'>) => p.categoryId !== 'cat-network';

// 건별 내역 → 월 합계. 키는 월 숫자 문자열('3', '12', '1'), 0원인 달은 뺀다
export const monthlyFromExpenses = (rows: ExpenseRow[]): Record<string, string> => {
  const out: Record<string, number> = {};
  for (const r of rows) {
    const m = String(Number(r.date.slice(5, 7)));
    if (m !== '0' && m !== 'NaN') out[m] = (out[m] ?? 0) + (r.amount || 0);
  }
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v).map(([k, v]) => [k, String(v)]));
};

// 건별 내역이 없는(예전) 프로그램은 월마다 '미분류 · 이전 입력' 한 건으로 바꾼다. 화면에 띄울 때와
// 바뀐 게 있는지 비교할 때 둘 다 거쳐서, 열기만 해서는 '저장 안 함'이 되지 않는다. 저장하면 파일에 남는다.
// 날짜의 연도는 표시에 쓰지 않는다(월만 보인다): year가 3~12월, 1·2월은 다음 해.
export const withExpenses = (p: ProgramRecord): ProgramRecord => {
  if (!usesExpenseRows(p)) return p;
  const rows = p.expenses ?? Object.entries(p.monthlyExpenses ?? {})
    .map(([m, v]) => ({ m: Number(m), amount: parseFloat(v) || 0 }))
    .filter(x => x.amount && x.m >= 1 && x.m <= 12)
    .map(({ m, amount }, i): ExpenseRow => {
      return { id: `exp-mig-${p.id}-${i}`, date: ymOf(p.year, m), itemId: '', memo: MIGRATED_MEMO, amount };
    });
  return { ...p, expenses: rows, monthlyExpenses: monthlyFromExpenses(rows) };
};

// 집행액: 월 합계를 더한다 (네트워크도 같은 기준, 실적표·총괄표와 같다)
export const spentOf = (p: Pick<ProgramRecord, 'monthlyExpenses'>) =>
  Object.values(p.monthlyExpenses ?? {}).reduce((s, v) => s + (parseFloat(v) || 0), 0);

// 항목별 합계. 목록에 없는 항목(지운 것)은 미분류로 센다. 미분류는 쓴 게 있을 때만 맨 뒤에 붙는다
export const itemTotals = (programs: ProgramRecord[], items: BudgetItem[]) => {
  const known = new Set(items.map(i => i.id));
  const sum = new Map<string, { count: number; amount: number }>();
  for (const p of programs) for (const r of p.expenses ?? []) {
    const id = known.has(r.itemId) ? r.itemId : '';
    const cur = sum.get(id) ?? { count: 0, amount: 0 };
    sum.set(id, { count: cur.count + 1, amount: cur.amount + (r.amount || 0) });
  }
  const rows = items.map(i => ({ id: i.id, label: i.label, ...(sum.get(i.id) ?? { count: 0, amount: 0 }) }));
  const none = sum.get('');
  return none ? [...rows, { id: '', label: UNCATEGORIZED_LABEL, ...none }] : rows;
};