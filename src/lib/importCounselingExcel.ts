import * as XLSX from 'xlsx';
import type { CounselingRecord, HomeVisitRecord, Student } from '../types';
import { EMPTY_COUNSELING_FORM } from '../constants/counseling';
import { EMPTY_HOME_VISIT_FORM } from '../constants/homeVisit';

// 상담일지 엑셀(복실이3 양식: 날짜·학년·반·이름·관계·기타관계자·방법구분·동행자·상담내용·비고)을 읽는다.
// 방법구분이 '가정방문'인 줄은 가정방문 기록으로 따로 돌린다.

export interface ParsedCounselRow {
  rowNo: number;           // 엑셀 줄 번호 (미리보기 표시용)
  isVisit: boolean;
  duplicate: boolean;      // 이미 복실이에 있는 기록
  notInRoster: boolean;    // 이름이 있는데 그 학년·반 명단에서 못 찾은 학생
  include: boolean;        // 가져올지 (미리보기에서 체크로 뺄 수 있다. 이미 있는 기록은 처음에 빠져 있다)
  edited?: boolean;        // 미리보기에서 고친 줄
  visitType: HomeVisitRecord['visitType'];  // 가정방문 줄만 쓴다
  counsel: Omit<CounselingRecord, 'id' | 'userId'>;
  relationRaw: string;     // 엑셀의 관계 원문 (가정방문 면담대상으로 쓴다)
  companion: string;
}

export const norm = (v: unknown) => String(v ?? '').replace(/\s/g, '');
export const cell = (v: unknown) => String(v ?? '').trim();
export const zeroBlank = (v: unknown) => { const s = cell(v); return s === '0' ? '' : s; };

// 엑셀 날짜(숫자) 또는 2024.03.28 / 2024-3-28 같은 글자 → YYYY-MM-DD
export function toYmd(v: unknown): string {
  if (typeof v === 'number') {
    const d = XLSX.SSF.parse_date_code(v);
    return d ? `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}` : '';
  }
  const m = cell(v).match(/^(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
}

const RELATION_MAP: Record<string, string> = {
  학생: '학생본인', 학생본인: '학생본인', 본인: '학생본인',
  모: '보호자', 부: '보호자', 조모: '보호자', 조부: '보호자', 보호자: '보호자', 부모: '보호자',
  담임교사: '교사', 담임: '교사', 교직원: '교사', 교사: '교사',
  유관기관: '유관기관', 기관: '유관기관', 기타: '기타',
};
const METHOD_MAP: Record<string, string> = {
  전화: '전화', 전화상담: '전화', 내방: '대면', '내방(대면)': '대면', 대면상담: '대면', 대면: '대면',
  메신저: '교내메신저', 교내메신저: '교내메신저', 카카오톡: '카카오톡', e알리미: 'e알리미', 이메일: 'E-mail', 화상: '화상',
};
export const HOME_VISIT_METHOD = '가정방문';

// 같은 기록인지: 날짜 + 학년·반·이름 + 내용
export const counselKey = (r: { date: string; grade: string; classNum: string; studentName: string; content: string }) =>
  [r.date, r.grade, r.classNum, r.studentName, r.content.replace(/\s/g, '')].join('|');
export const visitKey = (r: { date: string; grade: string; classNum: string; studentName: string }) =>
  [r.date, r.grade, r.classNum, r.studentName].join('|');
const personKey = (r: { grade: string; classNum: string; studentName: string }) => `${r.grade}|${r.classNum}|${r.studentName}`;

// 그 기록의 학년·반에 이 이름의 학생이 있었는지: 학생마다 학년별로 적어 둔 반(gradeData)과 지금 학년·반으로 본다.
// 한 학생은 한 학년을 보통 한 해만 다니므로, 학년·반이 맞으면 그 해 명단에 있던 학생으로 본다 (졸업생도 학년별 반 기록으로 찾는다)
type RosterStudent = Student & { gradeData?: Record<number, { class: number | null; number: number | null }> };
export function findInRoster(students: Student[], name: string, grade: string, classNum: string): { id: string; num: string; enrolled: boolean } | undefined {
  for (const st of students as RosterStudent[]) {
    if (st.name !== name || !grade) continue;
    const gd = st.gradeData?.[Number(grade)];
    const cls = gd?.class != null ? String(gd.class) : String(st.grade) === grade ? String(st.cls) : null;
    if (cls === null || (classNum && cls !== classNum)) continue;
    const num = gd?.number != null ? String(gd.number) : String(st.grade) === grade ? String(st.num ?? '') : '';
    return { id: st.id, num, enrolled: st.enrolled !== false };
  }
  return undefined;
}

export interface CounselImportResult { rows: ParsedCounselRow[]; warnings: string[] }

export function parseCounselingWorkbook(
  wb: XLSX.WorkBook, students: Student[], existing: CounselingRecord[], existingVisits: HomeVisitRecord[],
): CounselImportResult {
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '', raw: true });
    const h = aoa.findIndex(r => r.some(c => norm(c) === '날짜') && r.some(c => norm(c) === '상담내용'));
    if (h === -1) continue;
    const head = aoa[h].map(norm);
    const col = (...names: string[]) => head.findIndex(c => names.includes(c));
    const C = {
      date: col('날짜', '상담일', '상담일자'), grade: col('학년'), cls: col('반'), num: col('번호'), name: col('이름', '성명'),
      rel: col('관계'), relEtc: col('기타관계자'), method: col('방법구분', '상담방법', '방법'), comp: col('동행자'),
      content: col('상담내용'), note: col('비고'),
    };
    const at = (r: unknown[], i: number) => (i === -1 ? '' : r[i]);

    const counselKeys = new Set(existing.map(counselKey));
    const visitKeys = new Set(existingVisits.map(visitKey));
    const rows: ParsedCounselRow[] = [];
    let badDate = 0;

    aoa.slice(h + 1).forEach((r, i) => {
      const content = cell(at(r, C.content));
      const rawDate = at(r, C.date);
      if (!content && !cell(rawDate)) return;
      const date = toYmd(rawDate);
      if (!date) { badDate++; return; }
      const grade = zeroBlank(at(r, C.grade)), classNum = zeroBlank(at(r, C.cls)), studentName = cell(at(r, C.name));
      const s = studentName ? findInRoster(students, studentName, grade, classNum) : undefined;
      const relationRaw = cell(at(r, C.rel)), relEtc = cell(at(r, C.relEtc));
      const relation = RELATION_MAP[norm(relationRaw)] ?? (relationRaw ? '기타' : '');
      // 관계 원문(모·조모·담임교사 등)은 분류와 다르면 대상상세에 남긴다
      const detail = [relationRaw !== relation && relation !== '학생본인' ? relationRaw : '', relEtc].filter(Boolean).join(' ');
      const methodRaw = cell(at(r, C.method));
      const isVisit = norm(methodRaw) === HOME_VISIT_METHOD;
      const counsel: Omit<CounselingRecord, 'id' | 'userId'> = {
        ...EMPTY_COUNSELING_FORM, date, grade, classNum, studentName,
        number: s ? s.num : zeroBlank(at(r, C.num)),
        relations: relation ? [relation] : [], targetDetail: detail,
        method: isVisit ? HOME_VISIT_METHOD : METHOD_MAP[norm(methodRaw)] ?? methodRaw,
        content, note: cell(at(r, C.note)), enrolled: s ? s.enrolled !== false : true,
      };
      // 파일 안에서 같은 줄이 두 번 있어도 한 번만 넣는다
      const keys = isVisit ? visitKeys : counselKeys, key = isVisit ? visitKey(counsel) : counselKey(counsel);
      const duplicate = keys.has(key);
      keys.add(key);
      rows.push({ rowNo: h + 2 + i, isVisit, duplicate, notInRoster: !!studentName && !s, include: !duplicate, visitType: '초기방문', counsel, relationRaw, companion: zeroBlank(at(r, C.comp)) });
    });
    // 그 학생의 첫 가정방문(복실이에 있는 기록 포함)은 초기방문, 그다음부터 재방문. 이름이 없으면 같은 학생인지 몰라 초기방문
    const seen = new Set(existingVisits.map(personKey));
    [...rows].filter(r => r.isVisit && r.counsel.studentName).sort((a, b) => a.counsel.date.localeCompare(b.counsel.date))
      .forEach(r => { const k = personKey(r.counsel); r.visitType = seen.has(k) ? '재방문' : '초기방문'; seen.add(k); });
    const warnings = badDate ? [`날짜를 읽지 못한 ${badDate}줄은 뺐어요.`] : [];
    return { rows, warnings };
  }
  return { rows: [], warnings: ['"날짜"와 "상담내용" 머리글이 있는 시트를 찾지 못했어요. 상담일지 양식인지 확인해 주세요.'] };
}

// 미리보기에서 줄을 고친 뒤 다시 판단: 학생 번호·재학 상태, 명단에 있는지, 이미 있는 기록인지 (파일 안 중복은 처음 읽을 때만 본다)
export interface RecheckContext { students: Student[]; existing: CounselingRecord[]; existingVisits: HomeVisitRecord[] }
export function recheckRow(r: ParsedCounselRow, ctx: RecheckContext): ParsedCounselRow {
  const c = r.counsel;
  const s = c.studentName ? findInRoster(ctx.students, c.studentName, c.grade, c.classNum) : undefined;
  const duplicate = r.isVisit ? ctx.existingVisits.some(v => visitKey(v) === visitKey(c)) : ctx.existing.some(e => counselKey(e) === counselKey(c));
  return {
    ...r, duplicate, notInRoster: !!c.studentName && !s, include: duplicate ? false : r.duplicate ? true : r.include,
    counsel: { ...c, number: s ? s.num : c.number, enrolled: s ? s.enrolled : c.enrolled },
  };
}

const VISIT_TARGET: Record<string, string> = { 학생: '학생', 모: '모', 부: '부', 조모: '조모', 조부: '조부' };

export function toHomeVisit(r: ParsedCounselRow, id: string, userId: string): HomeVisitRecord {
  const c = r.counsel;
  const target = VISIT_TARGET[norm(r.relationRaw)];
  return {
    ...EMPTY_HOME_VISIT_FORM, id, userId,
    visitType: r.visitType,
    studentName: c.studentName, grade: c.grade, classNum: c.classNum, number: c.number, date: c.date,
    purpose: [c.content, c.note && `(비고) ${c.note}`].filter(Boolean).join('\n'),
    interviewTargets: r.relationRaw ? [target ?? '기타'] : [],
    interviewTargetOther: !target && r.relationRaw ? [r.relationRaw, c.targetDetail].filter(Boolean).join(' ') : '',
    companionCount: r.companion, enrolled: c.enrolled,
  };
}
