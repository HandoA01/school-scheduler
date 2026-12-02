import { readData, writeData } from './storage';
import type { GradeInfo, TeacherRosterEntry } from '../types';

// 학교(사용자) 공용 담임교사 명단 - 연도/학년/반 조합마다 담임 성명 하나를 저장해두고,
// 학생세부정보에서 학년.반을 입력하면 여기서 자동으로 담임을 채워준다.

export async function loadTeacherRoster(uid: string): Promise<TeacherRosterEntry[]> {
  const all = await readData<TeacherRosterEntry>('teacherRoster.json');
  return all.filter(e => e.userId === uid || e.userId === '');
}

export async function upsertTeacherRosterEntry(
  uid: string, year: number, grade: number, cls: number, teacher: string
): Promise<TeacherRosterEntry[]> {
  const all = await readData<TeacherRosterEntry>('teacherRoster.json');
  const existing = all.find(e => (e.userId === uid || e.userId === '') && e.year === year && e.grade === grade && e.cls === cls);
  const entry: TeacherRosterEntry = { id: existing?.id ?? `tr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, userId: uid, year, grade, cls, teacher };
  const next = [...all.filter(e => e.id !== entry.id), entry];
  await writeData('teacherRoster.json', next);
  return next.filter(e => e.userId === uid || e.userId === '');
}

// 나이스에서 불러온 반 중 명단에 없는 반만 빈 이름으로 추가한다 (이미 있는 반·이름은 그대로). 추가한 수를 돌려준다
export async function addTeacherRosterClasses(
  uid: string, year: number, classes: { grade: number; cls: number }[]
): Promise<{ roster: TeacherRosterEntry[]; added: number }> {
  const all = await readData<TeacherRosterEntry>('teacherRoster.json');
  const mine = (e: TeacherRosterEntry) => e.userId === uid || e.userId === '';
  const fresh = classes
    .filter(c => !all.some(e => mine(e) && e.year === year && e.grade === c.grade && e.cls === c.cls))
    .map((c, i) => ({ id: `tr-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`, userId: uid, year, grade: c.grade, cls: c.cls, teacher: '' }));
  const next = [...all, ...fresh];
  if (fresh.length) await writeData('teacherRoster.json', next);
  return { roster: next.filter(mine), added: fresh.length };
}

export async function deleteTeacherRosterEntry(
  uid: string, year: number, grade: number, cls: number
): Promise<TeacherRosterEntry[]> {
  const all = await readData<TeacherRosterEntry>('teacherRoster.json');
  const next = all.filter(e => !((e.userId === uid || e.userId === '') && e.year === year && e.grade === grade && e.cls === cls));
  await writeData('teacherRoster.json', next);
  return next.filter(e => e.userId === uid || e.userId === '');
}

export function findTeacherInRoster(roster: TeacherRosterEntry[], year: number, grade: number, cls: number): string {
  return roster.find(e => e.year === year && e.grade === grade && e.cls === cls)?.teacher ?? '';
}

// 학년·반은 있는데 담임교사가 비어 있는 (예전에 등록된) 학생의 gradeData를,
// 담임교사 명단에서 찾은 값으로 소급해서 메워준다. 반 입력 시점엔 명단이 없었던
// 학생도 이후 명단만 채우면 세부정보를 열 때 자동 반영되게 하기 위함.
export function backfillGradeTeachers(
  gradeData: Record<number, GradeInfo> | undefined,
  roster: TeacherRosterEntry[],
  gradeYear: (grade: number) => number,
): { gradeData: Record<number, GradeInfo>; changed: boolean } {
  const next: Record<number, GradeInfo> = { ...(gradeData ?? {}) };
  let changed = false;
  for (const [key, info] of Object.entries(next)) {
    const g = Number(key);
    if (info.teacher || info.class == null) continue;
    const match = findTeacherInRoster(roster, gradeYear(g), g, info.class);
    if (match) { next[g] = { ...info, teacher: match }; changed = true; }
  }
  return { gradeData: next, changed };
}
