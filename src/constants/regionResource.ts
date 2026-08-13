// 지역 공유자원 - 검색창의 "구분" 체크박스 (자원 종류, 고정 4종)
// 원래는 "구분 구성"에서 새 태그를 만들 때 이 4종 중 하나를 함께 골라두는 방식이었지만,
// 태그 추가 화면을 단순화하면서 일단 뺐다. kind는 옵셔널로 남겨두고(기존 데이터 호환),
// kind가 없는 태그/기록은 구분 필터와 무관하게 항상 보여준다.
export type RegionResourceKind = '현금' | '현물' | '대응투자' | '기관연계';
export const RESOURCE_KIND_OPTIONS: RegionResourceKind[] = ['현금', '현물', '대응투자', '기관연계'];

export type RegionResourceStatus = '진행중' | '종료사업';
export const RESOURCE_STATUS_OPTIONS: RegionResourceStatus[] = ['진행중', '종료사업'];

// "구분 구성"에서 시(지역)별로 자유롭게 추가하는 태그 (예: 장학금, 긴급지원, 프로그램)
export interface RegionResourceCategory {
  id: string;
  region: string;
  label: string;
  kind?: RegionResourceKind;
  createdAt: string;
}

// "대상 학생 및 연계내용" 표의 행 1개
export interface RegionResourceRecord {
  id: string;
  region: string;
  period: string;             // 시기 (예: "3월", "수시", "12월,1월,2월", "연중")
  orgName: string;            // 기관명
  projectName: string;        // 사업명
  categoryId: string;         // RegionResourceCategory.id (구분 구성에서 고른 태그)
  content: string;            // 조건 및 지원내용
  contentUpdatedAt: string;   // content가 마지막으로 바뀐 시각 (1년간 강조색 표시용)
  status: RegionResourceStatus; // 운영여부
  statusUpdatedAt: string;    // status가 마지막으로 바뀐 시각 (1년간 강조색 표시용)
  lastCheckedDate: string;    // 최근 확인일
  lastCheckedDateUpdatedAt: string; // lastCheckedDate가 마지막으로 바뀐 시각 (1년간 강조색 표시용)
  managerName: string;        // 담당자
  managerContact: string;     // 연락처
  createdAt: string;          // 일자(등록일)
  createdBy: string;          // 최초 입력자
  updatedAt: string;          // 수정일자
  updatedBy: string;          // 최근 수정자
}

export const EMPTY_REGION_RESOURCE = (region: string, author: string): Omit<RegionResourceRecord, 'id'> => {
  const now = new Date().toISOString();
  return {
    region, period: '', orgName: '', projectName: '', categoryId: '',
    content: '', contentUpdatedAt: now, status: '진행중', statusUpdatedAt: now,
    lastCheckedDate: '', lastCheckedDateUpdatedAt: now,
    managerName: '', managerContact: '', createdAt: now, createdBy: author,
    updatedAt: now, updatedBy: author,
  };
};

// 조건 및 지원내용 / 운영여부 / 최근 확인일이 바뀐 지 1년 안이면 강조색으로 보여준다.
export const CONTENT_CHANGE_HIGHLIGHT_MS = 365 * 24 * 60 * 60 * 1000;

export function isRecentlyChanged(updatedAtIso: string): boolean {
  return !!updatedAtIso && (Date.now() - new Date(updatedAtIso).getTime()) < CONTENT_CHANGE_HIGHLIGHT_MS;
}

// 시기 문자열(예: "3월", "12월,1월,2월", "수시", "연중")에 특정 월이 포함되는지 판단.
// "수시"/"연중"은 상시 가능으로 간주해 모든 달에 포함되는 것으로 취급한다.
export function periodIncludesMonth(period: string, month: number): boolean {
  if (!period) return false;
  if (period.includes('연중') || period.includes('수시')) return true;
  const matches = period.match(/\d{1,2}(?=\s*월)/g);
  if (!matches) return false;
  return matches.some(m => Number(m) === month);
}
