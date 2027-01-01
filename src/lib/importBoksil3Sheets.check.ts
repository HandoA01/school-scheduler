import * as XLSX from 'xlsx';
import { parseCouncilSheet, parseResourceSheet } from './importBoksil3Sheets';
const eq = (a: unknown, b: unknown, m: string) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`); };
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
  ['', '날짜', '대분류', '소분류', '회의내용 요약', '회의결과', '관련자', '비고'],
  ['', '2025.03.04', '교외_협의회', '공동사업회의', '사업 회의', '학생지원', '가, 나', ''],
  ['', '2025.03.05', '사례회의', '수퍼비전', '슈퍼비전 받음', '방향 정함', '다', ''],
  ['', '2025.03.06', '이상한', '없음', '모름', '', '', ''],
  ['', '2025.03.04', '교외_협의회', '공동사업회의', '사업 회의', '', '', ''],
]), '협의회');
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
  ['', '2026 지원금액'],
  ['', '신청날짜', '학년', '반', '이름', '가정형태', '선정\n여부', '결과\n발표일', '지급일', '구분\n(장학금/물품)', '지원기관\n(후원처)', '지원내용', '금액 & 환산금액', '지원기간', '추천자', '비고\n예1) ...'],
  ['', '2025.04.01', 1, 2, '', '한부모', 'O', '25.11.25', '', '장학금', '재단', '장학금', 500000, '1회', '담당', ''],
  ['', '2025.04.02', 0, 0, '', '', 'X', '', '', '대응투자', '기관', '물품비', '월 10만원', '', '', '메모'],
  ['', '2025.04.03', 2, 1, '', '', '', '', '', '', '기관2', '지원', '', '', '', ''],
  ['', '', 2, 2, '', '', '', '', '', '', '기관2', '지원', '', '', '', ''],
  ['', '', 2, 3, '', '', '', '', '', '', '기관3', '지원', '', '', '', ''],
]), '자원연계');
const c = parseCouncilSheet(wb, [], [])!;
eq(c.councils.length, 2, 'councils'); eq(c.councils[1].duplicate, false, 'in-file same row kept');
eq([c.councils[0].rec.majorCategory, c.councils[0].rec.minorCategory, c.councils[0].rec.results], ['교외', '공동사업협의회', ['학생지원']], 'council map');
eq([c.cases[0].rec.kind, c.cases[0].rec.result, c.cases[0].rec.participantAdults], ['슈퍼비전', '방향 정함', ['다']], 'case map');
eq(c.skipped, 1, 'skipped unknown');
eq(parseCouncilSheet(wb, [{ date: '2025-03-04', topic: '사업 회의' }], [])!.councils[0].duplicate, true, 'existing dup');
const r = parseResourceSheet(wb, [], [])!;
eq(r.rows.length, 4, 'resources'); eq([r.rows[3].rec.appliedDate, r.skipped], ['2025-04-03', 1], 'fill date from row above (same org only)');
const [a, b, d] = r.rows.map(x => x.rec);
eq([a.serviceCategory, a.serviceItems, a.linked, a.amount, a.announceDate, a.grade], ['금전지원', ['장학금'], '선정', '500000', '', '1'], 'scholarship');
eq(a.note.includes('결과발표일: 25.11.25') && a.note.includes('지원기간: 1회') && a.note.includes('가정형태: 한부모'), true, 'note extras');
eq([b.serviceCategory, b.linked, b.amount, b.grade, b.note.includes('금액: 월 10만원')], ['금전지원', '탈락', '', '', true], 'matching fund');
eq([d.serviceCategory, d.linked], ['기타 지원', ''], 'blank kind');
console.log('importBoksil3Sheets ok');
