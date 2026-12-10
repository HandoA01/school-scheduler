import type { Cat } from '../components/ui/StatTile';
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

export const SERVICE_CATEGORY_OPTIONS = ['금전지원', '물품지원', '인적지원', '프로그램 지원', '기타 지원'] as const;
// 컬러 모드에서 구분마다 쓰는 색 (서비스 필요학생 조회·지역자원 풀)
export const SERVICE_CATEGORY_CAT: Record<string, Cat> = {
  '금전지원': 'counsel', '물품지원': 'program', '인적지원': 'resource', '프로그램 지원': 'homevisit', '기타 지원': 'caseconf',
};
export type ServiceCategory = (typeof SERVICE_CATEGORY_OPTIONS)[number] | '';

export const SERVICE_CATEGORY_DESCRIPTIONS: Record<string, string> = {
  '금전지원': '생활비·교육비·의료비 등 비용을 지원하거나 대신 납부하는 경우',
  '물품지원': '생활용품·학습용품·안경·도시락지원 등 실물 물품을 제공하는 경우',
  '인적지원': '교사·멘토·상담사·의료인 등 인력이 직접 서비스를 제공하는 경우',
  '프로그램 지원': '돌봄·교육·문화·체험 등 일정한 운영계획에 따라 서비스를 제공하는 경우',
  '기타 지원': '금전, 물품, 인적, 프로그램 외 경우 입력',
};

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

// 장학금을 받은 기록: 서비스 항목에 금전지원 '장학금'(예전 이름 포함)이 있고, 연계 여부가 심사중·탈락이 아닌 것 (빈칸인 예전 기록은 받은 것으로)
const SCHOLARSHIP_ITEMS = ['장학금', '장학금 및 후원금 지원', '장학금(후원금) 지원'];
export const isScholarshipReceived = (r: ResourceRecord) =>
  (r.serviceItems ?? []).some(i => SCHOLARSHIP_ITEMS.includes(i)) && r.linked !== '심사중' && r.linked !== '탈락';

// 금액: 저장은 숫자만, 보여 줄 때 쉼표. 예전에 '50,000'처럼 쉼표째 저장된 금액도 숫자만 골라 읽는다
export const amountValue = (s?: string) => Number((s ?? '').replace(/[^\d]/g, '')) || 0;
export const formatAmount = (s?: string) => { const n = amountValue(s); return n ? n.toLocaleString() : ''; };

export const EMPTY_RESOURCE_FORM =(): Omit<ResourceRecord, 'id' | 'userId'> => ({
  studentId: '', grade: '', cls: '', name: '', householdQual: '',
  categoryId: 'cat-network', serviceCategory: '',
  orgName: '', content: '',
  appliedDate: '', announceDate: '', linked: '', linkStart: '', linkEnd: '', amount: '', note: '',
  countsForPerformance: false,
});
