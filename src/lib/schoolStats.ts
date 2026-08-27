import { readData, writeData } from './storage';
import type { SchoolStats } from '../types';

// 연도별 학교 규모(전교생/남/여). 실적 보고서의 비율 계산에만 쓰는 참고값이라
// 학생 명단과 별개로 사용자가 직접 입력해 보관한다.
// 저장 파일: 바탕화면/boksil-data/schoolStats.json

export async function loadSchoolStats(uid: string): Promise<SchoolStats[]> {
  const all = await readData<SchoolStats>('schoolStats.json');
  return all.filter(s => s.userId === uid || s.userId === '');
}

/** 해당 연도 값을 저장(있으면 갱신)하고 내 목록을 돌려준다 */
export async function upsertSchoolStats(
  uid: string, year: number, total: number, male: number, female: number,
): Promise<SchoolStats[]> {
  const all = await readData<SchoolStats>('schoolStats.json');
  const mine = (s: SchoolStats) => s.userId === uid || s.userId === '';
  const existing = all.find(s => mine(s) && s.year === year);
  const entry: SchoolStats = {
    id: existing?.id ?? `ss-${year}-${Date.now()}`,
    userId: uid, year, total, male, female,
  };
  const next = [...all.filter(s => s.id !== entry.id), entry];
  await writeData('schoolStats.json', next);
  return next.filter(mine);
}

/** 해당 연도 값. 없으면 null (호출부에서 학생 명단 기준으로 대체) */
export function findSchoolStats(list: SchoolStats[], year: number): SchoolStats | null {
  return list.find(s => s.year === year) ?? null;
}
