import { readData, writeData } from './storage';
import type { StaffEntry, TeacherRosterEntry } from '../types';

// 담임 외 교직원 명단 (교장, 교감 등). 학년도마다 직책·성함을 저장하고, 상담기록 이름 검색에 같이 나온다
export const DEFAULT_STAFF_ROLES = ['교장', '교감', '행정실장', '보건교사', '전문상담교사', '특수교사'];

const mine = (uid: string) => (e: StaffEntry) => e.userId === uid || e.userId === '';

export async function loadStaffRoster(uid: string): Promise<StaffEntry[]> {
  return (await readData<StaffEntry>('staffRoster.json')).filter(mine(uid));
}

// 한 학년도의 명단을 통째로 바꿔 저장한다 (직책 이름·순서·추가·삭제를 한 번에 반영)
export async function saveStaffYear(uid: string, year: number, rows: { role: string; name: string }[]): Promise<StaffEntry[]> {
  const all = await readData<StaffEntry>('staffRoster.json');
  const keep = all.filter(e => !(mine(uid)(e) && e.year === year));
  const fresh = rows.map((r, i) => ({ id: `st-${year}-${i}-${Math.random().toString(36).slice(2, 8)}`, userId: uid, year, role: r.role.trim(), name: r.name.trim(), order: i }));
  const next = [...keep, ...fresh];
  await writeData('staffRoster.json', next);
  return next.filter(mine(uid));
}

export interface StaffOption { id: string; name: string; detail: string; keys: string }

// 이름 검색용 교사 목록: 담임(학년도 명단, 없으면 가장 최근) + 교직원. detail은 '2학년 3반 담임' 또는 '교감'
export function staffOptions(homeroom: TeacherRosterEntry[], staff: StaffEntry[], year: number): StaffOption[] {
  const hrYear = [...new Set(homeroom.map(e => e.year))].filter(y => y <= year).sort((a, b) => b - a)[0];
  const hr = homeroom.filter(e => e.year === hrYear && e.teacher).map(e => {
    const detail = `${e.grade}학년 ${e.cls}반 담임`;
    return { id: `teacher:${e.id}`, name: e.teacher, detail, keys: `${e.teacher} ${detail} ${e.grade}-${e.cls}` };
  });
  const others = staffForYear(staff, year).rows.filter(e => e.name)
    .map(e => ({ id: `teacher:${e.id}`, name: e.name, detail: e.role, keys: `${e.name} ${e.role}` }));
  return [...hr, ...others];
}

// 그 학년도 명단, 없으면 그 전 학년도 중 가장 최근 명단 (작년 교장·교감은 대개 그대로라서)
export function staffForYear(roster: StaffEntry[], year: number): { rows: StaffEntry[]; fromYear: number | null } {
  const years = [...new Set(roster.map(e => e.year))].filter(y => y <= year).sort((a, b) => b - a);
  const fromYear = years[0] ?? null;
  return { rows: roster.filter(e => e.year === fromYear).sort((a, b) => a.order - b.order), fromYear };
}
