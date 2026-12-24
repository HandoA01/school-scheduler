export interface UserRecord {
  uid: string;
  name: string;
  school: string;
  province?: string;
  region?: string;
  id: string;
  role: string;
  orgType?: 'office';
  approved: boolean;
  expiresAt?: string;
  deleted?: boolean;
  deletedAt?: string;
  createdAt?: string;
  lastLoginAt?: string;
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// 저장된 approved 값과 무관하게, 지금 이 순간 기준으로 실제 승인 상태인지 계산한다.
// (만료 강등은 그 유저 본인의 다음 로그인 시점에 실제로 기록되므로, 화면은 항상 즉시 계산해서 보여준다)
export function isEffectivelyApproved(u: UserRecord): boolean {
  if (u.deleted || !u.approved) return false;
  if (!u.expiresAt) return true;
  return new Date(u.expiresAt).getTime() >= Date.now();
}

export function daysLeft(expiresAt: string): number {
  return Math.ceil((new Date(expiresAt).getTime() - Date.now()) / ONE_DAY_MS);
}

// 계정 표 정렬: 지역(시도 → 시군구) → 이름. 지역이 비면 맨 뒤
export function sortByRegionThenName(users: UserRecord[]): UserRecord[] {
  const region = (u: UserRecord) => [u.province, u.region].filter(Boolean).join(' ') || '\uffff';
  return [...users].sort((a, b) => region(a).localeCompare(region(b), 'ko') || (a.name ?? '').localeCompare(b.name ?? '', 'ko'));
}
