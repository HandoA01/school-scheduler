import type { StudentDetailExtra } from '../types';

// 집중지원 학생 '사례진행 현황': 등록 → 사정 → 계획 → 실행 → 평가 → 종결.
// 기본은 학생세부정보에 적힌 기록으로 정하고, 선생님이 고른 값(detail.caseStageOverride)이 있으면 그걸 쓴다.
export const CASE_STAGES = ['등록', '사정', '계획', '실행', '평가', '종결'] as const;
export type CaseStage = typeof CASE_STAGES[number];
export type CaseState = '대기' | '진행중' | '완료';

type Detail = Partial<Pick<StudentDetailExtra, 'caseStatus' | 'assessDate' | 'assessChiefComplaint' | 'planLongTermGoal' | 'planGoals'>> & { caseStageOverride?: string };

export function autoCaseStage(d: Detail | undefined, n: { processLogs: number; monitorings: number }): CaseStage {
  if (d?.caseStatus === '종  결') return '종결';                       // 평가·종결 탭에서 '종결'
  if (n.monitorings > 0) return '평가';                                 // 모니터링·중간점검 기록
  if (n.processLogs > 0) return '실행';                                 // 계획·과정기록의 과정기록
  if (d?.planLongTermGoal?.trim() || d?.planGoals?.some(g => g.shortGoal?.trim())) return '계획'; // 개입 계획 목표
  if (d?.assessDate || d?.assessChiefComplaint?.trim()) return '사정';  // 기초조사·사정
  return '등록';
}

export const caseStageOf = (d: Detail | undefined, n: { processLogs: number; monitorings: number }): CaseStage =>
  (CASE_STAGES as readonly string[]).includes(d?.caseStageOverride ?? '') ? d!.caseStageOverride as CaseStage : autoCaseStage(d, n);

// 학생 목록 사례상태: 등록·사정 = 대기, 계획·실행·평가 = 진행중, 종결 = 완료
export const caseStateOf = (st: CaseStage): CaseState => st === '종결' ? '완료' : st === '등록' || st === '사정' ? '대기' : '진행중';
