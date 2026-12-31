import { useEffect, useState } from 'react';
import { readData } from './storage';
import { auth } from '../firebase';
import { MANAGE_TYPE_OPTIONS } from '../constants/student';
import type { CounselingRecord, HomeVisitRecord, CaseConferenceRecord, DateRange, Student } from '../types';
import { isWelfare, getComputedStatus, isWholeSchool, participantIdsOf } from '../constants/program';
import { loadSchoolStats, findSchoolStats } from './schoolStats';
import type { CouncilRecord, ProgramRecord } from '../constants/program';
import type { ResourceRecord } from '../constants/resource';

// 월/연말 실적표의 칸을 상담일지·가정방문·사례회의·협의회·자원연계·프로그램 기록에서 자동으로 채운다.
// 기록의 날짜는 "YYYY.MM.DD"(날짜 선택기) 또는 "YYYY-MM-DD"라서 yyyymmdd 숫자로 바꿔 비교한다.
const ymd = (raw: string | undefined): number | null => {
  const m = (raw ?? '').trim().match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  return m ? Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]) : null;
};
const rangeStart = (r: DateRange) => r.startYear * 10000 + r.startMonth * 100 + r.startDay;
const rangeEnd = (r: DateRange) => r.endYear * 10000 + r.endMonth * 100 + r.endDay;
// 누계 = 학년도 시작(3월 1일)부터 선택한 기간 끝까지
const academicStart = (r: DateRange) => (r.startMonth >= 3 ? r.startYear : r.startYear - 1) * 10000 + 301;

export const COUNCIL_MIDDLES = ['소위원회', '기타협의회', '기관장협의회', '공동사업협의회', '지역협의회', '단순연계', '공동추진'] as const;
export type CouncilMiddle = (typeof COUNCIL_MIDDLES)[number];

export interface PeriodCounts {
  상담: number;
  가정방문: number;
  교내사례회의: number;
  통합사례회의: number;
  수퍼비전: number;
  연수: number;
  협의회: Record<CouncilMiddle, number>;
  자원연계건: number;
  자원연계명: number;
  자원연계만원: number;
}

export interface ProgramRow { name: string; people: number; monthPeople: number; budget: number; spent: number; monthSpent: number }

export interface ReportData {
  month: PeriodCounts;   // 선택한 기간
  total: PeriodCounts;   // 학년도 시작부터 누계
  case: { 프로그램연계: number; 복지사: number; 기관연계: number };
  programs: Record<'cat-program' | 'cat-case' | 'cat-network', ProgramRow[]>;
  detail: MonthlyDetail;
}

// ─── 월 실적표(새 디자인) 상세 — 모두 선택한 기간 기준 ─────────────────────────
export const COUNCIL_MAJORS = ['교내', '교외', '공동'] as const;
export interface CouncilCard { count: number; middles: [string, number][]; subs: string[]; topics: string[]; items: { day: string; name: string; topic: string }[] }
export interface ProgramRun {
  id: string;
  name: string; activity: string; sessions: number;  // 기간 안에 날짜가 입력된 회기 수
  students: number; welfare: number;                  // 실인원: 출석부에 있는 학생 전부 / 그중 우선지원
  visits: number; welfareVisits: number;              // 연인원: 기간 안 회기마다 출석한 학생 수의 합 / 그중 우선지원
  monthSpent: number; rate: number | null;            // 기간 지출 / 누적 사용률(%)
  status: '진행중' | '종료' | '준비중';                  // 운영기간 기준 상태
}
export interface MonthlyDetail {
  councils: Record<(typeof COUNCIL_MAJORS)[number], CouncilCard>;
  totalCouncils: Record<(typeof COUNCIL_MAJORS)[number], number>;  // 학년도 누계 대분류별 횟수
  trainings: { count: number; topics: string[]; contents: string[]; places: string[] };
  conferences: string[];   // "통합 사례회의 (1학년 김**)"
  resource: { won: number; items: { label: string; wonStr: string }[] };
  programs: ProgramRun[];
  budget: { total: number; spent: number };
  programCount: { all: number; running: number; done: number };
  welfareRate: number | null;  // 기간 안에 출석한 우선지원 학생 / 재학 우선지원 학생 (%)
}

const EMPTY_CARD = (): CouncilCard => ({ count: 0, middles: [], subs: [], topics: [], items: [] });
const EMPTY_DETAIL = (): MonthlyDetail => ({
  councils: { 교내: EMPTY_CARD(), 교외: EMPTY_CARD(), 공동: EMPTY_CARD() },
  totalCouncils: { 교내: 0, 교외: 0, 공동: 0 },
  trainings: { count: 0, topics: [], contents: [], places: [] }, conferences: [],
  resource: { won: 0, items: [] }, programs: [], budget: { total: 0, spent: 0 },
  programCount: { all: 0, running: 0, done: 0 }, welfareRate: null,
});

// 출석부 회기 날짜는 "MM/DD"(연도 없음)라 학년도(3월~다음 해 2월)로 연도를 붙인다. 연도까지 있으면 그대로.
export const sessionYmd = (raw: string | undefined, schoolYear: number): number | null => {
  const full = ymd(raw);
  if (full) return full;
  const m = (raw ?? '').trim().match(/^(\d{1,2})[./-](\d{1,2})$/);
  if (!m) return null;
  const mo = Number(m[1]);
  return (mo >= 3 ? schoolYear : schoolYear + 1) * 10000 + mo * 100 + Number(m[2]);
};
const uniq = (xs: (string | undefined)[]) => [...new Set(xs.map(x => (x ?? '').trim()).filter(Boolean))];
const maskName = (n: string) => n ? n[0] + '*'.repeat(Math.max(1, n.length - 1)) : '';

const EMPTY_PERIOD = (): PeriodCounts => ({
  상담: 0, 가정방문: 0, 교내사례회의: 0, 통합사례회의: 0, 수퍼비전: 0, 연수: 0,
  협의회: Object.fromEntries(COUNCIL_MIDDLES.map(k => [k, 0])) as Record<CouncilMiddle, number>,
  자원연계건: 0, 자원연계명: 0, 자원연계만원: 0,
});

export const EMPTY_REPORT = (): ReportData => ({
  month: EMPTY_PERIOD(), total: EMPTY_PERIOD(), case: { 프로그램연계: 0, 복지사: 0, 기관연계: 0 },
  programs: { 'cat-program': [], 'cat-case': [], 'cat-network': [] },
  detail: EMPTY_DETAIL(),
});

const mine = <T extends { userId?: string }>(all: T[], uid: string) => all.filter(r => r.userId === uid || r.userId === '');
const moneyMan = (s: string | undefined) => (parseFloat((s ?? '').replace(/[^\d.]/g, '')) || 0) / 10000;
// 자원연계 건수: 한 사업에 여러 명이 선정돼도 1건. 사업명(연계 내용)이 같으면 같은 사업으로 본다 (사업명이 없는 예전 기록은 각각 1건)
const resKey = (r: ResourceRecord) => (r.content ?? '').trim() || r.id;
const resCount = (rs: ResourceRecord[]) => new Set(rs.map(resKey)).size;
// 선정·심사중·탈락 모두 건수·학생 수에 들어가고, 탈락은 금액만 뺀다
const resMan = (r: ResourceRecord) => (r.linked === '탈락' ? 0 : moneyMan(r.amount));

function countPeriod(from: number, to: number, d: {
  counseling: CounselingRecord[]; visits: HomeVisitRecord[]; confs: CaseConferenceRecord[];
  councils: CouncilRecord[]; resources: ResourceRecord[];
}): PeriodCounts {
  const inP = (raw: string | undefined) => { const v = ymd(raw); return v !== null && v >= from && v <= to; };
  const out = EMPTY_PERIOD();
  out.상담 = d.counseling.filter(r => inP(r.date)).length;
  out.가정방문 = d.visits.filter(r => inP(r.date)).length;
  d.confs.filter(r => inP(r.date)).forEach(r => {
    if (r.kind === '교내 사례회의') out.교내사례회의++;
    else if (r.kind === '통합 사례회의') out.통합사례회의++;
    else if (r.kind === '슈퍼비전') out.수퍼비전++;
    else if (r.kind === '연수') out.연수++;
  });
  d.councils.filter(r => inP(r.date)).forEach(r => {
    if ((COUNCIL_MIDDLES as readonly string[]).includes(r.minorCategory)) out.협의회[r.minorCategory as CouncilMiddle]++;
  });
  const res = d.resources.filter(r => inP(r.appliedDate));
  out.자원연계건 = resCount(res);
  out.자원연계명 = new Set(res.map(r => r.studentId || r.name)).size;
  out.자원연계만원 = Math.round(res.reduce((s, r) => s + resMan(r), 0) * 10) / 10;
  return out;
}

// totalRange를 주면 누계를 그 기간으로 센다 (연말 실적표처럼 학년도 대신 1년 전체를 누계로 볼 때)
export async function loadReportData(dateRange: DateRange, totalRange?: DateRange): Promise<ReportData> {
  const uid = auth.currentUser?.uid;
  if (!uid) return EMPTY_REPORT();
  const [counseling, visits, confs, councils, resources, programs, students] = await Promise.all([
    readData<CounselingRecord>('counseling.json'),
    readData<HomeVisitRecord>('homeVisit.json'),
    readData<CaseConferenceRecord>('caseconference.json'),
    readData<CouncilRecord & { userId?: string }>('councils.json'),
    readData<ResourceRecord>('resources.json'),
    readData<ProgramRecord>('programs.json'),
    readData<Student & { userId: string }>('students.json'),
  ]);
  const src = {
    counseling: mine(counseling, uid), visits: mine(visits, uid), confs: mine(confs, uid),
    councils: mine(councils, uid), resources: mine(resources, uid),
  };
  const month = countPeriod(rangeStart(dateRange), rangeEnd(dateRange), src);
  const total = totalRange
    ? countPeriod(rangeStart(totalRange), rangeEnd(totalRange), src)
    : countPeriod(academicStart(dateRange), rangeEnd(dateRange), src);

  // 사례관리 대상은 날짜 기록이 아니라 학생에게 지정된 관리유형(현재 재학생 기준)이다
  const en = mine(students, uid).filter(s => s.enrolled !== false);
  const countType = (key: 'wer' | 'agt' | 'pm') => {
    const opt = MANAGE_TYPE_OPTIONS.find(o => o.key === key)!;
    return en.filter(s => opt.match(s.manageType || '')).length;
  };

  // 프로그램 및 예산: 사업 총괄표와 같은 기준(당월 지출이 있으면 참여자를 당월 누적으로 센다)
  const monthKey = String(dateRange.startMonth);
  // 학생현황에서 지운 학생은 참여자 목록에 id만 남는다: 이름이 안 보이니 인원에서도 뺀다
  const known = new Set(students.map(s => s.id));
  // 전교생 대상 프로그램(#765)은 명단 대신 전교생 수(설정 > 학생 수, 없으면 재학생 수)
  const schoolYear = dateRange.startMonth >= 3 ? dateRange.startYear : dateRange.startYear - 1;
  const schoolTotal = findSchoolStats(await loadSchoolStats(uid), schoolYear)?.total || en.length;
  const row = (p: ProgramRecord): ProgramRow => {
    const people = isWholeSchool(p) ? schoolTotal : participantIdsOf(p, en).filter(id => known.has(id)).length;
    const spent = Object.values(p.monthlyExpenses ?? {}).reduce((s, v) => s + (parseFloat(v) || 0), 0);
    const monthSpent = parseFloat(p.monthlyExpenses?.[monthKey] || '') || 0;
    return {
      name: p.name, people,
      monthPeople: monthSpent ? people : 0,
      budget: parseFloat(p.budget || '') || 0, spent, monthSpent,
    };
  };
  // 선택한 기간에 "업데이트가 있는" 프로그램만 보여준다:
  // 운영기간이 기간과 겹치거나, 기간 안의 달에 지출이 있거나, 회기 날짜가 기간 안에 있는 것
  const from = rangeStart(dateRange), to = rangeEnd(dateRange);
  const monthKeys = new Set<string>();
  for (let y = dateRange.startYear, m = dateRange.startMonth; y * 100 + m <= dateRange.endYear * 100 + dateRange.endMonth; m === 12 ? (y++, m = 1) : m++) monthKeys.add(String(m));
  const hasUpdate = (p: ProgramRecord) => {
    const [ps, pe] = (p.operationPeriod || '').split('~').map(t => ymd(t.trim()));
    const periodOverlaps = ps !== null && ps !== undefined && ps <= to && (pe ?? ps) >= from;
    const spentInRange = [...monthKeys].some(k => (parseFloat(p.monthlyExpenses?.[k] || '') || 0) > 0);
    const sessionInRange = (p.sessionDates ?? []).some(d => { const v = ymd(d); return v !== null && v >= from && v <= to; });
    return periodOverlaps || spentInRange || sessionInRange;
  };
  const yearProgs = mine(programs, uid).filter(p => p.year === String(dateRange.startYear)).filter(hasUpdate);
  const byCat = (id: string) => yearProgs.filter(p => p.categoryId === id).map(row);

  return {
    month, total,
    case: { 프로그램연계: countType('pm'), 복지사: countType('wer'), 기관연계: countType('agt') },
    programs: { 'cat-program': byCat('cat-program'), 'cat-case': byCat('cat-case'), 'cat-network': byCat('cat-network') },
    detail: monthlyDetail(from, to, academicStart(dateRange), monthKeys, dateRange, { ...src, programs: mine(programs, uid), students: mine(students, uid), enrolled: en, schoolTotal }),
  };
}

const STATUS_LABEL = { 진행중: '진행중', 종료: '종료', 계획중: '준비중' } as const;
const STATUS_ORDER: ProgramRun['status'][] = ['진행중', '종료', '준비중'];

function monthlyDetail(from: number, to: number, totalFrom: number, monthKeys: Set<string>, r: DateRange, d: {
  confs: CaseConferenceRecord[]; councils: CouncilRecord[]; resources: ResourceRecord[];
  programs: ProgramRecord[]; students: Student[]; enrolled: Student[]; schoolTotal: number;
}): MonthlyDetail {
  const inP = (raw: string | undefined) => { const v = ymd(raw); return v !== null && v >= from && v <= to; };
  const out = EMPTY_DETAIL();
  const studentById = new Map(d.students.map(s => [s.id, s]));

  // 네트워크: 협의회 대분류별 카드 — 회의명은 중분류, 관련기관은 소분류
  const councils = d.councils.filter(c => inP(c.date));
  const inTotal = (raw: string | undefined) => { const v = ymd(raw); return v !== null && v >= totalFrom && v <= to; };
  COUNCIL_MAJORS.forEach(major => {
    const cs = councils.filter(c => c.majorCategory === major);
    const mids = new Map<string, number>();
    cs.forEach(c => c.minorCategory && mids.set(c.minorCategory, (mids.get(c.minorCategory) ?? 0) + 1));
    const sorted = [...cs].sort((a, b) => (ymd(a.date) ?? 0) - (ymd(b.date) ?? 0));
    const items = sorted.map(c => ({
      day: String(Number(c.date.replace(/\./g, '-').slice(8, 10) || '0')),
      name: (c.subCategory || c.minorCategory).trim(),
      topic: (c.topic || '').trim(),
    }));
    out.councils[major] = { count: cs.length, middles: [...mids], subs: uniq(cs.map(c => c.subCategory)), topics: uniq(cs.map(c => c.topic)), items };
    out.totalCouncils[major] = d.councils.filter(c => c.majorCategory === major && inTotal(c.date)).length;
  });

  const confs = d.confs.filter(c => inP(c.date));
  const trainings = confs.filter(c => c.kind === '연수' || c.kind === '슈퍼비전'); // "자문·연수 및 기관방문" 카드: 자문(슈퍼비전)+연수
  out.trainings = { count: trainings.length, topics: uniq(trainings.map(c => c.topic)), contents: uniq(trainings.map(c => c.content)), places: uniq(trainings.map(c => c.location)) }; // 자문·연수 기록엔 기관 칸이 없어 장소를 관련기관으로 보여준다
  out.conferences = confs.filter(c => c.kind === '교내 사례회의' || c.kind === '통합 사례회의').map(c => {
    const s = studentById.get(c.subjectStudentId);
    return s ? `${c.kind} (${s.grade}학년 ${maskName(s.name)})` : [c.kind, c.topic].filter(Boolean).join(' - ');
  });

  // 자원연계: 같은 사업은 1건, 같은 기관·내용은 한 줄로 묶어 학생 수를 센다
  const res = d.resources.filter(x => inP(x.appliedDate));
  out.resource.won = Math.round(res.reduce((s, x) => s + resMan(x), 0) * 10000);
  const resGrouped = new Map<string, { day: string; name: string; won: number; students: Set<string> }>();
  [...res].sort((a, b) => (ymd(a.appliedDate) ?? 0) - (ymd(b.appliedDate) ?? 0)).forEach(x => {
    const dateKey = x.appliedDate.replace(/\./g, '-').slice(0, 10);
    const name = [x.orgName, x.content].map(t => (t ?? '').trim()).filter(Boolean).join(' ') || '—';
    const key = `${dateKey}|${name}`;
    const cur = resGrouped.get(key) ?? { day: String(Number(dateKey.slice(8, 10) || '0')), name, won: 0, students: new Set<string>() };
    cur.won += resMan(x) * 10000;
    cur.students.add(x.studentId || x.name);
    resGrouped.set(key, cur);
  });
  out.resource.items = [...resGrouped.values()].map(({ day, name, won, students }) => ({
    label: `${day}일 ${name} ${students.size}명`,
    wonStr: won > 0 ? `(${Math.round(won).toLocaleString()}원)` : '',
  }));

  // 프로그램: 그 학년도 프로그램 전부(상태 포함). 출석부에 기간 안의 회기 날짜가 입력돼 있으면 "진행한" 회기로 센다
  const schoolYear = r.startMonth >= 3 ? r.startYear : r.startYear - 1;
  // ponytail: year 필드가 학년도인지 생성 연도인지 섞여 있어 둘 다 받는다. 학년도 필드가 생기면 그걸로 바꾼다.
  // 4. 프로그램 진행은 '프로그램' 분류만 (사례관리·네트워크·운영지원은 빼고, 예산·참여율·개수도 같은 기준)
  const progs = d.programs.filter(p => p.categoryId === 'cat-program' && (p.year === String(schoolYear) || p.year === String(r.startYear)));
  const welfareAttended = new Set<string>();
  progs.forEach(p => {
    const att = p.attendance ?? {};
    const ran = (p.sessionDates ?? []).flatMap((date, i) => {
      const v = sessionYmd(date, schoolYear);
      return v !== null && v >= from && v <= to ? [i] : [];
    });
    const roster = (p.participantStudentIds ?? []).map(id => studentById.get(id)).filter((s): s is Student => !!s);
    const attended = roster.filter(s => ran.some(i => att[s.id]?.[i]));
    const welfare = attended.filter(isWelfare);
    const visitsOf = (ss: Student[]) => ss.reduce((n, s) => n + ran.filter(i => att[s.id]?.[i]).length, 0);
    // 전교생 대상: 실인원 = 전교생 수, 연인원 = 회기 수 × 전교생 수. 우선지원 참여율에는 넣지 않는다(연 실적표 지침과 같게)
    const whole = isWholeSchool(p);
    const welfareAll = d.enrolled.filter(isWelfare).length;
    if (!whole) welfare.forEach(s => welfareAttended.add(s.id));
    const budget = parseFloat(p.budget || '') || 0;
    const spent = Object.values(p.monthlyExpenses ?? {}).reduce((s, v) => s + (parseFloat(v) || 0), 0);
    out.programs.push({
      id: p.id,
      name: p.name,
      activity: uniq((p.instructorLog ?? []).filter(l => { const v = sessionYmd(l.date, schoolYear); return v !== null && v >= from && v <= to; }).map(l => l.content)).join(', '),
      sessions: ran.length,
      ...(whole
        ? { students: d.schoolTotal, welfare: welfareAll, visits: ran.length * d.schoolTotal, welfareVisits: ran.length * welfareAll }
        : { students: roster.length, welfare: roster.filter(isWelfare).length, visits: visitsOf(attended), welfareVisits: visitsOf(welfare) }),
      monthSpent: [...monthKeys].reduce((s, k) => s + (parseFloat(p.monthlyExpenses?.[k] || '') || 0), 0),
      rate: budget ? Math.round(spent / budget * 1000) / 10 : null,
      status: STATUS_LABEL[getComputedStatus(p.operationPeriod)],
    });
  });
  // 표 순서: 진행중 → 종료 → 준비중 (같은 상태 안에서는 입력 순서)
  out.programs.sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status));
  out.budget = progs.reduce((b, p) => ({
    total: b.total + (parseFloat(p.budget || '') || 0),
    spent: b.spent + Object.values(p.monthlyExpenses ?? {}).reduce((s, v) => s + (parseFloat(v) || 0), 0),
  }), { total: 0, spent: 0 });
  out.programCount = {
    all: progs.length,
    running: progs.filter(p => getComputedStatus(p.operationPeriod) === '진행중').length,
    done: progs.filter(p => getComputedStatus(p.operationPeriod) === '종료').length,
  };
  const welfareTotal = d.enrolled.filter(isWelfare).length;
  out.welfareRate = welfareTotal ? Math.round(welfareAttended.size / welfareTotal * 1000) / 10 : null;
  return out;
}

// 실적표 화면에서 쓰는 훅 — 기간이 바뀌면 다시 계산한다
export function useReportData(dateRange: DateRange, totalRange?: DateRange): ReportData {
  const [data, setData] = useState<ReportData>(EMPTY_REPORT);
  const key = JSON.stringify([dateRange, totalRange]);
  useEffect(() => {
    let cancelled = false;
    loadReportData(dateRange, totalRange).then(d => { if (!cancelled) setData(d); }).catch(() => { if (!cancelled) setData(EMPTY_REPORT()); });
    return () => { cancelled = true; };
  }, [key]);
  return data;
}

// ─── 연말 실적표 ───────────────────────────────────────────────────────────
// 학년도(3월 ~ 다음 해 2월)를 1학기(3~8월)·2학기(9~2월)·계로 나눠 센다.

export const AREA_IDS = ['cat-program', 'cat-case', 'cat-network', 'cat-support'] as const;
// programs: 전교생 대상이 아닌 프로그램 수(A), wholeSchool: 전교생 대상 프로그램 수(B)
export interface AreaStat { programs: number; wholeSchool: number; welfare: number; general: number; adults: number }

export interface YearlyData {
  s1: PeriodCounts; s2: PeriodCounts; total: PeriodCounts;
  case: { 프로그램연계: number; 복지사: number; 기관연계: number };
  priorityTotal: number;                       // 총 우선지원 학생 수(재학생 중 대상)
  welfareParticipants: number;                 // 영역 상관없이 프로그램에 참여한 재학 우선지원 학생(중복 없이, 분모와 같은 명단)
  areas: Record<(typeof AREA_IDS)[number], AreaStat>;
}

export const EMPTY_YEARLY = (): YearlyData => ({
  s1: EMPTY_PERIOD(), s2: EMPTY_PERIOD(), total: EMPTY_PERIOD(),
  case: { 프로그램연계: 0, 복지사: 0, 기관연계: 0 }, priorityTotal: 0, welfareParticipants: 0,
  areas: Object.fromEntries(AREA_IDS.map(id => [id, { programs: 0, wholeSchool: 0, welfare: 0, general: 0, adults: 0 }])) as YearlyData['areas'],
});

export async function loadYearlyData(schoolYear: number): Promise<YearlyData> {
  const uid = auth.currentUser?.uid;
  if (!uid) return EMPTY_YEARLY();
  const [counseling, visits, confs, councils, resources, programs, students] = await Promise.all([
    readData<CounselingRecord>('counseling.json'),
    readData<HomeVisitRecord>('homeVisit.json'),
    readData<CaseConferenceRecord>('caseconference.json'),
    readData<CouncilRecord & { userId?: string }>('councils.json'),
    readData<ResourceRecord>('resources.json'),
    readData<ProgramRecord>('programs.json'),
    readData<Student & { userId: string }>('students.json'),
  ]);
  const src = {
    counseling: mine(counseling, uid), visits: mine(visits, uid), confs: mine(confs, uid),
    councils: mine(councils, uid), resources: mine(resources, uid),
  };
  const y = schoolYear * 10000;
  const s1 = countPeriod(y + 301, y + 831, src);
  const s2 = countPeriod(y + 901, y + 10000 + 231, src);
  const total = countPeriod(y + 301, y + 10000 + 231, src);

  const myStudents = mine(students, uid);
  const en = myStudents.filter(s => s.enrolled !== false);
  const countType = (key: 'wer' | 'agt' | 'pm') => {
    const opt = MANAGE_TYPE_OPTIONS.find(o => o.key === key)!;
    return en.filter(s => opt.match(s.manageType || '')).length;
  };

  // 영역별 참여자: 학생은 중복 없이, 성인은 합계 (사업 총괄표 "구분별 현황"과 같은 기준이지만 전교생 대상은 여기서만 전교생 수로 센다)
  // 전교생 대상 프로그램(#765)이 있으면 그 영역 학생은 전교생 한 번: 대상 = 재학 대상 학생 수, 일반 = 전교생 수(설정 > 학생 수, 없으면 재학생 수) - 대상
  const yearProgs = mine(programs, uid).filter(p => p.year === String(schoolYear));
  const listed = yearProgs.filter(p => !isWholeSchool(p));
  const welfareAll = en.filter(isWelfare).length;
  const schoolTotal = findSchoolStats(await loadSchoolStats(uid), schoolYear)?.total || en.length;
  const areas = EMPTY_YEARLY().areas;
  AREA_IDS.forEach(id => {
    const ps = yearProgs.filter(p => p.categoryId === id);
    const whole = ps.filter(isWholeSchool).length;
    const ids = new Set(ps.filter(p => !isWholeSchool(p)).flatMap(p => participantIdsOf(p, en)));
    const part = myStudents.filter(s => ids.has(s.id));
    areas[id] = {
      programs: ps.length - whole,
      wholeSchool: whole,
      welfare: whole ? welfareAll : part.filter(isWelfare).length,
      general: whole ? Math.max(schoolTotal - welfareAll, 0) : part.filter(s => !isWelfare(s)).length,
      adults: ps.reduce((n, p) => n + (p.adultParticipants?.length ?? 0), 0),
    };
  });

  return {
    s1, s2, total,
    case: { 프로그램연계: countType('pm'), 복지사: countType('wer'), 기관연계: countType('agt') },
    priorityTotal: welfareAll,
    // 전교생 대상 프로그램에만 참여한 학생은 참여학생 수에서 뺀다 (연 실적표 지침)
    welfareParticipants: en.filter(s => isWelfare(s) && listed.some(p => participantIdsOf(p, en).includes(s.id))).length,
    areas,
  };
}

export function useYearlyData(schoolYear: number): YearlyData {
  const [data, setData] = useState<YearlyData>(EMPTY_YEARLY);
  useEffect(() => {
    let cancelled = false;
    loadYearlyData(schoolYear).then(d => { if (!cancelled) setData(d); }).catch(() => { if (!cancelled) setData(EMPTY_YEARLY()); });
    return () => { cancelled = true; };
  }, [schoolYear]);
  return data;
}
