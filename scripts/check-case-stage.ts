// 실행: npx tsx scripts/check-case-stage.ts
import assert from 'node:assert';
import { autoCaseStage, caseStageOf, caseStateOf } from '../src/lib/caseStage';
const z = { processLogs: 0, monitorings: 0 };
assert.equal(autoCaseStage(undefined, z), '등록');
assert.equal(autoCaseStage({ assessDate: '2026-03-02' }, z), '사정');
assert.equal(autoCaseStage({ planGoals: [{ shortGoal: '출석', actionPlan: '', agency: '', cycle: '' }] }, z), '계획');
assert.equal(autoCaseStage({}, { processLogs: 1, monitorings: 0 }), '실행');
assert.equal(autoCaseStage({}, { processLogs: 1, monitorings: 1 }), '평가');
assert.equal(autoCaseStage({ caseStatus: '종  결' }, { processLogs: 1, monitorings: 1 }), '종결');
assert.equal(caseStageOf({ caseStageOverride: '계획' }, z), '계획');
assert.equal(caseStageOf({ caseStageOverride: '이상한값' }, z), '등록');
assert.deepEqual(['등록', '사정', '계획', '실행', '평가', '종결'].map(s => caseStateOf(s as never)), ['대기', '대기', '진행중', '진행중', '진행중', '완료']);
console.log('caseStage ok');
