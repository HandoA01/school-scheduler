import { readData, writeData } from './storage';
import type { TeacherRosterEntry } from '../types';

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

export function findTeacherInRoster(roster: TeacherRosterEntry[], year: number, grade: number, cls: number): string {
  return roster.find(e => e.year === year && e.grade === grade && e.cls === cls)?.teacher ?? '';
}
