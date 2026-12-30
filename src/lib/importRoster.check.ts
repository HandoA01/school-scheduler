// 반편성·학급 명부 읽기 점검: npx esbuild src/lib/importRoster.check.ts --bundle --platform=node | node
import assert from 'node:assert';
import { parseRoster, normalizeBirth, matchRoster, defaultChoice, rosterYearOf, type ExistingStudent } from './importRoster';
import type { Row } from './calendarParse';

// 엑셀·한글처럼 칸 번호가 있는 표 (x = 열 × 100)
const grid = (aoa: string[][]): Row[] => aoa.map(r => r.map((text, i) => ({ text, x: i * 100 })));

// 1) 반편성내역[배정반기준]: 머리글이 두 줄(이전학적 아래 학년·반·번호), 기준성적 '-' 칸은 버린다
const ban = parseRoster(grid([
  ['', '', '', '반편성내역[배정반기준]'],
  ['2026학년도  2학년'],
  ['학년', '반', '번호', '성명', '생년월일', '성별', '기준성적', '이전학적', '', ''],
  ['', '', '', '', '', '', '', '학년', '반', '번호'],
  ['2학년', '2', '1', 'JIN SHILYU', '2012.05.19.', '남', '-', '1학년', '2', '2'],
  ['2학년', '2', '2', '김하나', '2012.03.01.', '여', '-', '1학년', '4', '11'],
]));
assert.equal(ban.year, 2026);
assert.equal(ban.rows.length, 2);
assert.deepEqual(ban.rows[0], { grade: '2', cls: '2', num: '01', name: 'JIN SHILYU', birthDate: '2012-05-19', gender: '남', prev: { grade: '1', cls: '2', num: '02' } });
assert.deepEqual(ban.rows[1].prev, { grade: '1', cls: '4', num: '11' });

// 2) 학급 명부: 학년·반은 제목에서, 생년월일은 6자리
const cls = parseRoster(grid([
  ['2026학년도 ( 1 )학년 (1)반 명부'],
  ['', '', '', '담임교사: 박수진'],
  ['번호', '성명', '생년월일', '성별', '비고'],
  ['1', '김', '190826', '남', ''],
  ['2', '김', '190222', '남', ''],
  [],
  ['2026학년도 ( 1 )학년 (2)반 명부'],
  ['번호', '성명', '생년월일', '성별', '비고'],
  ['1', '이', '190425', '여', '전입'],
]));
assert.equal(cls.rows.length, 3);
assert.deepEqual(cls.rows[0], { grade: '1', cls: '1', num: '01', name: '김', birthDate: '2019-08-26', gender: '남' });
assert.equal(cls.rows[2].cls, '2');
assert.equal(cls.rows[2].gender, '여');

// 3) 예전 반편성내역 양식: 이전반 → 진급학적 (성명이 두 번, 앞쪽이 이전)
const old = parseRoster(grid([
  ['학년', '반', '번호', '성명', '학년', '반', '번호', '성명'],
  ['1', '3', '5', '박가', '2', '1', '7', '박가'],
]));
assert.equal(old.rows[0].grade, '2');
assert.deepEqual(old.rows[0].prev, { grade: '1', cls: '3', num: '05' });

// 4) 생년월일 없는 명단 + PDF처럼 x가 머리글과 조금 어긋난 칸
const pdf = parseRoster([
  [{ text: '2학년 3반', x: 10 }],
  [{ text: '번호', x: 20 }, { text: '이름', x: 80 }, { text: '성별', x: 160 }],
  [{ text: '1', x: 24 }, { text: '최다', x: 76 }, { text: '여', x: 165 }],
]);
assert.deepEqual(pdf.rows[0], { grade: '2', cls: '3', num: '01', name: '최다', birthDate: '', gender: '여' });

// 생년월일 형식
assert.equal(normalizeBirth('2012-5-9'), '2012-05-09');
assert.equal(normalizeBirth('20120509'), '2012-05-09');
assert.equal(normalizeBirth('990101', new Date(2026, 0, 1)), '1999-01-01');
assert.equal(normalizeBirth('-'), '');

// 같은 학생 맞추기
const ex: ExistingStudent[] = [
  { id: 'a', name: 'JIN SHILYU', grade: '1', cls: '2', num: '02', birthDate: '2012-05-19' },
  { id: 'b', name: '김하나', grade: '1', cls: '4', num: '11' },              // 생년월일 없음
  { id: 'c', name: '최다', grade: '1', cls: '3', num: '01' },
  { id: 'd', name: '최다', grade: '2', cls: '1', num: '09' },
];
assert.deepEqual(matchRoster(ban.rows[0], ex), { kind: 'auto', id: 'a', by: 'birth' });
const b = matchRoster(ban.rows[1], ex);                                       // 생년월일이 없는 같은 이름 → 묻기
assert.equal(b.kind, 'ask');
assert.equal(defaultChoice(ban.rows[1], b, ex), 'b');                        // 후보 하나면 미리 골라 둔다
assert.deepEqual(matchRoster({ ...ban.rows[0], birthDate: '2013-01-01' }, ex), { kind: 'new' }); // 생년월일이 다르면 다른 학생
assert.deepEqual(matchRoster({ ...pdf.rows[0], prev: { grade: '1', cls: '3', num: '01' } }, ex), { kind: 'auto', id: 'c', by: 'prev' });
const two = matchRoster(pdf.rows[0], ex);                                     // 이름만 같은 학생 둘 → 묻기
assert.equal(two.kind, 'ask');
assert.equal(defaultChoice(pdf.rows[0], two, ex), '');                       // 학년(2)이 맞는 사람이 c(1학년), d(2학년) 둘이라 못 고른다
assert.deepEqual(matchRoster({ ...pdf.rows[0], name: '없는이' }, ex), { kind: 'new' });

assert.equal(rosterYearOf(null, new Date(2026, 11, 31)), 2027);
assert.equal(rosterYearOf(null, new Date(2027, 1, 10)), 2027);
assert.equal(rosterYearOf(2026), 2026);
console.log('importRoster ok');
