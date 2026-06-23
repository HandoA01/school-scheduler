import type { CounselingRecord } from '../types';

export const RELATION_OPTIONS = [
  { key: '학생본인', color: '#3b5bdb', bg: '#e7edff' },
  { key: '보호자',   color: '#e07b00', bg: '#fff0d6' },
  { key: '교사',     color: '#2e7d32', bg: '#e6f4ea' },
  { key: '유관기관', color: '#7b1fa2', bg: '#f3e5f5' },
  { key: '기타',     color: '#555',    bg: '#f0f0f0' },
];

export const EMPTY_COUNSELING_FORM: Omit<CounselingRecord, 'id' | 'userId'> = {
  date: '', timeFrom: '', timeTo: '', period: '',
  grade: '', classNum: '', number: '', studentName: '',
  relations: [], count: '', targetDetail: '', method: '',
  counselingType: '', category: '', subCategory: '',
  content: '', note: '', enrolled: true,
};