import type { Cat } from '../components/ui/StatTile';
import type { Student } from '../types';
import { isLegallyQualified } from '../lib/householdQual';

export interface ProgramFile {
  id: string;
  name: string;
  storedPath: string;
}

export interface AdultParticipant {
  id: string;
  name: string;
  role?: string;
}

// 참여자 목록 보기: 전체(학생+성인 보기만) / 학생 / 성인
export type ParticipantView = 'all' | 'student' | 'adult';

export interface CouncilRecord {
  id: string;
  date: string;
  majorCategory: string;
  minorCategory: string;
  subCategory: string;
  meetingType: string;
  topic: string;
  location: string;
  method: string;
  participants: string;
  content: string;
  results: string[];
  followUp: string;
  relatedStudent: string;
  orgInfo: string;
  relatedDoc: string;
  note: string;
  files: ProgramFile[];
  participantStudentIds: string[];
  adultParticipants: AdultParticipant[];
  // 특정 프로그램에 연결된 협의회면 그 프로그램 id, 없으면 빈 문자열(협의회 페이지 전용)
  programId: string;
}

// 협의회 소분류(사용자 정의 태그) — 앱 전체(로그인 사용자 기준) 공용, councilSubCategories.json에 저장
// 소분류(협의회)마다 정해 둔 기본 참여자를 새 회의록의 성인 참여자로 넣는다
export const subDefaultAdults = (sub: CouncilSubCategory): AdultParticipant[] =>
  (sub.defaultParticipants ?? []).map((p, i) => ({ id: `adult-sub-${Date.now()}-${i}`, name: p.name, role: p.role }));

export interface CouncilSubCategory {
  id: string;
  userId: string;
  majorCategory: string;
  middleCategory: string;
  label: string;
  color: string;
  defaultParticipants?: { name: string; role: string }[];
}

export interface InstructorLogRow {
  date: string;
  timeFrom: string;
  timeTo: string;
  hours: string;
  content: string;
}

// 단위사업: 프로그램 안에서 한 번 다녀오는 체험·활동. 공동추진과 같은 표로 보이고, 추가하면 출석부 빈 회차에 날짜가 들어간다
export interface UnitActivity {
  id: string;
  date: string; // YYYY-MM-DD
  content: string;
  participants: string;   // 글로 적는 참여자 (강사·보호자 등, 매번 다른 학생 프로그램이 아니면 학생 이름도 여기)
  location: string;
  files: ProgramFile[];
  studentIds?: string[];  // 매번 다른 학생(#765): 이 회차에 온 학생
  adultIds?: string[];    // 매번 다른 학생: 이 회차에 온 선생님 등 성인 (프로그램 adultParticipants의 id)
  slot?: number;          // 출석부 몇 번째 회차(0부터)에 넣었는지. 학생을 고치거나 줄을 지울 때 출석부를 맞춘다
}

// 건별 지출. itemId ''는 미분류
// 추경: 학년도마다 1차·2차… 회차가 있고, 회차에서 바뀐 프로그램만 바뀐 뒤 예산(value)을 적는다 (lib/budgetRounds.ts)
export interface BudgetChange { round: number; value: number }

export interface ExpenseRow {
  id: string;
  date: string; // YYYY-MM-DD
  itemId: string;
  memo: string;
  amount: number;
}

// 지출 항목(사용자가 직접 만든다) — budgetItems.json
export interface BudgetItem {
  id: string;
  userId: string;
  label: string;
}

export type JoinType = 'fixed' | 'class' | 'school' | 'open';
export const isWholeSchool = (p: Pick<ProgramRecord, 'joinType'>) => p.joinType === 'school';

export interface ProgramRecord {
  id: string;
  categoryId: string;
  name: string;
  division: string;
  year: string;
  instructor: string;
  instructorContact: string;
  instructorFee: string;
  operationPeriod: string;
  operationSessions: string;
  memo: string;
  // 최종 예산(본예산 + 추경 증감 합). 실적표·총괄표·집행률이 이걸 읽는다. 추경이 있으면 lib/budgetRounds.ts로만 고친다
  budget: string;
  baseBudget?: string;             // 본예산 (없으면 budget이 본예산 = 추경 기록 이전)
  budgetChanges?: BudgetChange[];  // 추경 회차별 증감
  copiedFrom?: string;             // 다음 해로 복사한 원래 프로그램 id (작년 예산 기록 보여 주기)
  // 월 합계('3'~'2'월 → 금액). 입력은 expenses로 하고, 저장할 때 expenses에서 다시 계산한다(실적표·총괄표가 이걸 읽는다)
  monthlyExpenses: Record<string, string>;
  expenses?: ExpenseRow[]; // 없으면 아직 건별 내역 이전 전 (lib/programExpense.ts의 withExpenses)
  participantStudentIds: string[];
  adultParticipants: AdultParticipant[];
  // 참여 방식 (#765, 기본 정보에서 고른다). 없으면 'fixed'(같은 학생 계속). class: 고른 반 학생을 명단에 넣는다,
  // school: 명단 없이 전교생으로 센다, open: 매번 다른 학생(회차마다 학생 고르기는 다음 작업, 지금은 fixed와 같다)
  joinType?: JoinType;
  joinClasses?: string[]; // 학급 프로그램에서 고른 반 ('학년-반')
  planFiles: ProgramFile[];
  resultFiles: ProgramFile[];
  sessionDates: string[];
  attendance: Record<string, boolean[]>;
  attendanceNotes: Record<string, string>;
  instructorLog: InstructorLogRow[];
  unitActivities?: UnitActivity[];
  userId: string;
}

// 컬러 모드에서 사업 분류마다 쓰는 색 (사업 총괄표·프로그램 목록)
export const PROGRAM_CAT_COLOR: Record<string, Cat> = { 'cat-program': 'counsel', 'cat-case': 'resource', 'cat-network': 'council', 'cat-support': 'caseconf' };
export const CATEGORIES = [
  { id: 'cat-program', label: '프로그램', color: 'var(--cat-program-fg, var(--program))', bg: 'var(--cat-program-bg, #e7edff)' },
  { id: 'cat-case',    label: '사례관리', color: 'var(--cat-caseconf-fg, #e07b00)', bg: 'var(--cat-caseconf-bg, #fff0d6)' },
  { id: 'cat-network', label: '네트워크', color: 'var(--cat-council-fg, var(--gray-700))', bg: 'var(--cat-council-bg, var(--border))' },
  { id: 'cat-support', label: '운영지원', color: 'var(--tone-neutral-fg, #7b1fa2)', bg: 'var(--tone-neutral-bg, #f3e5f5)' },
];

// 모든 계정의 프로그램 목록 "사례관리"에 기본으로 넣어주는 항목. 계정당 1회만 시드하며
// (programSeeds.json에 계정+키 기록), 사용자가 지우면 다시 만들지 않는다.
export const CASE_SEED_KEY = 'case-integrated';
export const CASE_SEED_NAME = '맞춤형 통합사례관리';
export const isSeedId = (id: string) => id.startsWith('prog-seed-');
// 맞춤형 통합사례관리 프로그램 (참여자는 집중지원 학생이 저절로, 출석부 없음)
export const isCaseHubProgram = (p: Pick<ProgramRecord, 'id' | 'categoryId' | 'name'>) =>
  p.categoryId === 'cat-case' && (p.id.startsWith(`prog-seed-${CASE_SEED_KEY}`) || p.name.trim() === CASE_SEED_NAME);
// 집중지원 학생: 재학생 중 지금 학년에 사례관리 역할이 정해진 학생 (집중지원 학생 화면과 같은 기준)
export const isFocusStudent = (s: Student) => {
  const x = s as Student & { currentGrade?: number; gradeData?: Record<number, { role?: string } | undefined> };
  return s.enrolled !== false && !!x.gradeData?.[x.currentGrade ?? (Number(s.grade) || 1)]?.role;
};
// 프로그램 참여 학생 id: 맞춤형 통합사례관리면 집중지원 학생, 아니면 명단
export const participantIdsOf = (p: ProgramRecord, students: Student[]) =>
  isCaseHubProgram(p) ? students.filter(isFocusStudent).map(s => s.id) : (p.participantStudentIds ?? []);

export type ProgramStatus = '진행중' | '종료' | '계획중';
export const STATUS_OPTIONS: ProgramStatus[] = ['진행중', '계획중', '종료'];
export const DIVISION_OPTIONS = ['프로그램', '사례관리', '네트워크', '운영지원'];
export const S1 = ['3', '4', '5', '6', '7', '8'];
export const S2 = ['9', '10', '11', '12', '1', '2'];

export const COUNCIL_MAJOR_OPTIONS = ['교내', '교외', '공동'];
export const COUNCIL_MAJOR_LABELS: Record<string, string> = {
  '교내': '교내협의회', '교외': '교외협의회', '공동': '공동사업',
};
export const COUNCIL_MAJOR_COLORS: Record<string, { bg: string; color: string }> = {
  '교내': { bg: '#dcfce7', color: '#16a34a' },
  '교외': { bg: 'var(--blue-100)', color: 'var(--primary)' },
  '공동': { bg: '#fce7f3', color: '#9d174d' },
};
// 중분류: 대분류에 종속된 고정 선택지 (2026-07-19 재구성, 추후 변경 가능)
export const COUNCIL_MIDDLE_OPTIONS: Record<string, string[]> = {
  '교내': ['소위원회', '기타협의회'],
  '교외': ['기관장협의회', '공동사업협의회', '지역협의회'],
  '공동': ['단순연계', '공동추진'],
};
// 목록 표에서 중분류를 축약해서 보여줄 때 사용
export const COUNCIL_MIDDLE_SHORT: Record<string, string> = {
  '소위원회': '소', '기타협의회': '기타',
  '기관장협의회': '기관', '공동사업협의회': '사업', '지역협의회': '지역',
  '단순연계': '연계', '공동추진': '추진',
};
// 소분류 색상 팔레트 (사용자가 소분류 추가 시 선택, 미선택 시 기본 회색)
export const SUBCATEGORY_COLORS = ['#0169FE', '#FF6B6B', '#FFD93D', '#6BCB77', '#A78BFA'];
export const SUBCATEGORY_DEFAULT_COLOR = '#C4CAD4';
export const COUNCIL_METHOD_OPTIONS = ['대면', '화상'];
export const COUNCIL_MEETING_TYPE_OPTIONS: string[] = [];
export const COUNCIL_RESULT_OPTIONS = ['학습능력', '학생지원', '공동사업', '협력관계형성'];

export const EMPTY_COUNCIL = (): Omit<CouncilRecord, 'id'> => ({
  date: '', majorCategory: '', minorCategory: '',
  subCategory: '', meetingType: '',
  topic: '', location: '', method: COUNCIL_METHOD_OPTIONS[0], participants: '', content: '',
  results: [], followUp: '',
  relatedStudent: '', orgInfo: '', relatedDoc: '', note: '', files: [],
  participantStudentIds: [], adultParticipants: [], programId: '',
});

export const EMPTY_FORM = (): Omit<ProgramRecord, 'id' | 'userId' | 'categoryId'> => ({
  name: '새 프로그램', division: '',
  year: new Date().getFullYear().toString(),
  instructor: '', instructorContact: '', instructorFee: '',
  operationPeriod: '', operationSessions: '',
  memo: '', budget: '', monthlyExpenses: {}, participantStudentIds: [],
  adultParticipants: [], planFiles: [], resultFiles: [],
  sessionDates: Array(12).fill(''), attendance: {}, attendanceNotes: {},
  instructorLog: Array.from({ length: 12 }, () => ({ date: '', timeFrom: '', timeTo: '', hours: '', content: '' })),
});

const parseOperationDate = (s: string): Date | null => {
  const cleaned = s.trim().replace(/\./g, '-');
  const d = new Date(cleaned);
  return isNaN(d.getTime()) ? null : d;
};

export const getComputedStatus = (operationPeriod: string): ProgramStatus => {
  const parts = (operationPeriod || '').split('~').map(s => s.trim());
  const start = parseOperationDate(parts[0] || '');
  if (!start) return '계획중';
  const end = parts[1] ? parseOperationDate(parts[1]) : start;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (today < start) return '계획중';
  if (end && today > end) return '종료';
  return '진행중';
};

// 지난 학년도에 끝난 프로그램만 목록에서 숨김. 이번 학년도(3월~다음 해 2월) 안에 끝난 것은 출석·실적 정리 때문에 계속 노출
// (예전엔 종료월이 지나면 바로 숨겨서, 11월에 끝난 프로그램이 12월에 프로그램 상세 목록에서 사라졌다)
export const isExpiredFromList = (operationPeriod: string): boolean => {
  const parts = (operationPeriod || '').split('~').map(s => s.trim());
  const end = parseOperationDate(parts[1] || parts[0] || '');
  if (!end) return false;
  const now = new Date();
  const schoolYearStart = new Date(now.getMonth() >= 2 ? now.getFullYear() : now.getFullYear() - 1, 2, 1);
  return end < schoolYearStart;
};

// 대상(법정/중위60 이하 + 학교장 추천) vs 일반(잠재적 등 비법정) — 학생자격 체크박스 기준
// 다음 해에 다시 쓰려고 복사: 이름·구분·운영회기·메모만 가져오고 나머지는 비운다. 원본(copiedFrom)을 남겨 작년 예산을 보여 준다
export const copyProgramRecord = (src: ProgramRecord, userId: string, year: string, i = 0): ProgramRecord => ({
  ...EMPTY_FORM(), id: `prog-${Date.now()}-${i}`, categoryId: src.categoryId, userId,
  name: src.name, division: src.division, operationSessions: src.operationSessions, memo: src.memo, year, copiedFrom: src.id,
});

// 단위사업 추가: 목록에 넣고 출석부의 첫 빈 회차에 날짜(MM/DD)를 넣는다. slot -1이면 회차가 다 찬 것
export const unitChange = (p: ProgramRecord, item: UnitActivity, newAdults: AdultParticipant[] = []) => {
  // AttendanceModal과 같은 회차 수. 이미 적힌 날짜가 더 많으면 그만큼 (잘려 나가지 않게)
  const max = Math.max(1, parseInt(p.operationSessions || '') || 12, p.sessionDates?.length ?? 0);
  const dates = [...(p.sessionDates ?? []), ...Array(max).fill('')].slice(0, max);
  const slot = dates.findIndex(d => !d);
  if (slot !== -1) dates[slot] = `${item.date.slice(5, 7)}/${item.date.slice(8, 10)}`;
  const added = { ...item, ...(slot !== -1 ? { slot } : {}) };
  const units = [...(p.unitActivities ?? []), added];
  const change: Partial<ProgramRecord> = { unitActivities: units, ...(slot !== -1 ? { sessionDates: dates } : {}), ...(p.joinType === 'open' ? openUnitSync(p, units, newAdults) : {}) };
  return { change, slot, max };
};

// 매번 다른 학생(#765): 단위사업마다 고른 학생·성인을 출석부 그 회차에 O로 넣고, 참여자 명단(학생·성인)에는 모인 사람을 둔다.
// units = 바뀐 뒤 단위사업 전체, newAdults = 이번에 처음 고른 성인(명단에 새로 넣는다).
// 예전 단위사업에서 빠진 사람은 그 회차 O를 지우고, 다른 단위사업에도 없고 출석도 없으면 명단에서 뺀다
export const openUnitSync = (p: ProgramRecord, units: UnitActivity[], newAdults: AdultParticipant[] = []): Pick<ProgramRecord, 'unitActivities' | 'attendance' | 'participantStudentIds' | 'adultParticipants'> => {
  const att: Record<string, boolean[]> = { ...(p.attendance ?? {}) };
  const mark = (id: string, slot: number, v: boolean) => {
    const a = [...(att[id] ?? [])];
    while (a.length <= slot) a.push(false);
    a[slot] = v;
    att[id] = a;
  };
  const prev = p.unitActivities ?? [];
  const who = (u: UnitActivity) => [...(u.studentIds ?? []), ...(u.adultIds ?? [])];
  prev.forEach(u => { if (u.slot !== undefined) who(u).forEach(id => mark(id, u.slot!, false)); });
  units.forEach(u => { if (u.slot !== undefined) who(u).forEach(id => mark(id, u.slot!, true)); });
  const now = new Set(units.flatMap(who));
  const was = new Set(prev.flatMap(who));
  const gone = (id: string) => was.has(id) && !now.has(id) && !(att[id] ?? []).some(Boolean);
  const ids = (p.participantStudentIds ?? []).filter(id => !gone(id));
  units.flatMap(u => u.studentIds ?? []).forEach(id => { if (!ids.includes(id)) ids.push(id); });
  const adults = [...(p.adultParticipants ?? []), ...newAdults.filter(a => !(p.adultParticipants ?? []).some(x => x.id === a.id))].filter(a => !gone(a.id));
  return { unitActivities: units, attendance: att, participantStudentIds: ids, adultParticipants: adults };
};

export const isWelfare = (s: Student) => isLegallyQualified(s) || !!s.welfare_학교장;
