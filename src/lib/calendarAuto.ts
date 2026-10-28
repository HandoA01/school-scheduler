import { readData } from './storage';
import type { Category, CounselingRecord } from '../types';
import type { CouncilRecord } from '../constants/program';
import type { ResourceRecord } from '../constants/resource';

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
  mine(resources, uid).filter(r => r.categoryId === 'cat-goods')
    .forEach(r => push(`d-${r.id}`, r.appliedDate, 'donation', [r.orgName, r.content].filter(Boolean).join(' ') || '현물 지원'));
  return out;
}
