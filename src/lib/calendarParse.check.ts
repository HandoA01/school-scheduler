// 학사일정 파싱 점검: npx esbuild src/lib/calendarParse.check.ts --bundle --platform=node | node
import assert from 'node:assert/strict';
import { parseRows, type Row } from './calendarParse';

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
for (const [d, t] of [['2026-03-01', '31절'], ['2026-04-02', '동아리(5,6,7교시)'], ['2026-05-01', '노동절'], ['2026-04-17', '1학년 진로체험'], ['2026-05-29', '정기고사'], ['2026-06-01', '정기고사']])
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
// 숫자만 있는 줄, "5,6,7교시"의 숫자는 일정이 아니다
assert.equal(parseRows([line('3월'), line('8 9 10 11 12 13 14')], 2026).length, 0);
console.log('calendarParse OK');
