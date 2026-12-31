// 점검: npx esbuild src/lib/studentLink.check.ts --bundle --platform=node | node
import { studentIdOf, belongsTo, ownerKey, sameNo, findDuplicateStudents, type LinkStudent } from './studentLink';
import { parseResidentId, findResidentIdColumn, parseBirthCell, parseStudentWorkbook } from './importStudentExcel';
import * as XLSX from 'xlsx';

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

// 번호 "07"과 "7"은 같은 학생 (빠른 추가는 "7", 불러오기는 "07"로 저장돼 왔다)
eq(sameNo('07', '7'), true, '07 = 7');
eq(sameNo('', '0'), false, '빈 값과 0은 다름');
eq(sameNo('', ''), true, '둘 다 빈 값');
eq(studentIdOf({ studentName: '김민수', grade: '3', classNum: '02', number: '05' }, students), 'b', '동명이인: 앞에 0이 붙어도 같은 번호');
const dups = findDuplicateStudents([
  { id: '1', grade: '3', cls: '1', num: '07', name: '박하나' },
  { id: '2', grade: '3', cls: '1', num: '7', name: '박하나' },
  { id: '3', grade: '3', cls: '1', num: '8', name: '박하나' },
  { id: '4', grade: '3', cls: '1', num: '7', name: '최둘' },
]);
eq(dups.length, 1, '중복 묶음 하나');
eq(dups[0].map(s => s.id).join(','), '1,2', '07과 7이 한 묶음');

// 주민번호: 엑셀이 숫자로 바꿔 앞 0이 빠진 12자리도 제대로 읽는다
eq(JSON.stringify(parseResidentId('040512-4123456')), JSON.stringify({ gender: '여', birthDate: '2004-05-12' }), '하이픈 있는 주민번호');
eq(JSON.stringify(parseResidentId('405124123456')), JSON.stringify({ gender: '여', birthDate: '2004-05-12' }), '앞 0이 빠진 12자리');
eq(JSON.stringify(parseResidentId('0405123')), JSON.stringify({ gender: '남', birthDate: '2004-05-12' }), '앞 7자리만');
eq(JSON.stringify(parseResidentId('041342-3')), JSON.stringify({ gender: null, birthDate: '' }), '13월이면 읽지 않음');

eq(findResidentIdColumn(['성명', '보호자 주민번호', '학생주민번호']), 2, '보호자 주민번호 열은 건너뜀');
eq(findResidentIdColumn(['성명', '주민등록번호']), 1, '주민등록번호');
eq(findResidentIdColumn(['학부모주민번호']), -1, '보호자 열뿐이면 못 찾음');
console.log('번호·중복·주민번호 점검 통과');

// 생년월일·성별 열이 따로 있는 파일
const B = (v: unknown) => parseBirthCell(v).birthDate;
eq(B('2004-05-12'), '2004-05-12', '하이픈 날짜');
eq(B('2004.5.12'), '2004-05-12', '점 날짜');
eq(B('20040512'), '2004-05-12', '8자리');
eq(B('040512'), '2004-05-12', '6자리');
eq(B(38119), '2004-05-12', '엑셀 날짜 칸');
eq(JSON.stringify(parseBirthCell('040512-4******')), JSON.stringify({ gender: '여', birthDate: '2004-05-12' }), '주민번호 앞자리 모양');
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
  ['학년', '반', '번호', '성명', '성별', '생년월일', '보호자 생년월일'],
  ['3', '1', '7', '박하나', '여자', '2016.5.12', '1980.1.1'],
  ['3', '1', '8', '최둘', '', '', ''],
]), '학생명단');
const res = parseStudentWorkbook(wb);
eq(res.students[0].birthDate, '2016-05-12', '파일: 생년월일 열(보호자 열 건너뜀)');
eq(res.students[0].gender, '여', '파일: 성별 열');
eq(res.students[0].genderRead, true, '파일: 성별 읽음 표시');
eq(res.students[1].genderRead, undefined, '파일: 성별 빈 칸이면 읽지 않음');
eq(res.syncableFields.includes('gender') && res.syncableFields.includes('birthDate' as never), true, '다시 불러오면 성별·생년월일 갱신');
console.log('생년월일·성별 열 점검 통과');
