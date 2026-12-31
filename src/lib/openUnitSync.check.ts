// 매번 다른 학생(#765) 출석부·명단 맞추기 확인: npx esbuild src/lib/openUnitSync.check.ts --bundle --platform=node | node
import { unitChange, openUnitSync, type ProgramRecord } from '../constants/program';

const eq = (a: unknown, b: unknown, m: string) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`); };
const base = { joinType: 'open', operationSessions: '3', sessionDates: [], participantStudentIds: ['m'], attendance: { m: [true] }, unitActivities: [] } as unknown as ProgramRecord;

// 1회차에 a·b → 명단에 더해지고 1회차 O
let p = { ...base, ...unitChange(base, { id: 'u1', date: '2026-03-05', content: 'x', participants: '', location: '', files: [], studentIds: ['a', 'b'] }).change } as ProgramRecord;
eq(p.participantStudentIds, ['m', 'a', 'b'], '추가');
eq(p.attendance.a, [true], 'a 1회차');
eq(p.unitActivities![0].slot, 0, 'slot');
eq(p.sessionDates[0], '03/05', '날짜');
// 2회차에 b만
p = { ...p, ...unitChange(p, { id: 'u2', date: '2026-03-12', content: 'y', participants: '', location: '', files: [], studentIds: ['b'] }).change } as ProgramRecord;
eq(p.attendance.b, [true, true], 'b 두 번');
// 1회차에서 a 빼기 → a는 출석도 다른 회차도 없으니 명단에서 빠짐, 직접 넣은 m은 그대로
p = { ...p, ...openUnitSync(p, p.unitActivities!.map(u => u.id === 'u1' ? { ...u, studentIds: ['b'] } : u)) } as ProgramRecord;
eq(p.participantStudentIds, ['m', 'b'], 'a 빠짐');
eq(p.attendance.a, [false], 'a O 지움');
// 2회차 줄 지우기 → b 2회차 O 지움, 1회차는 남아 명단 유지
p = { ...p, ...openUnitSync(p, p.unitActivities!.filter(u => u.id !== 'u2')) } as ProgramRecord;
eq(p.attendance.b, [true, false], 'b 2회차 지움');
eq(p.participantStudentIds, ['m', 'b'], 'b 남음');
// 같은 학생 계속 프로그램은 출석부·명단을 안 건드림
const fixed = unitChange({ ...base, joinType: undefined } as ProgramRecord, { id: 'u3', date: '2026-03-05', content: 'z', participants: '', location: '', files: [], studentIds: ['a'] }).change;
eq(fixed.participantStudentIds, undefined, 'fixed 명단 그대로');
// 선생님: 새로 고른 성인은 명단에 들어가고 그 회차 O, 빼면 O 지우고 명단에서도 빠짐
const t = { id: 'adult-t', name: '김선생', role: '담임' };
let q = { ...base, ...unitChange(base, { id: 'u1', date: '2026-03-05', content: 'x', participants: '', location: '', files: [], studentIds: [], adultIds: ['adult-t'] }, [t]).change } as ProgramRecord;
eq(q.adultParticipants, [t], '성인 명단');
eq(q.attendance['adult-t'], [true], '성인 O');
// 같은 선생님을 2회차에도 고르면(이미 명단에 있는 id 재사용) 한 사람에 O 두 개
const q2 = { ...q, ...unitChange(q, { id: 'u2', date: '2026-03-12', content: 'y', participants: '', location: '', files: [], studentIds: [], adultIds: ['adult-t'] }).change } as ProgramRecord;
eq(q2.adultParticipants, [t], '성인 한 명');
eq(q2.attendance['adult-t'], [true, true], '성인 O 두 개');
q = { ...q, ...openUnitSync(q, q.unitActivities!.map(u => ({ ...u, adultIds: [] }))) } as ProgramRecord;
eq(q.adultParticipants, [], '성인 빠짐');
console.log('openUnitSync ok');
