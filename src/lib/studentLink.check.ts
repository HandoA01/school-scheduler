// 점검: npx esbuild src/lib/studentLink.check.ts --bundle --platform=node | node
import { studentIdOf, belongsTo, ownerKey, type LinkStudent } from './studentLink';

const eq = (a: unknown, b: unknown, m: string) => { if (a !== b) throw new Error(`${m}: ${String(a)} !== ${String(b)}`); };

const students: LinkStudent[] = [
  { id: 'a', name: '김민수', grade: '3', cls: '1', num: '5', gradeData: { 2: { class: 2, number: 7 }, 3: { class: 1, number: 5 } } },
  { id: 'b', name: '김민수', grade: '3', cls: '2', num: '5' },
  { id: 'c', name: '이지은', grade: '4', cls: '1', num: '3' },
];

eq(studentIdOf({ studentName: '이지은' }, students), 'c', '이름 하나면 그 학생');
eq(studentIdOf({ studentName: '이지은', grade: '3' }, students), 'c', '학년이 달라도(작년 기록) 이름 하나면 그 학생');
eq(studentIdOf({ studentName: '없는학생' }, students), null, '명단에 없으면 없음');
eq(studentIdOf({ studentName: '김민수', grade: '3', classNum: '2', number: '5' }, students), 'b', '동명이인: 학년+반+번호');
eq(studentIdOf({ studentName: '김민수', grade: '3', number: '5' }, students), null, '동명이인: 번호만 같으면 못 가림');
eq(studentIdOf({ studentName: '김민수', grade: '2', classNum: '2', number: '7' }, students), 'a', '동명이인: 지난 학년 gradeData');
eq(studentIdOf({ studentName: '김민수', grade: '3', classNum: '1' }, students), 'a', '동명이인: 번호 없으면 반으로');
eq(studentIdOf({ studentName: '김민수' }, students), null, '동명이인: 학년 없으면 정하지 않음');
eq(studentIdOf({ studentId: 'b', studentName: '옛이름' }, students), 'b', 'studentId가 있으면 이름이 달라도 그 학생');
eq(studentIdOf({ studentId: 'zz', studentName: '이지은' }, students), 'c', '명단에 없는 id면 이름으로 다시 찾음');
eq(belongsTo({ studentName: '김민수', grade: '3', classNum: '2', number: '5' }, 'a', students), false, '동명이인 섞이지 않음');
eq(ownerKey({ studentId: 'b', studentName: '옛이름' }, students), ownerKey({ studentName: '김민수', grade: '3', classNum: '2', number: '5' }, students), '새 기록과 예전 기록이 한 묶음')
eq(ownerKey({ studentName: '없는학생', grade: '1', classNum: '1' }, students), 'nm:없는학생|1|1', '명단에 없으면 이름 묶음')

console.log('studentLink 점검 통과');
