import { useEffect, useState } from 'react';
import { readData } from './storage';
import { auth } from '../firebase';
import { MANAGE_TYPE_OPTIONS } from '../constants/student';
import type { CounselingRecord, HomeVisitRecord, CaseConferenceRecord, DateRange, Student } from '../types';
import { isWelfare } from '../constants/program';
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
}

const EMPTY_PERIOD = (): PeriodCounts => ({
  상담: 0, 가정방문: 0, 교내사례회의: 0, 통합사례회의: 0, 수퍼비전: 0, 연수: 0,
  협의회: Object.fromEntries(COUNCIL_MIDDLES.map(k => [k, 0])) as Record<CouncilMiddle, number>,
  자원연계건: 0, 자원연계명: 0, 자원연계만원: 0,
});

export const EMPTY_REPORT = (): ReportData => ({
  month: EMPTY_PERIOD(), total: EMPTY_PERIOD(), case: { 프로그램연계: 0, 복지사: 0, 기관연계: 0 },
  programs: { 'cat-program': [], 'cat-case': [], 'cat-network': [] },
});

const mine = <T extends { userId?: string }>(all: T[], uid: string) => all.filter(r => r.userId === uid || r.userId === '');
const moneyMan = (s: string | undefined) => (parseFloat((s ?? '').replace(/[^\d.]/g, '')) || 0) / 10000;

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
  // 자원연계는 "실적적용"을 체크한 기록만 센다
  const res = d.resources.filter(r => r.countsForPerformance && inP(r.appliedDate));
  out.자원연계건 = res.length;
  out.자원연계명 = new Set(res.map(r => r.studentId || r.name)).size;
  out.자원연계만원 = Math.round(res.reduce((s, r) => s + moneyMan(r.amount), 0) * 10) / 10;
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
  const row = (p: ProgramRecord): ProgramRow => {
    const spent = Object.values(p.monthlyExpenses ?? {}).reduce((s, v) => s + (parseFloat(v) || 0), 0);
    const monthSpent = parseFloat(p.monthlyExpenses?.[monthKey] || '') || 0;
    return {
      name: p.name, people: p.participantStudentIds?.length ?? 0,
      monthPeople: monthSpent ? (p.participantStudentIds?.length ?? 0) : 0,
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
  };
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
export interface AreaStat { programs: number; welfare: number; general: number; adults: number }

export interface YearlyData {
  s1: PeriodCounts; s2: PeriodCounts; total: PeriodCounts;
  case: { 프로그램연계: number; 복지사: number; 기관연계: number };
  priorityTotal: number;                       // 총 우선지원 학생 수(재학생 중 대상)
  areas: Record<(typeof AREA_IDS)[number], AreaStat>;
}

export const EMPTY_YEARLY = (): YearlyData => ({
  s1: EMPTY_PERIOD(), s2: EMPTY_PERIOD(), total: EMPTY_PERIOD(),
  case: { 프로그램연계: 0, 복지사: 0, 기관연계: 0 }, priorityTotal: 0,
  areas: Object.fromEntries(AREA_IDS.map(id => [id, { programs: 0, welfare: 0, general: 0, adults: 0 }])) as YearlyData['areas'],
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

  // 영역별 참여자는 사업 총괄표 "구분별 현황"과 같은 기준: 학생은 중복 없이, 성인은 합계
  const yearProgs = mine(programs, uid).filter(p => p.year === String(schoolYear));
  const areas = EMPTY_YEARLY().areas;
  AREA_IDS.forEach(id => {
    const ps = yearProgs.filter(p => p.categoryId === id);
    const ids = new Set(ps.flatMap(p => p.participantStudentIds ?? []));
    const part = myStudents.filter(s => ids.has(s.id));
    areas[id] = {
      programs: ps.length,
      welfare: part.filter(isWelfare).length,
      general: part.filter(s => !isWelfare(s)).length,
      adults: ps.reduce((n, p) => n + (p.adultParticipants?.length ?? 0), 0),
    };
  });

  return {
    s1, s2, total,
    case: { 프로그램연계: countType('pm'), 복지사: countType('wer'), 기관연계: countType('agt') },
    priorityTotal: en.filter(isWelfare).length,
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
