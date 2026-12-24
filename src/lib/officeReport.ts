// 교육청 모드 실적 집계 (officeActivities.json, officeSettings.json)
// 날짜는 CalendarPicker 형식 'YYYY.MM.DD' 문자열이라 문자열 비교로 기간을 거른다.
import { readData, writeData } from './storage';

export const ACT_FILE = 'officeActivities.json';
export const SET_FILE = 'officeSettings.json';

// 다른 계정 레코드는 그대로 두고 내 것만 바꿔 쓴다
export async function writeMine<T extends { userId: string }>(file: string, uid: string, mine: T[]) {
  const all = await readData<T>(file);
  await writeData(file, [...all.filter(r => r.userId !== uid), ...mine]);
}

export const OFFICE_TYPES = {
  consult: '현장방문 등 컨설팅',
  training: '담당자 연수 등',
  case: '사례회의',
  joint: '공동사업',
  meeting: '각종 회의(협의회·간담회 등)',
  workshop: '연수·워크숍 등',
} as const;
export type OfficeType = keyof typeof OFFICE_TYPES;
// 양식에 참여기관 칸이 있는 유형
export const HAS_ORGS: Record<OfficeType, boolean> = { consult: false, training: false, case: true, joint: true, meeting: true, workshop: true };

export interface OfficeActivity {
  id: string; userId: string;
  date: string; type: OfficeType; name: string;
  schools: string[]; orgs: string[]; count: number;
}

export const SUPPORT_ROWS = ['지역교육복지협의회', '지원센터 실무지원팀', '지원센터 연구지원팀'] as const;
export const SUPPORT_COLS = ['운영횟수', '교육지원청 관리자', '교육지원청 실무자', '학교 관리자', '학교 실무자', '지역 유관기관', '외부 전문가', '그 외'] as const;
export interface SupportRow { formed: '' | 'O' | 'X'; counts: string[]; note: '' | '통합' | '단독' | '미운영' }

export interface OfficeSettings {
  id: string; userId: string;
  start: string; end: string;
  orgName: string;
  schoolsBiz: string; schoolsLinked: string; schoolsHope: string; // 사업학교·연계학교·희망교실 (단위: 교)
  support: SupportRow[];
  notes: { joint: string; meeting: string; workshop: string };
  achievements: string; suggestions: string;
}

export const defaultSettings = (userId: string, orgName = ''): OfficeSettings => {
  const y = new Date().getFullYear();
  return {
    // 보고서 작성대상기간 기본값 (양식: 1. 1.~12. 1.)
    id: userId, userId, start: `${y}.01.01`, end: `${y}.12.01`, orgName,
    schoolsBiz: '', schoolsLinked: '', schoolsHope: '',
    support: SUPPORT_ROWS.map(() => ({ formed: '', counts: SUPPORT_COLS.map(() => ''), note: '' })),
    notes: { joint: '', meeting: '', workshop: '' }, achievements: '', suggestions: '',
  };
};

export async function loadOfficeSettings(uid: string, orgName: string): Promise<OfficeSettings> {
  const mine = (await readData<OfficeSettings>(SET_FILE)).find(s => s.userId === uid);
  return { ...defaultSettings(uid, orgName), ...mine };
}

// 중복 판정용 이름: 띄어쓰기·대소문자·전각 차이 무시, 학교는 '초등학교'='초'
export function nameKey(s: string, school = false): string {
  const k = s.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  return school ? k.replace(/초등학교$/, '초').replace(/중학교$/, '중').replace(/고등학교$/, '고') : k;
}

export function uniqueNames(names: string[], school: boolean): string[] {
  const seen = new Map<string, string>();
  for (const n of names) if (!seen.has(nameKey(n, school))) seen.set(nameKey(n, school), n);
  return [...seen.values()];
}

export const splitNames = (v: string) => v.split(/[,，\n;]+/).map(s => s.trim()).filter(Boolean);

export interface TypeSummary { schools: string[]; orgs: string[]; projects: string[]; count: number }

// 보고 기간 안의 활동만, 유형별로 학교·기관은 중복 제거 후 개수, 횟수는 합산 (공동사업은 활동명 기준 건수)
export function summarize(list: OfficeActivity[], start: string, end: string) {
  const rows = list.filter(a => (!start || a.date >= start) && (!end || a.date <= end));
  const byType = {} as Record<OfficeType, TypeSummary>;
  for (const t of Object.keys(OFFICE_TYPES) as OfficeType[]) {
    const sub = rows.filter(a => a.type === t);
    const projects = t === 'joint' ? uniqueNames(sub.map(a => a.name), false) : [];
    byType[t] = {
      schools: uniqueNames(sub.flatMap(a => a.schools), true),
      orgs: HAS_ORGS[t] ? uniqueNames(sub.flatMap(a => a.orgs), false) : [],
      projects,
      count: t === 'joint' ? projects.length : sub.reduce((s, a) => s + a.count, 0),
    };
  }
  return { byType, included: rows.length, excluded: list.length - rows.length };
}
