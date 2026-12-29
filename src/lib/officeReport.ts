// 교육청 모드 실적 집계 (officeActivities.json, officeSettings.json)
// 활동 날짜는 CalendarPicker 형식 'YYYY.MM.DD' 문자열이라 문자열 비교로 기간을 거른다.
// 보고 기간은 연도 없이 'MM.DD'로 저장하고, 쓸 때 resolvePeriod로 그 해 날짜를 만든다.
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
  council: '지역교육복지협의회',
  bizTeam: '사업전담팀 회의',
  opsTeam: '실무지원팀 회의',
  researchTeam: '연구지원팀 회의',
} as const;
export type OfficeType = keyof typeof OFFICE_TYPES;
// 활동 유형 대분류: 드롭다운 2단계(대분류→소분류) 구조와 보고서 섹션 묶음에 쓴다
export const OFFICE_GROUPS = [
  { key: 'school',  label: '학교현황', types: ['consult', 'training', 'case'] as OfficeType[] },
  { key: 'network', label: '네트워크',  types: ['joint', 'meeting', 'workshop'] as OfficeType[] },
  { key: 'support', label: '운영지원',  types: ['council', 'bizTeam', 'opsTeam', 'researchTeam'] as OfficeType[] },
] as const;
export type OfficeGroupKey = typeof OFFICE_GROUPS[number]['key'];
export const groupOfType = (t: OfficeType): OfficeGroupKey => OFFICE_GROUPS.find(g => g.types.includes(t))!.key;
// 양식에 참여기관 칸이 있는 유형 (운영지원 4개는 내부 회의라 참여기관 없음)
export const HAS_ORGS: Record<OfficeType, boolean> = {
  consult: false, training: false, case: true, joint: true, meeting: true, workshop: true,
  council: false, bizTeam: false, opsTeam: false, researchTeam: false,
};

export interface OfficeActivity {
  id: string; userId: string;
  date: string; type: OfficeType; name: string;
  schools: string[]; orgs: string[]; count: number;
}

export const SUPPORT_ROWS = ['지역교육복지협의회', '지원센터 사업전담팀', '지원센터 실무지원팀', '지원센터 연구지원팀'] as const;
// SUPPORT_ROWS[i] ↔ 활동 유형: 운영횟수는 해당 유형 활동 수의 합으로 자동 계산
export const SUPPORT_ROW_TYPE: OfficeType[] = ['council', 'bizTeam', 'opsTeam', 'researchTeam'];
export const SUPPORT_COLS = ['운영횟수', '교육지원청 관리자', '교육지원청 실무자', '학교 관리자', '학교 실무자', '지역 유관기관', '외부 전문가', '그 외'] as const;
export interface SupportRow { formed: '' | 'O' | 'X'; counts: string[]; note: '' | '통합' | '단독' | '미운영' }

export interface OfficeSettings {
  id: string; userId: string;
  start: string; end: string; // 'MM.DD' (끝이 시작보다 앞이면 다음 해까지. 02.29는 2월 말일)
  orgName: string;
  schoolsBiz: string; schoolsLinked: string; schoolsHope: string; // 사업학교·연계학교·희망교실 (단위: 교)
  support: SupportRow[];
  notes: { joint: string; meeting: string; workshop: string };
  achievements: string; suggestions: string;
}

export const defaultSettings = (userId: string, orgName = ''): OfficeSettings => {
  return {
    // 보고 기간(엑셀 양식의 작성대상기간) 기본값: 1. 1.~12. 1.
    id: userId, userId, start: '01.01', end: '12.01', orgName,
    schoolsBiz: '', schoolsLinked: '', schoolsHope: '',
    support: SUPPORT_ROWS.map(() => ({ formed: '', counts: SUPPORT_COLS.map(() => ''), note: '' })),
    notes: { joint: '', meeting: '', workshop: '' }, achievements: '', suggestions: '',
  };
};

export async function loadOfficeSettings(uid: string, orgName: string): Promise<OfficeSettings> {
  const mine = (await readData<OfficeSettings>(SET_FILE)).find(s => s.userId === uid);
  const s = { ...defaultSettings(uid, orgName), ...mine };
  // 사업전담팀 행 추가 전 저장 데이터(3행) → index 1에 빈 행 삽입
  const emptyRow: SupportRow = { formed: '', counts: SUPPORT_COLS.map(() => ''), note: '' };
  if (s.support.length === SUPPORT_ROWS.length - 1) {
    s.support = [s.support[0], emptyRow, ...s.support.slice(1)];
  }
  // 예전에 'YYYY.MM.DD'로 저장한 기간은 월·일만 남긴다
  return { ...s, start: s.start.slice(-5), end: s.end.slice(-5) };
}

const pad = (n: number) => String(n).padStart(2, '0');
const lastDay = (y: number, m: number) => new Date(y, m, 0).getDate();
// 'MM.DD' + 연도 → 'YYYY.MM.DD'. 그 달에 없는 날(평년 2.29 등)은 말일로
// 2월 28·29일은 모두 '2월 말일'로 본다 (예전에 2.28로 저장했어도 윤년엔 29일까지)
const onYear = (md: string, y: number) => {
  const [m, d0] = md.split('.').map(Number);
  const d = m === 2 && d0 >= 28 ? 29 : d0;
  return `${y}.${pad(m)}.${pad(Math.min(d, lastDay(y, m)))}`;
};

// 오늘이 들어 있는 기간(없으면 가장 최근에 시작한 기간)의 실제 날짜
export function resolvePeriod(start: string, end: string, today = new Date()) {
  const t = `${today.getFullYear()}.${pad(today.getMonth() + 1)}.${pad(today.getDate())}`;
  const sy = t >= onYear(start, today.getFullYear()) ? today.getFullYear() : today.getFullYear() - 1;
  return { start: onYear(start, sy), end: onYear(end, end < start ? sy + 1 : sy) };
}

// 중복 판정용 이름: 띄어쓰기·대소문자·전각 차이 무시, 학교는 초등학교·초등·초교→초, 중학교→중, 고등학교·고등·고교→고
export function nameKey(s: string, school = false): string {
  const k = s.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  return school ? k.replace(/(초등학교|초등|초교)$/, '초').replace(/중학교$/, '중').replace(/(고등학교|고등|고교)$/, '고') : k;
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

// 지원체계 테이블의 운영횟수: SUPPORT_ROWS 순서대로 해당 유형 활동 횟수 합
export function supportCount(list: OfficeActivity[], start: string, end: string): number[] {
  const bt = summarize(list, start, end).byType;
  return SUPPORT_ROW_TYPE.map(t => bt[t]?.count ?? 0);
}

// ── 관할 학교 (나이스 schoolInfo, lib/schoolFeed.loadProvinceSchools) ──
export interface PoolSchool { name: string; office: string; address: string }
const flat = (s: string) => s.replace(/\s+/g, '');
// 교육지원청이면 관할(JU_ORG_NM) 학교 + 같은 시군구 학교(고등학교는 도교육청 직할이라 관할명이 다름). 도교육청이면 전부
export const inJurisdiction = (s: PoolSchool, officeName: string, city: string) =>
  !/지원청$/.test(flat(officeName)) || flat(s.office).includes(flat(officeName)) || (!!city && s.address.includes(` ${city}`));

// 입력한 글자로 학교 찾기: 관할 먼저, 이름이 그 글자로 시작하는 것 먼저
export function suggestSchools(pool: PoolSchool[], query: string, officeName: string, city: string, limit = 8) {
  const q = nameKey(query, true);
  if (!q) return [];
  return pool
    .filter(s => nameKey(s.name).includes(q) || nameKey(s.name, true).includes(q))
    .map(s => ({ s, rank: (inJurisdiction(s, officeName, city) ? 0 : 2) + (nameKey(s.name, true).startsWith(q) ? 0 : 1) }))
    .sort((a, b) => a.rank - b.rank || a.s.name.localeCompare(b.s.name, 'ko'))
    .slice(0, limit).map(x => ({ ...x.s, mine: x.rank < 2 }));
}

// 줄여 적은 이름('가나초')을 정식 이름으로. 관할 안에서 하나로 정해지면 그것, 아니면 도 전체에서 하나일 때만, 그 밖엔 적은 그대로
export function officialName(typed: string, pool: PoolSchool[], officeName: string, city: string) {
  const k = nameKey(typed, true);
  const same = pool.filter(s => nameKey(s.name, true) === k);
  const mine = same.filter(s => inJurisdiction(s, officeName, city));
  return mine.length === 1 ? mine[0].name : same.length === 1 ? same[0].name : typed;
}

// ── 월 실적보고서 (교육청) ──
// 보고 월·작성자·이번 달 주요 성과·건의사항은 달마다 따로 저장 (직접 입력 항목의 성과·건의사항은 연 보고서용)
export const MONTH_FILE = 'officeMonthly.json';
export interface OfficeMonthNote { id: string; userId: string; month: string; author: string; good: string; ask: string } // month: 'YYYY-MM'

// 그 달 실적과 누계(그 달 말일이 든 보고 기간의 시작일 ~ 그 달 말일). 활동은 날짜순
// 실적은 고른 기간(보통 한 달), 누계는 끝날이 든 해 1월 1일 ~ 끝날 (교육청은 1.1.~12.31.이 한 해, monthly.py의 month_range와 같음)
export function monthSummary(list: OfficeActivity[], first: string, last: string) {
  const accStart = `${last.slice(0, 4)}.01.01`;
  return {
    first, last, accStart,
    now: summarize(list, first, last).byType,
    acc: summarize(list, accStart, last).byType,
    // 지원체계 운영횟수 (SUPPORT_ROWS 순서, 누계 기준)
    support: supportCount(list, accStart, last),
    acts: list.filter(a => a.date >= first && a.date <= last).sort((a, b) => a.date.localeCompare(b.date)),
  };
}
