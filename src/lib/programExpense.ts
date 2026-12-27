import type { ProgramRecord, ExpenseRow, BudgetItem } from '../constants/program';

export const UNCATEGORIZED_LABEL = '미분류';
export const MIGRATED_MEMO = '이전 입력(월 합계)';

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
// 날짜의 연도는 표시에 쓰지 않는다(월.일만 보인다): year가 3~12월, 1·2월은 다음 해.
export const withExpenses = (p: ProgramRecord): ProgramRecord => {
  if (!usesExpenseRows(p)) return p;
  const rows = p.expenses ?? Object.entries(p.monthlyExpenses ?? {})
    .map(([m, v]) => ({ m: Number(m), amount: parseFloat(v) || 0 }))
    .filter(x => x.amount && x.m >= 1 && x.m <= 12)
    .map(({ m, amount }, i): ExpenseRow => {
      const y = (parseInt(p.year) || new Date().getFullYear()) + (m <= 2 ? 1 : 0);
      return { id: `exp-mig-${p.id}-${i}`, date: `${y}-${String(m).padStart(2, '0')}-01`, itemId: '', memo: MIGRATED_MEMO, amount };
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