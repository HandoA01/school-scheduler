// 점검: node scripts/run-check.mjs src/lib/budgetRounds.check.ts
import assert from 'node:assert/strict';
import { setBase, setRound, budgetAfter, deltaAt, baseOf, valueAt, lastRound, historyOf, lastYearOf, hasChanges, dropRound } from './budgetRounds';
import type { ProgramRecord } from '../constants/program';

const prog = (id: string, budget: string) => ({ id, categoryId: 'cat-program', name: id, year: '2026', budget } as unknown as ProgramRecord);
const p0 = prog('사제동행', '120000');

// 추경 전: 본예산 = budget, 본예산을 고치면 budget만 바뀐다
assert.equal(baseOf(p0), 120000);
assert.equal(setBase(p0, '1,000').budget, '1000');
assert.equal(setBase(p0, '1,000').baseBudget, undefined);
assert.equal(setBase(p0, '').budget, '');

// 120 → 1차 150 → 2차 100
let p = setRound(p0, 1, 150000);
p = setRound(p, 2, 100000);
assert.equal(p.budget, '100000');
assert.equal(baseOf(p), 120000);
assert.deepEqual([0, 1, 2].map(r => budgetAfter(p, r)), [120000, 150000, 100000]);
assert.deepEqual([1, 2].map(r => deltaAt(p, r)), [30000, -50000]);
assert.equal(historyOf(p), '120,000 → 150,000 → 100,000');
assert.equal(lastRound([p0, p]), 2);

// 1차를 비우고 2차만 있으면: 1차는 본예산 그대로, 2차 증감은 본예산 기준
const skip = setRound(p, 1, null);
assert.equal(valueAt(skip, 1), undefined);
assert.equal(budgetAfter(skip, 1), 120000);
assert.equal(deltaAt(skip, 2), -20000);
assert.equal(skip.budget, '100000');

// 앞 회차를 고쳐도 뒤 회차에 적은 예산은 그대로 (적은 숫자 = 그 회차 뒤 예산)
assert.equal(setRound(p, 1, 200000).budget, '100000');
// 본예산을 고쳐도 최종 예산은 마지막 회차 그대로, 1차 증감만 바뀐다
assert.equal(setBase(p, '100000').budget, '100000');
assert.equal(deltaAt(setBase(p, '100000'), 1), 50000);

// 0원도 바뀐 예산 (교내 협의회 0 → 10 → 0)
const c = setRound(setRound(prog('교내', '0'), 1, 10000), 2, 0);
assert.equal(c.budget, '0');
assert.equal(deltaAt(c, 2), -10000);

// 회차를 다 비우면 추경 전 모양으로
const back = setRound(setRound(p, 1, null), 2, null);
assert.equal(hasChanges(back), false);
assert.equal(back.budget, '120000');
assert.equal(back.baseBudget, undefined);

// 빈 2차를 지우면 3차가 2차로
const gap = setRound(setRound(p, 1, 150000), 3, 90000);
assert.deepEqual(dropRound(gap, 2).budgetChanges, [{ round: 1, value: 150000 }, { round: 2, value: 90000 }]);
assert.equal(dropRound(gap, 2).budget, '90000');
assert.equal(dropRound(p0, 1), p0);

// 작년 프로그램: 복사 원본 우선, 없으면 작년 같은 구분·이름(띄어쓰기 무시)
const last = { ...p, id: 'old', year: '2025', name: '독서교실' } as ProgramRecord;
const other = { ...p, id: 'x', year: '2025', name: '다른 이름' } as ProgramRecord;
const now = { ...p0, name: '독서 교실' } as ProgramRecord;
assert.equal(lastYearOf(now, [last, other])?.id, 'old');
assert.equal(lastYearOf({ ...now, copiedFrom: 'x' } as ProgramRecord, [last, other])?.id, 'x');
assert.equal(lastYearOf({ ...now, categoryId: 'cat-case' } as ProgramRecord, [last, other]), undefined);

console.log('budgetRounds 점검 통과');
