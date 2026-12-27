// 점검: npx esbuild src/lib/programExpense.check.ts --bundle --platform=node | node
import assert from 'node:assert/strict';
import { withExpenses, monthlyFromExpenses, itemTotals, spentOf, MIGRATED_MEMO } from './programExpense';
import type { ProgramRecord } from '../constants/program';

const base = { id: 'p1', categoryId: 'cat-program', year: '2026', monthlyExpenses: { '4': '50000', '1': '7000', '5': '', '6': '0' } } as unknown as ProgramRecord;

// 예전 월 합계 → 달마다 미분류 한 건, 1·2월은 다음 해, 빈 달·0원은 뺀다
const m = withExpenses(base);
assert.deepEqual(m.expenses!.map(r => [r.date, r.amount, r.itemId, r.memo]), [
  ['2027-01-01', 7000, '', MIGRATED_MEMO],
  ['2026-04-01', 50000, '', MIGRATED_MEMO],
]);
assert.deepEqual(m.monthlyExpenses, { '1': '7000', '4': '50000' });
// 두 번 거쳐도 같다 (열기만 해서는 바뀐 게 없어야 한다)
assert.deepEqual(withExpenses(m), m);

// 같은 달은 더해지고, 날짜 없는 줄은 빠진다
assert.deepEqual(monthlyFromExpenses([
  { id: 'a', date: '2026-04-03', itemId: 'x', memo: '', amount: 1000 },
  { id: 'b', date: '2026-04-20', itemId: '', memo: '', amount: 2500 },
  { id: 'c', date: '2026-11-01', itemId: '', memo: '', amount: 0 },
  { id: 'd', date: '', itemId: '', memo: '', amount: 999 },
]), { '4': '3500' });

// 네트워크는 건드리지 않는다
const net = { ...base, categoryId: 'cat-network' } as ProgramRecord;
assert.equal(withExpenses(net), net);

// 항목별 합계: 지운 항목은 미분류로, 쓰지 않은 항목도 0으로 보인다
const items = [{ id: 'i1', userId: 'u', label: '강사비' }, { id: 'i2', userId: 'u', label: '간식비' }];
const withRows = { ...base, expenses: [
  { id: 'a', date: '2026-04-03', itemId: 'i1', memo: '', amount: 1000 },
  { id: 'b', date: '2026-04-04', itemId: 'gone', memo: '', amount: 300 },
  { id: 'c', date: '2026-05-04', itemId: '', memo: '', amount: 200 },
] } as ProgramRecord;
assert.deepEqual(itemTotals([withRows], items).map(r => [r.label, r.count, r.amount]), [['강사비', 1, 1000], ['간식비', 0, 0], ['미분류', 2, 500]]);
assert.equal(spentOf(m), 57000);

console.log('programExpense 점검 통과');
