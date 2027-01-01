import { readData } from './storage';
import { isCaseManaged } from '../constants/student';
import { computeHouseholdQualLabel } from './householdQual';
import type { Category, CounselingRecord, Student } from '../types';
import type { CouncilRecord } from '../constants/program';
import { serviceCategoriesOf, type ResourceRecord } from '../constants/resource';

// 달력에 자동으로 세어 보여주는 항목 — 직접 입력한 일정(schedules.json)과 별개로
// 상담일지, 협의회, 자원연계(현물=후원물품)에 입력한 기록에서 뽑는다.
export interface AutoEvent { id: string; date: string; category: Category; title: string }

// 기록의 날짜는 "YYYY.MM.DD"(날짜 선택기 형식)이고, 달력은 "YYYY-MM-DD"를 쓴다
const toCalendarDate = (raw: string | undefined): string | null => {
  const m = (raw ?? '').trim().match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null;
};

const mine = <T extends { userId?: string }>(all: T[], uid: string) => all.filter(r => r.userId === uid || r.userId === '');

export async function loadAutoEvents(uid: string): Promise<AutoEvent[]> {
  const [counseling, councils, resources] = await Promise.all([
    readData<CounselingRecord>('counseling.json'),
    readData<CouncilRecord & { userId?: string }>('councils.json'),
    readData<ResourceRecord>('resources.json'),
  ]);
  const out: AutoEvent[] = [];
  const push = (id: string, raw: string | undefined, category: Category, title: string) => {
    const date = toCalendarDate(raw);
    if (date) out.push({ id, date, category, title });
  };
  mine(counseling, uid).forEach(r => push(`c-${r.id}`, r.date, 'counseling', `${r.studentName} 상담`));
  mine(councils, uid).forEach(r => push(`m-${r.id}`, r.date, 'meeting', r.topic || '협의회'));
  mine(resources, uid).filter(r => serviceCategoriesOf(r).includes('물품지원'))
    .forEach(r => push(`d-${r.id}`, r.appliedDate, 'donation', [r.orgName, r.content].filter(Boolean).join(' ') || '현물 지원'));
  return out;
}

// ─── 지원 대상 학생 생일 ───────────────────────────────────
// 가구자격이 '일반'이 아니거나 현재 학년에 사례관리인 학생(전학·졸업 제외)의 생일. 해마다 같은 날 달력에 보인다
export interface Birthday { month: number; day: number; name: string }

interface StudentRow {
  id: string; userId?: string; name?: string; birthDate?: string; grade?: string; currentGrade?: number;
  enrolled?: boolean; enrollStatus?: string; gradeData?: Record<number, { role?: string; caseManagement?: boolean }>;
}

export async function loadCaseBirthdays(uid: string): Promise<Birthday[]> {
  const all = await readData<StudentRow>('students.json');
  // 같은 학생이 공용('')과 내 것으로 둘 다 있으면 내 것을 쓴다 (studentStats와 같은 규칙)
  const byId = new Map<string, StudentRow>();
  for (const s of mine(all, uid)) if (!byId.has(s.id) || s.userId === uid) byId.set(s.id, s);
  const out: Birthday[] = [];
  for (const s of byId.values()) {
    const status = s.enrollStatus ?? (s.enrolled === false ? '전학' : '재학');
    if (status === '전학' || status === '졸업') continue;
    const cased = isCaseManaged(s.gradeData?.[s.currentGrade ?? (Number(s.grade) || 1)]);
    if (!cased && computeHouseholdQualLabel(s as unknown as Student) === '일반') continue;
    const d = (s.birthDate ?? '').replace(/\D/g, '');
    if (d.length !== 8 || !s.name) continue;
    out.push({ month: +d.slice(4, 6), day: +d.slice(6, 8), name: s.name });
  }
  return out;
}

// 그 날짜(YYYY-MM-DD)가 생일인 학생들. 2월 29일생은 평년엔 2월 28일에
export function birthdaysOn(list: Birthday[], date: string): Birthday[] {
  const [y, m, d] = date.split('-').map(Number);
  const leap = new Date(y, 1, 29).getDate() === 29;
  return list.filter(b => b.month === m && (b.day === d || (!leap && b.month === 2 && b.day === 29 && d === 28)));
}
