// 상담일지 엑셀 불러오기 점검: npx esbuild src/lib/importCounselingExcel.check.ts --bundle --platform=node | node
import assert from 'node:assert';
import * as XLSX from 'xlsx';
import { readWorkbook } from './readWorkbook';
import { parseCounselingWorkbook, toHomeVisit, findInRoster, recheckRow } from './importCounselingExcel';
import type { Student } from '../types';

const aoa = [
  ['상담 현황'],
  [],
  ['', '날짜', '학년', '반', '이름', '관계', '기타\n관계자', '방법\n구분', '동행자', '상담내용', '비고'],
  ['', 45383, 1, 2, '가나', '모', '', '전화상담', 0, '첫 상담', ''],
  ['', 45390, 1, 2, '가나', '모', '', '가정방문', 1, '두 번째 방문', '메모'],
  ['', 45385, 1, 2, '가나', '학생', '', '가정방문', 0, '첫 방문', ''],
  ['', 45386, 0, 0, '', '담임교사', '', 'e알리미', '', '안내', ''],
  ['', 45383, 1, 2, '가나', '모', '', '전화', 0, '첫 상담', ''], // 같은 줄
  ['', '날짜 아님', 1, 2, '', '', '', '', '', '내용', ''],
];
const ws = XLSX.utils.aoa_to_sheet(aoa);
const wbIn = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wbIn, ws, '상담일지');
const bytes: Uint8Array = XLSX.write(wbIn, { type: 'array', bookType: 'xlsx', bookSST: true }) as Uint8Array;

// 한셀처럼 글자 서식에 hs: 태그가 든 파일도 같은 내용으로 읽혀야 한다
const zip = XLSX.CFB.read(new Uint8Array(bytes), { type: 'array' });
const dec = new TextDecoder(), enc = new TextEncoder();
for (const f of zip.FileIndex) {
  if (f.name.endsWith('sharedStrings.xml'))
    f.content = enc.encode(dec.decode(f.content).replace('<si><t>상담 현황</t></si>', '<si><r><rPr><hs:size val="10"/></rPr><t>상담 현황</t></r></si>'));
}
const hancell: ArrayBuffer = new Uint8Array(XLSX.CFB.write(zip, { fileType: 'zip', type: 'array' })).buffer;

assert.ok(!XLSX.read(hancell, { type: 'array' }).Sheets['상담일지'], '한셀식 파일은 그냥 읽으면 비어 있어야 점검이 된다');

const student = { id: 's1', name: '가나', grade: '1', cls: '2', num: '7', enrolled: true } as Student;
for (const buf of [new Uint8Array(bytes).buffer, hancell]) {
  const { rows, warnings } = parseCounselingWorkbook(readWorkbook(buf), [student], [], []);
  assert.equal(rows.length, 5);
  assert.deepEqual(warnings, ['날짜를 읽지 못한 1줄은 뺐어요.']);
  const [c1, v2, v1, alarm, dup] = rows;
  assert.equal(c1.counsel.date, '2024-04-01');
  assert.deepEqual(c1.counsel.relations, ['보호자']);
  assert.equal(c1.counsel.targetDetail, '모');
  assert.equal(c1.counsel.method, '전화');
  assert.equal(c1.counsel.number, '7');
  assert.equal(alarm.counsel.method, 'e알리미');
  assert.equal(alarm.counsel.grade, '');
  assert.equal(dup.duplicate, false); // 파일 안의 같은 줄은 그대로 넣는다(이미 있는 기록만 건너뜀)
  // 날짜가 빠른 방문이 초기방문
  assert.equal(v1.visitType, '초기방문');
  assert.equal(v2.visitType, '재방문');
  const hv = toHomeVisit(v2, 'x', 'u');
  assert.deepEqual(hv.interviewTargets, ['모']);
  assert.equal(hv.purpose, '두 번째 방문\n(비고) 메모');
  assert.equal(hv.companionCount, '1');
}
// 복실이에 이미 가정방문이 있으면 첫 줄도 재방문
const again = parseCounselingWorkbook(readWorkbook(new Uint8Array(bytes).buffer), [student], [],
  [{ studentName: '가나', grade: '1', classNum: '2', date: '2023-01-01' } as never]);
assert.equal(again.rows[2].visitType, '재방문');
// 명단: 지금 3학년인 학생도 1학년 때 반(gradeData)으로 찾는다. 학년·반이 다르면 명단에 없음
const senior = { name: '다라', grade: '3', cls: '4', num: '9', enrolled: true, gradeData: { 1: { class: 2, number: 5 } } } as unknown as Student;
assert.deepEqual((({ id, ...x }) => x)(findInRoster([senior], '다라', '1', '2')!), { num: '5', enrolled: true });
assert.deepEqual((({ id, ...x }) => x)(findInRoster([senior], '다라', '3', '4')!), { num: '9', enrolled: true });
assert.equal(findInRoster([senior], '다라', '1', '3'), undefined);
assert.equal(findInRoster([senior], '다라', '2', '1'), undefined);
const off = parseCounselingWorkbook(readWorkbook(new Uint8Array(bytes).buffer), [senior], [], []);
assert.equal(off.rows[0].notInRoster, true);  // '가나'는 명단에 없다
assert.equal(off.rows[3].notInRoster, false); // 이름 없는 줄은 표시하지 않는다
// 미리보기에서 고치기: 이름을 명단의 학생으로 고치면 배지가 사라지고 번호가 들어간다. 이미 있는 기록과 같아지면 빠진다
const ctx = { students: [senior], existing: [{ ...off.rows[0].counsel, studentName: '다라', grade: '1', classNum: '2', id: 'e', userId: 'u' }], existingVisits: [] };
assert.equal(off.rows[0].include, true);
const fixed = recheckRow({ ...off.rows[0], counsel: { ...off.rows[0].counsel, studentName: '다라' } }, ctx);
assert.equal(fixed.notInRoster, false);
assert.equal(fixed.counsel.number, '5');
assert.equal(fixed.duplicate, true);
assert.equal(fixed.include, false);
const changed = recheckRow({ ...fixed, counsel: { ...fixed.counsel, content: '다른 내용' } }, ctx);
assert.equal(changed.duplicate, false);
assert.equal(changed.include, true);
console.log('importCounselingExcel ok');
