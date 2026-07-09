export const RESOURCE_CATEGORIES = [
  { id: 'cat-cash',    label: '현금',     color: '#1d6f42', bg: '#e6f4ea' },
  { id: 'cat-goods',   label: '현물',     color: '#b45309', bg: '#fef3c7' },
  { id: 'cat-invest',  label: '대응투자', color: '#7b1fa2', bg: '#f3e5f5' },
  { id: 'cat-network', label: '기관연계', color: '#374151', bg: '#E8EAED' },
] as const;

export type ResourceCategoryId = (typeof RESOURCE_CATEGORIES)[number]['id'];

export interface ResourceRecord {
  id: string;
  userId: string;
  // 학생정보 (검색·선택 시 스냅샷)
  studentId: string;
  grade: string;
  cls: string;
  name: string;
  householdQual: string;
  // 구분 + 기관명/연계내용
  categoryId: ResourceCategoryId;
  orgName: string;
  content: string;
  // 지원내용
  appliedDate: string;
  linked: '' | 'O' | 'X';
  linkStart: string;
  linkEnd: string;
  amount: string;
  note: string;
  // 실적적용
  countsForPerformance: boolean;
}

export const EMPTY_RESOURCE_FORM = (): Omit<ResourceRecord, 'id' | 'userId'> => ({
  studentId: '', grade: '', cls: '', name: '', householdQual: '',
  categoryId: 'cat-network', orgName: '', content: '',
  appliedDate: '', linked: '', linkStart: '', linkEnd: '', amount: '', note: '',
  countsForPerformance: false,
});
