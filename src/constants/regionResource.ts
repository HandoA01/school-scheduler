// "대상 학생 및 연계내용" 표의 행 1개
export interface RegionResourceRecord {
  id: string;
  province: string;           // 도/광역시 - 같은 시(구) 이름이 여러 도에 있어 region 하나로는 못 가른다
  region: string;             // 시/군/구 (프로필의 region 값)
  period: string;             // 운영시기 (자유 입력, 예: "3월", "수시", "여름방학", "연중")
  orgName: string;            // 기관명
  projectName: string;        // 사업명
  majorCategory: string;      // 구분(대분류) - 필요 서비스 현황의 SERVICE_CATEGORY_OPTIONS 중 하나
  subCategory: string;        // 구분(중분류) - 위 대분류 안의 서비스 상세 항목명
  content: string;            // 조건 및 지원내용
  contentUpdatedAt: string;   // content가 마지막으로 바뀐 시각 (1년간 강조색 표시용)
  districtGu: string;         // 소재지 - 구
  districtDong: string;       // 소재지 - 동
  managerName: string;        // 담당자
  managerContact: string;     // 연락처
  createdAt: string;          // 일자(등록일)
  createdBy: string;          // 최초 입력자
  updatedAt: string;          // 수정일자
  updatedBy: string;          // 최근 수정자
  deletedAt?: string;         // 소프트 삭제 시각(ISO). 있으면 휴지통행. 30일 뒤 완전 삭제.
  deletedBy?: string;         // 삭제한 사람
}

export const EMPTY_REGION_RESOURCE = (province: string, region: string, author: string): Omit<RegionResourceRecord, 'id'> => {
  const now = new Date().toISOString();
  return {
    province, region, period: '', orgName: '', projectName: '',
    majorCategory: '', subCategory: '',
    content: '', contentUpdatedAt: now,
    districtGu: '', districtDong: '',
    managerName: '', managerContact: '', createdAt: now, createdBy: author,
    updatedAt: now, updatedBy: author,
  };
};

// 휴지통 보관 기간. 소프트 삭제 후 이 시간이 지나면 완전 삭제한다.
export const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export function trashDaysLeft(deletedAtIso: string): number {
  const elapsed = Date.now() - new Date(deletedAtIso).getTime();
  return Math.max(0, Math.ceil((TRASH_RETENTION_MS - elapsed) / (24 * 60 * 60 * 1000)));
}

// 조건 및 지원내용이 바뀐 지 1년 안이면 강조색으로 보여준다.
export const CONTENT_CHANGE_HIGHLIGHT_MS = 365 * 24 * 60 * 60 * 1000;

export function isRecentlyChanged(updatedAtIso: string): boolean {
  return !!updatedAtIso && (Date.now() - new Date(updatedAtIso).getTime()) < CONTENT_CHANGE_HIGHLIGHT_MS;
}

// 운영시기 문자열(예: "3월", "12월,1월,2월", "수시", "연중")에 특정 월이 포함되는지 판단.
// "수시"/"연중"은 상시 가능으로 간주해 모든 달에 포함되는 것으로 취급한다.
export function periodIncludesMonth(period: string, month: number): boolean {
  if (!period) return false;
  if (period.includes('연중') || period.includes('수시')) return true;
  const matches = period.match(/\d{1,2}(?=\s*월)/g);
  if (!matches) return false;
  return matches.some(m => Number(m) === month);
}
