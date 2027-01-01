// 인수인계 로컬 데이터 옮기기 점검: node scripts/run-check.mjs src/lib/handover.check.ts
// (firebase는 쓰지 않는 부분만 점검하므로 빈 것으로 바꿔 끼운다)
const files: Record<string, any[]> = {};
(globalThis as any).window = {
  electron: {
    readData: async (f: string) => JSON.parse(JSON.stringify(files[f] ?? [])),
    writeData: async (f: string, d: any[]) => { files[f] = JSON.parse(JSON.stringify(d)); },
  },
};
const { reassignUserId, dropUntouchedSeed } = await import('./handover');

const eq = (a: unknown, b: unknown, msg: string) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) { console.error('실패:', msg, JSON.stringify(a), '!=', JSON.stringify(b)); process.exit(1); }
};

files['homeVisit.json'] = [{ id: 'v1', userId: 'A' }, { id: 'v2', userId: 'C' }];
files['processlog.json'] = [{ id: 'p1', userId: 'A' }];
files['reportNotes.json'] = [{ id: 'A|2026.3.1-2026.3.31', userId: 'A', resource: '메모' }];
files['teacherRoster.json'] = [{ id: 't1', userId: 'A' }, { id: 't2', userId: 'B' }];
files['staffRoster.json'] = [{ id: 's1', userId: 'A' }];
files['duty.json'] = [{ id: 'd1', userId: 'A' }];

await reassignUserId('A', 'tok');
await reassignUserId('tok', 'B');
eq(files['homeVisit.json'].map(r => r.userId), ['B', 'C'], '가정방문이 넘어감, 다른 사람 것은 그대로');
eq(files['processlog.json'][0].userId, 'B', '과정기록지가 넘어감');
eq(files['reportNotes.json'][0].id, 'B|2026.3.1-2026.3.31', '월 보고서 메모 id도 받는 사람으로');
eq(files['teacherRoster.json'].filter(r => r.userId === 'B').map(r => r.id), ['t2'], '받는 사람에게 담임 명단이 있으면 그대로');
eq(files['staffRoster.json'][0].userId, 'B', '받는 사람에게 없으면 설정도 넘어감');
eq(files['duty.json'][0].userId, 'A', '복무는 넘기지 않음');

// 취소: 숨겼다가 되돌리면 원래대로
files['counseling.json'] = [{ id: 'c1', userId: 'A' }];
await reassignUserId('A', 'tok2');
await reassignUserId('tok2', 'A');
eq(files['counseling.json'][0].userId, 'A', '취소하면 되돌아옴');

// 기본 "맞춤형 통합사례관리"가 두 개 되지 않게
files['programs.json'] = [
  { id: 'prog-seed-case-integrated-1', userId: 'B', participantStudentIds: [], sessionDates: ['', ''] },
  { id: 'prog-seed-case-integrated-2', userId: 'B', participantStudentIds: ['s1'] },
  { id: 'prog-seed-case-integrated-0', userId: 'B', participantStudentIds: [] },
  { id: 'prog-seed-case-integrated-9', userId: 'B', participantStudentIds: [] },
];
files['councils.json'] = [{ id: 'c', programId: 'prog-seed-case-integrated-9' }];
await dropUntouchedSeed('B', new Set(['prog-seed-case-integrated-0']));
eq(files['programs.json'].map(p => p.id), ['prog-seed-case-integrated-2', 'prog-seed-case-integrated-0', 'prog-seed-case-integrated-9'],
  '손대지 않은 받는 사람 쪽 것만 지움 (참여자·협의회가 있으면 남김)');

console.log('handover 점검 통과');
export {};
