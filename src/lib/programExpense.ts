import type { ProgramRecord, ExpenseRow } from '../constants/program';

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
