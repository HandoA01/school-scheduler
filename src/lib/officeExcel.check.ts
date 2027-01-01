// 점검: npx esbuild src/lib/officeExcel.check.ts --bundle --platform=node --loader:.xlsx=file --outdir=.check --log-level=error && node .check/officeExcel.check.js
// 전체 파일은 선생님 프로그램(app.py build_xlsx)과 같은 데이터로 만들어 414칸을 비교했다(#654). 여기선 칸 바꾸기와 집계 칸만 본다
import assert from 'node:assert/strict';
import { setCell, excelCells } from './officeExcel';
import { defaultSettings, type OfficeActivity } from './officeReport';

const xml = '<row r="9"><c r="A9" s="28"/><c r="A16" s="28"/><c r="D9" s="30"><f>SUM(A9:C9)</f><v>0</v></c></row>';
assert.equal(setCell(xml, 'A9', 20), '<row r="9"><c r="A9" s="28"><v>20</v></c><c r="A16" s="28"/><c r="D9" s="30"><f>SUM(A9:C9)</f><v>0</v></c></row>');
assert.ok(setCell(xml, 'D9', 37).includes('<f>SUM(A9:C9)</f><v>37</v>'));            // 수식 유지
assert.ok(setCell(xml, 'A16', '가<나>').includes('t="inlineStr"><is><t xml:space="preserve">가&lt;나&gt;</t>'));

const a = (date: string, type: OfficeActivity['type'], name: string, schools: string[], orgs: string[], count: number): OfficeActivity => ({ id: date + name, userId: 'u', date, type, name, schools, orgs, count });
const list = [a('2026.03.02', 'consult', '컨설팅', ['가나초', '다라중'], [], 2), a('2026.05.11', 'joint', '공동', ['가나초'], ['복지관'], 3),
  a('2026.06.11', 'joint', '공동', ['가나초등학교', '마바초'], [], 1), a('2026.12.20', 'consult', '기간 밖', ['사아초'], [], 5)];
const s = { ...defaultSettings('u'), schoolsBiz: '20', schoolsLinked: '5', schoolsHope: '12' };
const c = excelCells(list, s, { start: '2026.01.01', end: '2026.12.01' });
assert.deepEqual([c.E9, c.F9, c.A16, c.B16, c.C16, c.D9, c.L9], [2, 2, 2, 1, 1, 37, 2]); // 공동사업은 활동명 1건, 가나초=가나초등학교, 12.20은 기간 밖
console.log('officeExcel 점검 통과');
