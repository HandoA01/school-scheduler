// 학사일정 파싱 점검: npx esbuild src/lib/calendarParse.check.ts --bundle --platform=node | node
import assert from 'node:assert/strict';
import { parseRows, splitGrades, type Row } from './calendarParse';

const line = (...cells: string[]): Row => cells.map((text, i) => ({ text, x: i * 100 }));
const has = (rows: Row[], date: string, title: string, sep?: string) => {
  const ev = parseRows(rows, 2026, sep);
  assert.ok(ev.some(e => e.date === date && e.title === title), `${date} ${title} 없음: ${JSON.stringify(ev)}`);
  return ev;
};

// 목록형
has([line('3. 2.(월) 입학식 및 시업식')], '2026-03-02', '입학식 및 시업식');
has([line('2026.03.02 개학')], '2026-03-02', '개학');
has([line('3월 2일(월) 개학식')], '2026-03-02', '개학식');
has([line('1. 1.(금) 신정')], '2027-01-01', '신정');                                  // 1~2월은 다음 해
assert.equal(parseRows([line('1. 1.(금) 신정')], 2026)[0].holiday, true);
// 범위
const vac = has([line('7.21.~8.16. 여름방학')], '2026-08-01', '여름방학');
assert.equal(vac.length, 27);
// 한 줄에 여러 일정
const many = parseRows([line('3. 2.(월) 입학식 3. 5.(목) 진단평가')], 2026);
assert.deepEqual(many.map(e => e.date + e.title), ['2026-03-02입학식', '2026-03-05진단평가']);
// 표형 (월 칸 병합 → 아래 줄은 비어 있음, 요일이 따로 칸)
const table = parseRows([line('월', '일', '요일', '행사'), line('3월', '2', '월', '입학식'), line('', '10', '화', '학부모총회'), line('4월', '28~29', '화', '1차 정기고사')], 2026);
assert.deepEqual(table.map(e => `${e.date} ${e.title}`), ['2026-03-02 입학식', '2026-03-10 학부모총회', '2026-04-28 1차 정기고사', '2026-04-29 1차 정기고사']);
// 가로로 월 블록이 나뉜 양식 (OCR 단어 단위, x 좌표)
const ocr: Row[] = [
  [{ text: '3월', x: 120 }, { text: '(21일)', x: 160 }, { text: '4월', x: 330 }, { text: '5월', x: 540 }],
  [{ text: '1', x: 80 }, { text: '31절', x: 100 }, { text: '2', x: 290 }, { text: '동아리(5,6,7교시)', x: 310 }, { text: '1', x: 500 }, { text: '노동절', x: 520 }],
  [{ text: '16-17', x: 290 }, { text: '1학년', x: 330 }, { text: '진로체험', x: 370 }, { text: '29-1', x: 500 }, { text: '정기고사', x: 540 }],
];
const cols = parseRows(ocr, 2026, ' ');
for (const [d, t] of [['2026-03-01', '31절'], ['2026-04-02', '동아리(5,6,7교시)'], ['2026-05-01', '노동절'], ['2026-04-17', '진로체험'], ['2026-05-29', '정기고사'], ['2026-06-01', '정기고사']])
  assert.ok(cols.some(e => e.date === d && e.title === t), `${d} ${t}: ${JSON.stringify(cols)}`);
// 월 머리 하나를 못 읽어도(8월 빠짐) 간격으로 채운다
const gapCols = parseRows([
  [{ text: '7월', x: 100 }, { text: '9월', x: 500 }, { text: '10월', x: 700 }],
  [{ text: '15', x: 290 }, { text: '광복절', x: 310 }],
], 2026, ' ');
assert.ok(gapCols.some(e => e.date === '2026-08-15' && e.title === '광복절'), JSON.stringify(gapCols));
// 달력형: 날짜 줄 아래에 행사
has([line('3월'), line('1', '2', '3', '4', '5', '6', '7'), line('', '입학식', '', '', '', '', '')], '2026-03-02', '입학식');
// 달력형 첫 주(날짜 2개뿐)
has([line('2026년 5월'), line('', '', '', '', '', '1', '2'), line('', '', '', '', '', '노동절', '')], '2026-05-01', '노동절');
// 앞 줄의 달을 이어 씀: "3월 2(월)" 다음 줄 "27(금)"
has([line('3월 2(월)', '입학식'), line('27(금) 학부모총회')], '2026-03-27', '학부모총회');
// 학년 나누기
assert.deepEqual(splitGrades('2,3학년1차 지필평가'), { title: '1차 지필평가', grades: [2, 3] });
assert.deepEqual(splitGrades('1학년 진로체험(1~4교시)'), { title: '진로체험(1~4교시)', grades: [1] });
assert.deepEqual(splitGrades('1교시1,2학년자치(학급약속정하기) 3학년봉사'), { title: '1교시1,2학년자치(학급약속정하기) 3학년봉사', grades: [1, 2, 3] });
assert.deepEqual(splitGrades('5,6교시 과학의날(교과)'), { title: '5,6교시 과학의날(교과)', grades: [] });
// "5 | 3,10,17,24,31 스포츠" → 그 날들마다
const sports = parseRows([line('3월'), line('5', '3,10.17.24.31스포츠')], 2026);
assert.deepEqual(sports.map(e => e.date), ['2026-03-03', '2026-03-10', '2026-03-17', '2026-03-24', '2026-03-31']);
// 표가 바뀌면([]) 앞 표의 월 칸을 잊는다 (뒤 표가 앞 표 마지막 달로 들어가던 문제)
const after = parseRows([
  [{ text: '11월', x: 0 }, { text: '2027년 2월', x: 2100 }],
  [],
  line('3', '3', '화', '1', '학급약속정하기'),
], 2026);
assert.equal(after.length, 0, JSON.stringify(after));
// 범위처럼 보이는 교시("1~4교시")는 날짜가 아니다
has([line('8월'), line('25', '1~4교시 진로멘토링(1,2,3학년)')], '2026-08-25', '1~4교시 진로멘토링(1,2,3학년)');
// 띄어 쓴 "6 / 3"은 날짜가 아니다, 방학식은 쉬는 날이 아니다, 특수문자 점의 3‧1절
assert.equal(parseRows([line('5월'), line('8', '스포츠축제 자율6 / 3학년 봉사1')], 2026).length, 1);
assert.equal(parseRows([line('7. 20.(월) 방학식')], 2026)[0].holiday, false);
has([line('3월'), line('1', '3‧1절')], '2026-03-01', '3‧1절');
// 파일의 "2027학년도"가 선택한 학년도보다 우선, 학년도 밖 날짜는 버림
const y27 = parseRows([line('2027학년도 학사일정 2026.10.14. 수정'), line('3. 2.(화) 입학식')], 2026);
assert.deepEqual(y27.map(e => e.date), ['2027-03-02']);
// 숫자만 있는 줄, "5,6,7교시"의 숫자는 일정이 아니다
assert.equal(parseRows([line('3월'), line('8 9 10 11 12 13 14')], 2026).length, 0);
console.log('calendarParse OK');
