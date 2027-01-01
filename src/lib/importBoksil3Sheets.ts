import * as XLSX from 'xlsx';
import type { CaseConferenceRecord, Student } from '../types';
import type { CouncilRecord } from '../constants/program';
import { EMPTY_COUNCIL, COUNCIL_RESULT_OPTIONS } from '../constants/program';
import type { ResourceRecord, ServiceCategory } from '../constants/resource';
import { EMPTY_RESOURCE_FORM } from '../constants/resource';
import { norm, cell, zeroBlank, toYmd, findInRoster } from './importCounselingExcel';

// 복실이3 파일의 협의회·자원연계 시트를 읽는다 (상담일지 시트는 importCounselingExcel).
// 분류 맞추기는 선생님께 확인 전 임시: 사례회의는 사례회의 기록으로, 대응투자는 금전지원, 구분 빈칸은 기타 지원.

export interface ImportRow<T> { rowNo: number; duplicate: boolean; include: boolean; rec: T; label: string }

// 머리글 줄을 찾아 열 번호를 돌려준다. 머리글은 줄바꿈·괄호 설명이 붙어 있어 앞부분으로 맞춘다
function sheetRows(wb: XLSX.WorkBook, must: string[]) {
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '', raw: true });
    const h = aoa.findIndex(r => must.every(m => r.some(c => norm(c).startsWith(m))));
    if (h === -1) continue;
    const head = aoa[h].map(norm);
    const col = (n: string) => head.findIndex(c => c.startsWith(n));
    return { aoa, h, col };
  }
  return null;
}
const at = (r: unknown[], i: number) => (i === -1 ? '' : r[i]);

// ─── 협의회 ───
const MAJOR: Record<string, string> = { 교내_협의회: '교내', 교내협의회: '교내', 교외_협의회: '교외', 교외협의회: '교외', 공동사업: '공동' };
const MIDDLE: Record<string, string> = { 공동사업회의: '공동사업협의회', 기관장: '기관장협의회' };
const CASE_KIND: Record<string, CaseConferenceRecord['kind']> = { 수퍼비전: '슈퍼비전', 슈퍼비전: '슈퍼비전', 교내사례회의: '교내 사례회의', 통합사례회의: '통합 사례회의' };
export const councilKey = (r: { date: string; topic: string }) => `${r.date}|${r.topic.replace(/\s/g, '')}`;

export interface CouncilImport {
  councils: ImportRow<Omit<CouncilRecord, 'id'>>[];
  cases: ImportRow<Omit<CaseConferenceRecord, 'id' | 'userId'>>[];
  skipped: number;
}
export function parseCouncilSheet(wb: XLSX.WorkBook, existing: { date: string; topic: string }[], existingCases: { date: string; topic: string }[]): CouncilImport | null {
  const s = sheetRows(wb, ['날짜', '대분류', '소분류']);
  if (!s) return null;
  const C = { date: s.col('날짜'), major: s.col('대분류'), minor: s.col('소분류'), topic: s.col('회의내용'), result: s.col('회의결과'), people: s.col('관련자'), note: s.col('비고') };
  const keys = new Set(existing.map(councilKey)), caseKeys = new Set(existingCases.map(councilKey));
  const out: CouncilImport = { councils: [], cases: [], skipped: 0 };
  s.aoa.slice(s.h + 1).forEach((r, i) => {
    const topic = cell(at(r, C.topic)), date = toYmd(at(r, C.date));
    if (!topic && !cell(at(r, C.date))) return;
    const major = norm(at(r, C.major)), minor = norm(at(r, C.minor));
    const result = cell(at(r, C.result)), people = cell(at(r, C.people)), note = cell(at(r, C.note));
    const rowNo = s.h + 2 + i;
    if (major === '사례회의' && CASE_KIND[minor] && date) {
      const rec = { date, kind: CASE_KIND[minor], sub: '', subjectStudentId: '', participantStudentIds: [], participantAdults: people ? people.split(/[,，、]\s*/).filter(Boolean) : [], topic, location: '', method: '', content: topic, result, extra1: '', extra2: '', note };
      const duplicate = caseKeys.has(councilKey(rec)); // 이미 있는 기록만 (파일 안의 같은 줄은 그대로)
      out.cases.push({ rowNo, duplicate, include: !duplicate, rec, label: rec.kind });
      return;
    }
    const m = MAJOR[major];
    if (!m || !date) { out.skipped++; return; }
    const isOption = COUNCIL_RESULT_OPTIONS.includes(result);
    const rec = { ...EMPTY_COUNCIL(), date, majorCategory: m, minorCategory: MIDDLE[minor] ?? minor, topic, participants: people,
      content: [topic, result && !isOption ? `(회의결과) ${result}` : ''].filter(Boolean).join('\n'), results: isOption ? [result] : [], note };
    const duplicate = keys.has(councilKey(rec));
    out.councils.push({ rowNo, duplicate, include: !duplicate, rec, label: `${m} · ${rec.minorCategory}` });
  });
  return out;
}

// ─── 자원연계 ───
const SERVICE: Record<string, { cat: ServiceCategory; item?: string }> = {
  장학금: { cat: '금전지원', item: '장학금' }, 현금: { cat: '금전지원' }, 대응투자: { cat: '금전지원' },
  물품: { cat: '물품지원' }, 서비스: { cat: '프로그램 지원' },
};
const LINKED: Record<string, ResourceRecord['linked']> = { O: '선정', o: '선정', X: '탈락', x: '탈락', 심사중: '심사중' };
export const resourceKey = (r: { appliedDate: string; grade: string; cls: string; name: string; orgName: string; content: string }) =>
  [r.appliedDate, r.grade, r.cls, r.name, r.orgName, r.content.replace(/\s/g, '')].join('|');

export function parseResourceSheet(wb: XLSX.WorkBook, students: Student[], existing: ResourceRecord[]): { rows: ImportRow<Omit<ResourceRecord, 'id' | 'userId'>>[]; skipped: number } | null {
  const s = sheetRows(wb, ['신청날짜', '지원기관']);
  if (!s) return null;
  const c = (n: string) => s.col(n);
  const C = { date: c('신청날짜'), grade: c('학년'), cls: c('반'), name: c('이름'), family: c('가정형태'), linked: c('선정여부'), announce: c('결과발표일'), pay: c('지급일'),
    kind: c('구분'), org: c('지원기관'), content: c('지원내용'), amount: c('금액'), period: c('지원기간'), by: c('추천자'), note: c('비고') };
  const keys = new Set(existing.map(resourceKey));
  const rows: ImportRow<Omit<ResourceRecord, 'id' | 'userId'>>[] = [];
  let skipped = 0, prev = { date: '', org: '' };
  s.aoa.slice(s.h + 1).forEach((r, i) => {
    const org = cell(at(r, C.org)), content = cell(at(r, C.content));
    if (!org && !content) return;
    // 한 사업에 여러 학생을 신청하면 둘째 줄부터 신청날짜를 비워 둔다: 바로 위 줄과 지원기관이 같으면 그 날짜를 쓴다
    const appliedDate = toYmd(at(r, C.date)) || (org && org === prev.org ? prev.date : '');
    if (!appliedDate) { skipped++; return; }
    prev = { date: appliedDate, org };
    const grade = zeroBlank(at(r, C.grade)), cls = zeroBlank(at(r, C.cls)), name = cell(at(r, C.name));
    const st = name ? findInRoster(students, name, grade, cls) : undefined;
    const svc = SERVICE[norm(at(r, C.kind))] ?? { cat: '기타 지원' as ServiceCategory };
    const announceRaw = at(r, C.announce), announceDate = toYmd(announceRaw);
    const amountRaw = cell(at(r, C.amount)), amountNum = /^[\d,]+원?$/.test(amountRaw) ? amountRaw.replace(/\D/g, '') : '';
    const extra = (label: string, v: string) => (v ? `${label}: ${v}` : '');
    const rec = {
      ...EMPTY_RESOURCE_FORM(), studentId: st?.id ?? '', grade, cls, name,
      serviceCategory: svc.cat, serviceCategories: [svc.cat], serviceItems: svc.item ? [svc.item] : [],
      orgName: org, content, appliedDate, announceDate, linked: LINKED[cell(at(r, C.linked))] ?? '', amount: amountNum,
      note: [cell(at(r, C.note)), extra('구분', svc.cat === '기타 지원' ? cell(at(r, C.kind)) : ''), extra('금액', amountNum ? '' : amountRaw),
        extra('지원기간', cell(at(r, C.period))), extra('추천자', cell(at(r, C.by))), extra('가정형태', cell(at(r, C.family))),
        extra('결과발표일', announceDate ? '' : cell(announceRaw)), extra('지급일', cell(at(r, C.pay)))].filter(Boolean).join('\n'),
    };
    const duplicate = keys.has(resourceKey(rec)); // 한 사업에 같은 반 학생 여럿이면 이름 없이는 똑같아 보여서 파일 안 중복은 보지 않는다
    rows.push({ rowNo: s.h + 2 + i, duplicate, include: !duplicate, rec, label: svc.cat });
  });
  return { rows, skipped };
}
