// id는 저장값이라 바꾸지 않는다 (예전 '현금'/'현물' 기록이 그대로 금전지원/물품지원으로 보이도록)
export const RESOURCE_CATEGORIES = [
  { id: 'cat-cash',    label: '금전지원',     color: '#1d6f42', bg: '#e6f4ea' },
  { id: 'cat-goods',   label: '물품지원',     color: '#b45309', bg: '#fef3c7' },
  { id: 'cat-invest',  label: '대응투자',     color: '#7b1fa2', bg: '#f3e5f5' },
  { id: 'cat-network', label: '기관연계',     color: 'var(--gray-700)', bg: 'var(--border)' },
  { id: 'cat-human',   label: '인적지원',     color: '#1565c0', bg: '#e3f2fd' },
  { id: 'cat-program', label: '프로그램 지원', color: '#00838f', bg: '#e0f7fa' },
  { id: 'cat-etc',     label: '기타',         color: 'var(--gray-700)', bg: 'var(--border)' },
] as const;

export type ResourceCategoryId = (typeof RESOURCE_CATEGORIES)[number]['id'];

// 연계 여부: 한 사업에 여러 명이 신청해 일부만 선정되는 경우가 있어 O/X 2단계로는 부족해서 3단계로 관리한다.
export const LINK_STATUS_OPTIONS = ['심사중', '선정', '탈락'] as const;
export type LinkStatus = (typeof LINK_STATUS_OPTIONS)[number] | '';

// 서비스 구분 - "교내, 교외 서비스 지원 횟수" 집계 기준. 각 구분 안에 세부 서비스 목록(체크박스)을
// 협의회 소분류처럼 직접 추가/관리하는 화면은 아직 디자인 전이라 나중에 붙인다. 지금은 구분만 고정 5종.
export const SERVICE_CATEGORY_OPTIONS = ['경제,생활지원', '교육,학습지원', '문화,체험지원', '의료,건강지원', '심리정서,가족지원'] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORY_OPTIONS)[number] | '';

export interface ResourceRecord {
  id: string;
  userId: string;
  // 학생정보 (검색·선택 시 스냅샷)
  studentId: string;
  grade: string;
  cls: string;
  name: string;
  householdQual: string;
  // 구분 + 서비스 구분 + 기관명/연계내용
  categoryId: ResourceCategoryId;
  serviceCategory: ServiceCategory;
  // 체크 창에서 고른 세부 서비스와 그 항목들이 속한 분류 (예전 드롭다운 기록에는 없음)
  serviceItems?: string[];
  serviceCategories?: string[];
  orgName: string;
  content: string;
  // 지원내용
  appliedDate: string;
  announceDate?: string;  // 발표일 (선정 결과 발표, 예전 기록에는 없음)
  linked: LinkStatus;
  linkStart: string;
  linkEnd: string;
  amount: string;
  note: string;
  // 실적적용
  countsForPerformance: boolean;
}

// 서비스 지원 횟수 집계 기준 분류: 체크 창 기록은 고른 항목의 분류 전부, 예전 드롭다운 기록은 그 한 개
export const serviceCategoriesOf = (r: ResourceRecord): string[] =>
  r.serviceCategories?.length ? r.serviceCategories : r.serviceCategory ? [r.serviceCategory] : [];

export const EMPTY_RESOURCE_FORM =(): Omit<ResourceRecord, 'id' | 'userId'> => ({
  studentId: '', grade: '', cls: '', name: '', householdQual: '',
  categoryId: 'cat-network', serviceCategory: '',
  orgName: '', content: '',
  appliedDate: '', announceDate: '', linked: '', linkStart: '', linkEnd: '', amount: '', note: '',
  countsForPerformance: false,
});
