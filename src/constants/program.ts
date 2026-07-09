import type { Student } from '../types';

export interface ProgramRecord {
  id: string;
  categoryId: string;
  name: string;
  status: '진행중' | '종료' | '계획중';
  division: string;
  year: string;
  participants: string;
  instructor: string;
  instructorContact: string;
  instructorFee: string;
  operationPeriod: string;
  operationSchedule: string;
  operationSessions: string;
  content: string;
  memo: string;
  budget: string;
  monthlyExpenses: Record<string, string>;
  participantStudentIds: string[];
  sessionDates: string[];
  attendance: Record<string, boolean[]>;
  attendanceNotes: Record<string, string>;
  userId: string;
}

export const CATEGORIES = [
  { id: 'cat-program', label: '프로그램', color: '#3b5bdb', bg: '#e7edff' },
  { id: 'cat-case',    label: '사례관리', color: '#e07b00', bg: '#fff0d6' },
  { id: 'cat-network', label: '네트워크', color: '#374151', bg: '#E8EAED' },
  { id: 'cat-support', label: '운영지원', color: '#7b1fa2', bg: '#f3e5f5' },
];

export const STATUS_OPTIONS: ProgramRecord['status'][] = ['진행중', '계획중', '종료'];
export const DIVISION_OPTIONS = ['프로그램', '사례관리', '네트워크', '운영지원'];
export const S1 = ['3', '4', '5', '6', '7', '8'];
export const S2 = ['9', '10', '11', '12', '1', '2'];

export const EMPTY_FORM = (): Omit<ProgramRecord, 'id' | 'userId' | 'categoryId'> => ({
  name: '새 프로그램', status: '계획중', division: '',
  year: new Date().getFullYear().toString(),
  participants: '', instructor: '', instructorContact: '', instructorFee: '',
  operationPeriod: '', operationSchedule: '', operationSessions: '',
  content: '', memo: '', budget: '', monthlyExpenses: {}, participantStudentIds: [],
  sessionDates: Array(12).fill(''), attendance: {}, attendanceNotes: {},
});

export const isWelfare = (s: Student) =>
  !!(s.welfare_생계 || s.welfare_한부모 || s.welfare_차상위 || s.welfare_의료 ||
     s.welfare_주거 || s.welfare_교육 || s.welfare_학교장 || s.welfare_국가유형 ||
     s.welfare_다문화 || s.welfare_조손 || s.welfare_특수 || s.welfare_기타);
