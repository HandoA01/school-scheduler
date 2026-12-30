import * as XLSX from 'xlsx';
import type { Student } from '../types';
import { isWelfare, type ProgramRecord } from '../constants/program';
import { UNCATEGORIZED_LABEL } from './programExpense';

// 프로그램 엑셀저장: 기본정보·월별 지출 시트 + 참여자·회기 출석 시트 + 지출 내역 시트(네트워크는 건별 내역이 없어 빠진다)
// 기본 화면(프로그램 상세)과 컬러 사업 총괄표가 같이 쓴다
export function exportProgramExcel(p: ProgramRecord, participants: Student[], items: { id: string; label: string }[]) {
  const months = ['3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '1', '2'];
  const info: (string | number)[][] = [
    ['프로그램명', p.name], ['구분', p.division], ['연도', p.year],
    ['운영기간', p.operationPeriod], ['운영회기', p.operationSessions],
    ['강사', p.instructor], ['강사 연락처', p.instructorContact], ['강사비', p.instructorFee],
    ['예산', Number(p.budget) || 0], ['메모', p.memo], [],
    ['월', '지출액'], ...months.map(m => [`${m}월`, Number(p.monthlyExpenses?.[m]) || 0]),
  ];
  const dates = p.sessionDates ?? [];
  const mark = (id: string) => dates.map((_, i) => (p.attendance?.[id]?.[i] ? 'O' : ''));
  const people: (string | number)[][] = [
    ['구분', '학년', '반', '번호', '이름', ...dates.map((d, i) => d || `${i + 1}회기`)],
    ...participants.map(s => [isWelfare(s) ? '대상' : '일반', s.grade, s.cls, s.num, s.name, ...mark(s.id)]),
    ...(p.adultParticipants ?? []).map(a => ['성인', '', '', '', a.role ? `${a.name}(${a.role})` : a.name, ...mark(a.id)]),
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(info), '기본정보');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(people), '참여자·출석');
  if (p.expenses) {
    const label = (id: string) => items.find(i => i.id === id)?.label ?? UNCATEGORIZED_LABEL;
    const rows = [...p.expenses].sort((a, b) => a.date.localeCompare(b.date));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
      ['날짜', '항목', '내용', '금액'],
      ...rows.map(r => [r.date, label(r.itemId), r.memo, r.amount]),
      ['합계', '', '', rows.reduce((s, r) => s + (r.amount || 0), 0)],
    ]), '지출 내역');
  }
  XLSX.writeFile(wb, `프로그램_${(p.name || '이름없음').replace(/[\\/:*?"<>|]/g, '_')}.xlsx`);
}
