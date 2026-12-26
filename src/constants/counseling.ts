import type { CounselingRecord } from '../types';

export const RELATION_OPTIONS = [
  { key: '학생본인', short: '본', color: 'var(--program)', bg: '#e7edff' },
  { key: '보호자',   short: '보', color: '#e07b00', bg: '#fff0d6' },
  { key: '교사',     short: '교', color: '#2e7d32', bg: '#e6f4ea' },
  { key: '유관기관', short: '유', color: '#7b1fa2', bg: '#f3e5f5' },
  { key: '기타',     short: '기', color: '#555',    bg: '#f0f0f0' },
];

// 상담방법 선택지 (상담 입력 창·상담 불러오기 미리보기)
export const COUNSELING_METHOD_OPTIONS = ['대면', '전화', '교내메신저', '카카오톡', 'e알리미', 'E-mail', '화상'];

export const COUNSELING_TYPE_OPTIONS = [
  '프로그램 안내', '초기상담', '생활상담', '위기상담',
  '정보제공', '경제적지원', '[사례관리]모니터링', '[사례관리]서비스연계',
];

// 이 상담유형을 고를 때만 구분내용 선택칸이 추가로 나타난다
export const TYPE_DETAIL_PARENT = '[사례관리]서비스연계';

export const COUNSELING_TYPE_DETAIL_OPTIONS = [
  '학습', '문화체험', '의료', '복지', '프로그램 연계', '외부연계',
];

export const PERIOD_OPTIONS = [
  '1교시', '2교시', '3교시', '4교시', '점심시간', '5교시', '6교시', '7교시', '방과후',
];

// 교시 select에서 고르면 자유 입력칸이 열리는 항목 (저장되는 값은 입력한 문자열 그대로)
export const PERIOD_CUSTOM = '직접입력';

export const EMPTY_COUNSELING_FORM: Omit<CounselingRecord, 'id' | 'userId'> = {
  date: '', timeFrom: '', timeTo: '', period: '',
  grade: '', classNum: '', number: '', studentName: '',
  relations: [], count: '', targetDetail: '', method: '',
  counselingType: '', typeDetail: '',
  content: '', note: '', enrolled: true,
};